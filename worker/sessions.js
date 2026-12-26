/* Teachers sign in with My apps and keep a Classroom OS session (an HttpOnly cookie) for 30 days. */
import { HttpError, json, now, token, sha, limited, readCookie, cookie, dir, DAY } from './util.js';
import { acct, accountsUrl, APP, tokenUntil, refreshList, feedsSoon, isLive } from './my-apps.js';

const COOKIE = 'cos_session', STATE = 'cos_signin', SESSION_DAYS = 30;
const LIST_OK = 7 * DAY;   // a teacher who left a school loses its classes here within a week, or at their next sign-in

const redirect = (to, cookies = []) => {
  const h = new Headers({ location:to, 'cache-control':'no-store', 'referrer-policy':'no-referrer' });
  for(const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status:302, headers:h });
};

/* Off to My apps. `state` proves the browser coming back is the one that left. */
export async function start(req, env, url){
  // My apps only sends people back to the real address
  if(url.hostname.endsWith('.workers.dev')) return redirect('https://classroomos.robmakes.app' + url.pathname + url.search);
  if(await limited(req, env, 'auth')) return redirect('/?signin=again');
  const state = token(18), to = new URL('/signin', accountsUrl(env));
  to.searchParams.set('app', APP);
  to.searchParams.set('return', url.origin + '/api/accounts/return');
  to.searchParams.set('state', state);
  if(url.searchParams.get('new') === 'class') to.searchParams.set('new', 'class');
  return redirect(to.toString(), [cookie(url, STATE, state, '/api/accounts', 900)]);
}
export async function comeBack(req, env, url){
  const state = readCookie(req, STATE), done = cookie(url, STATE, '', '/api/accounts', 0);
  const again = why => redirect('/?signin=' + why, [done]);
  if(!state || url.searchParams.get('state') !== state) return again('again');
  let r;
  try{ r = await acct(env).swapCode(url.searchParams.get('code') || ''); }
  catch(e){ console.error('Sign-in not finished:', e?.name, e?.message); return again('again'); }   // the message is only My apps' own reason
  if(r.kind !== 'teacher' || !r.teacher?.id) return again('again');

  const secret = token(32), me = { id:String(r.teacher.id), email:String(r.teacher.email || '').toLowerCase(), name:r.teacher.name || null, acct_token:r.token, acct_exp:tokenUntil() };
  await dir(env, 'arrive', { id:me.id, email:me.email, name:me.name });
  await feedsSoon(env);
  try{ await refreshList(env, me); }catch(e){ console.error('Class list at sign-in:', e.code || e?.name); if(e.code === 'signed-out') return again('again'); /* otherwise last time's list will do */ }
  const how = await dir(env, 'startSession', me.id, { hash:await sha(secret), expires:now() + SESSION_DAYS * DAY, acct_token:me.acct_token, acct_exp:me.acct_exp });
  if(how !== 'ok') return again(how);
  const old = readCookie(req, COOKIE);
  if(old) await dir(env, 'endSession', await sha(old));
  const made = url.searchParams.get('class'), ok = made && /^[\w-]{6,40}$/.test(made);
  if(ok) await dir(env, 'pick', me.id, [made], 'add');
  return redirect(ok ? '/?class=' + encodeURIComponent(made) : '/?in=1', [done, cookie(url, COOKIE, secret, '/', SESSION_DAYS * 86400)]);
}
export async function logout(req, env, url){
  const t = readCookie(req, COOKIE);
  if(t) await dir(env, 'endSession', await sha(t));
  return json({ ok:true }, 200, { 'set-cookie':cookie(url, COOKIE, '', '/', 0) });
}
export async function teacher(req, env){
  const t = readCookie(req, COOKIE), me = t && await dir(env, 'session', await sha(t));
  if(!me) throw new HttpError('signed-out', 401);
  // My apps hasn't confirmed what they may open for a while: a quick trip through its sign-in does it
  if(me.listed_at < now() - LIST_OK){
    if(!isLive(me)) throw new HttpError('accounts-again', 401);
    await refreshList(env, me);
  }
  return me;
}
