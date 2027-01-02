/* My apps (Accounts, accounts.robmakes.app): the one sign-in and class list for all the school apps.
   Follows D:\accounts\docs\HANDOVER-apps.md; the same file as TaskGrid's worker/my-apps.js. The directory keeps a copy of the class
   names, student names and who may open what, so a lesson never waits for My apps. Rob's rules: STATUS.md. */
import { accounts, AccountsError } from './accounts/server.js';
import { HttpError, now, dir } from './util.js';

export const APP = 'classroomos';
const TOKEN_MS = 55 * 60e3;          // My apps' teacher tokens last an hour; stop using them a little early
export const tokenUntil = () => now() + TOKEN_MS;

/* The service binding live; ACCOUNTS_BASE (a local My apps) in dev and tests. */
export const acct = env => accounts({
  app:APP, secret:env.ACCOUNTS_SECRET,
  ...(env.ACCOUNTS_BASE ? { base:env.ACCOUNTS_BASE } : { fetch:(u, i) => env.ACCOUNTS.fetch(u, i) }),
});
export const accountsUrl = env => env.ACCOUNTS_BASE || env.ACCOUNTS_URL || 'https://accounts.robmakes.app';

/* My apps' answers that mean something to our pages. Anything else is "My apps isn't answering". */
const PASS_ON = new Set(['slow-down', 'no-class', 'no-student', 'not-in-bin', 'account-removing', 'school-removing', 'shared-class',
  'owner-only', 'super-admin-only', 'class-full', 'no-names', 'code-taken', 'different-school', 'too-many-classes', 'wrong', 'locked', 'bad-request']);
export async function ask(fn){
  try{ return await fn(); }
  catch(e){
    if(e instanceof HttpError) throw e;
    if(e instanceof AccountsError){
      if(e.err === 'teacher-token') throw new HttpError('accounts-again', 401);
      if(PASS_ON.has(e.err)){
        const { left, until, max } = e.data || {};
        throw new HttpError(e.err, e.status, { left, until, max });
      }
      console.error('My apps said', e.status, e.err || '');
    }else console.error('My apps could not be reached:', e?.name);
    throw new HttpError('my-apps-down', 502);
  }
}
/* The signed-in teacher's own token, or "go through My apps' sign-in again" (the page keeps what they typed). */
export function live(me){
  if(!me.acct_token || !(me.acct_exp > now())) throw new HttpError('accounts-again', 401);
  return me.acct_token;
}
export const isLive = me => !!me.acct_token && me.acct_exp > now();

/* Ask My apps, then save the answer with save(answer, epoch). If a deletion was read while My apps was answering, the
   answer may name someone who has just gone, so ask again. */
export async function askThenSave(env, fn, save){
  for(let i = 0; ; i++){
    const epoch = await dir(env, 'epoch'), r = await ask(fn);
    try{ await save(r, epoch); return r; }
    catch(e){ if(e.code !== 'changed' || i >= 3) throw e; }
  }
}

/* My apps lists a free school's classes to every teacher in it. Sharing is for paid schools only (Rob, 24 Dec 2026), so
   a class is theirs here only when they own it or it's on the School plan. The directory checks the same (MINE). */
export const mayOpen = (c, teacherId) => c.owner_id === teacherId || c.plan === 'school';

/* This teacher's classes from My apps, kept in the directory. Returns { school, can_make, classes } (what they may open). */
export async function refreshList(env, me){
  const r = await askThenSave(env, async () => {
    const l = await acct(env).classes(live(me));
    return { school:l.school || null, can_make:l.can_make !== false,
      elsewhere:Array.isArray(l.elsewhere) ? l.elsewhere : undefined, app_off:!!l.app_off,   // "why isn't my class here?" (missing.js); an older My apps doesn't send elsewhere
      classes:l.classes.filter(c => mayOpen(c, me.id)) };
  }, (l, epoch) => dir(env, 'saveList', { id:me.id, name:me.name, email:me.email }, l, epoch));
  me.listed_at = now();
  return r;
}
export const refreshStudents = (env, me, classId) =>
  askThenSave(env, () => acct(env).roster(live(me), classId), (r, epoch) => dir(env, 'keepStudents', classId, r.students, epoch));

/* ---------- My apps' two lists: joined copies, and deletions ----------
   Read at sign-ins (at most once a minute) and when My apps pokes. The order matters (HANDOVER-apps.md): one page of
   deletions, then ALL the joins and apply them, then that page. Otherwise a joined student's progress could be deleted
   with the copy it came from. */
const PAGE = 60;
let feedsAt = 0;
export async function feedsNow(env){ feedsAt = now(); return readFeeds(env); }
export async function feedsSoon(env){
  if(now() - feedsAt < 60e3) return;
  try{ await feedsNow(env); }catch(e){ feedsAt = 0; console.error('My apps lists:', e?.name); }
}
/* Returns { more }: true when something is still waiting (whoever called should call again). */
async function readFeeds(env){
  const api = acct(env), at = await dir(env, 'cursors'), page = await api.deleted(at.deleted, PAGE);
  let from = at.merged;
  for(let i = 0; ; i++){
    const m = await api.merged(from), students = chain(m.merged), classes = chain(m.classes);
    if((students.length || classes.length || m.next != null) && !(await dir(env, 'join', { students, classes, next:m.next }, from))) return { more:true };   // someone else is reading it too
    if(!m.more) break;
    if(i >= 4) return { more:true };   // the rest next time, before any deletion
    from = Number(m.next) || 0;
  }
  const ids = kind => [...new Set((page.deleted || []).filter(d => d.kind === kind).map(d => String(d.id)))];
  const got = { students:ids('student'), classes:ids('class'), teachers:ids('teacher'), next:page.next };
  if((page.deleted?.length || page.next != null) && !(await dir(env, 'forget', got, at.deleted))) return { more:true };
  return { more:!!page.more || await dir(env, 'backlog') };
}
/* a → b then b → c on one page means a → c. */
export function chain(pairs){
  const out = new Map();
  for(const { from, to } of pairs || []){
    if(from === to) continue;
    for(const [k, v] of out) if(v === from) out.set(k, to);
    out.set(from, to);
    out.delete(to);
  }
  return [...out].map(([from, to]) => ({ from, to }));
}
