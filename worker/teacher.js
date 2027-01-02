/* What a signed-in teacher can do. Classes and names are changed in My apps, never here; Classroom OS only keeps a copy.
   The directory checks on every call that the class is ticked, on their My apps list, and theirs or on the School plan.

   Everything here is POST, even reading: the service worker keeps every GET answer from this address (and older ones
   already on teachers' computers always will), and class lists must never end up in there. */
import { json, err, body, now, dir } from './util.js';
import { formRoute } from './forms.js';
import { accountsUrl, isLive, live, refreshList, refreshStudents } from './my-apps.js';

const MAX = 400 * 1024;

export async function teacherRoute(req, env, url, me){
  const p = url.pathname.slice('/api/t'.length);
  if(req.method !== 'POST') return err('not-found', 404);
  if(p === '/me') return json(meOut(env, me));
  if(p === '/classes') return listClasses(env, me);
  if(p === '/picker') return picker(env, me);
  if(p === '/picks') return savePicks(req, env, me);
  if(p === '/sync') return sync(req, env, me);
  if(p === '/save') return save(req, env, me);
  if(p === '/export') return fullCopy(env, me);
  if(p.startsWith('/forms/')) return formRoute(req, env, me, p.slice('/forms/'.length));
  return err('not-found', 404);
}
const meOut = (env, me) => ({ id:me.id, email:me.email, name:me.name || me.email, school:me.school ? JSON.parse(me.school) : null, canMake:!!me.can_make, myApps:accountsUrl(env), chosen:!!me.chosen_at });

/* ---------- choosing classes ---------- */
/* The classes they've ticked. Refreshed from My apps while their sign-in there is fresh; otherwise what it said last time. */
async function listClasses(env, me){
  if(isLive(me) && me.listed_at < now() - 60e3){ try{ await refreshList(env, me); }catch(e){ /* last time's list is fine */ } }
  return json({ classes:await dir(env, 'myClasses', me.id) });
}
/* Everything they could tick, straight from My apps. No student names. */
async function picker(env, me){
  const r = await refreshList(env, me), mine = new Map((await dir(env, 'ticks', me.id)).map(x => [x.class_id, x]));
  return json({ school:r.school, canMake:r.can_make, elsewhere:r.elsewhere, appOff:r.app_off, classes:r.classes.map(c => ({
    id:c.id, name:c.name, students:c.students, owner:c.owner || null, yours:c.owner_id === me.id, levels:c.levels || [],
    picked:!!mine.get(c.id)?.picked, isNew:!!mine.get(c.id)?.is_new })) });
}
async function savePicks(req, env, me){
  const ids = (await body(req)).ids;
  if(!Array.isArray(ids) || !ids.length || ids.length > 500) return err('pick-one');
  await dir(env, 'pick', me.id, ids, 'set');
  return listClasses(env, me);
}

/* ---------- keeping a computer up to date ----------
   { class, have:{key:rev}, shared:{key:rev}, known:[class ids on this computer], names:'now' | 'try' }
   → what this computer hasn't got. names: 'now' = the teacher asked for the latest names, so say if they need to sign in
   again for it; 'try' = refresh them only if that needs nothing from the teacher. */
async function sync(req, env, me){
  const b = await body(req), id = b.class ? String(b.class) : null;
  if(b.names === 'now') live(me);
  if(id && b.names && isLive(me)) try{ await dir(env, 'classPage', me.id, id); await refreshStudents(env, me, id); }
  catch(e){
    if(e.code === 'no-class'){ try{ await refreshList(env, me); }catch(x){ /* what we had */ } }   // the answer below says so
    else if(b.names === 'now') throw e;
  }
  const r = await dir(env, 'sync', me.id, id, b.have || {}, b.shared || {}, Array.isArray(b.known) ? b.known.slice(0, 200).map(String) : []);
  return json({ me:meOut(env, me), live:isLive(me), ...r });
}
/* { class (or null for the teacher's own set-up), key, rev, data } → { rev }, or 409 with what another computer saved. */
async function save(req, env, me){
  const b = await body(req, MAX);
  if(b.as && b.as !== me.id) return err('signed-out', 401);   // someone else has signed in on this computer since this was written
  return json(await dir(env, 'save', me.id, b.class ? String(b.class) : null, String(b.key), Number(b.rev) || 0, b.data ?? null));
}

/* ---------- a full copy ---------- */
async function fullCopy(env, me){
  const rows = [['Class', 'Tool', 'Student', 'What', 'Value'], ...await dir(env, 'copy', me.id)];
  // a cell starting with = + - @ would run as a formula in Excel
  const cell = x => { const t = String(x ?? ''); return '"' + (/^[=+\-@\t]/.test(t) ? "'" + t : t).replace(/"/g, '""') + '"'; };
  return new Response('\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'), { headers:{ 'content-type':'text/csv; charset=utf-8', 'cache-control':'no-store' } });
}
