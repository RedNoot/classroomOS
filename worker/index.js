/* Classroom OS: one Worker, for teachers who sign in and students answering their forms. The app itself is static files and works without any of this.

     /api/accounts/*   signing in with My apps, and My apps saying "something was deleted"
     /api/t/*          a signed-in teacher   (worker/teacher.js)
     /api/f/*          a student answering a form, with its link and no sign-in   (worker/forms.js)

   Who may open what, and each class's points, seating, jobs and task boards: worker/directory.js. Plan: STATUS.md. */
import { WorkerEntrypoint } from 'cloudflare:workers';
import { HttpError, json, err, limited, isLocal, dir } from './util.js';
import { start, comeBack, logout, teacher } from './sessions.js';
import { feedsNow } from './my-apps.js';
import { teacherRoute } from './teacher.js';
import { studentRoute } from './forms.js';
import { ownerDoor } from './owner.js';
import { reporter } from './report.js';

export { Directory } from './directory.js';

export default reporter.worker({
  async fetch(req, env){
    const url = new URL(req.url);
    try{
      // Anything that changes something must come from our own page. The other robmakes.app apps count as the same site
      // for cookies, so only the exact address will do.
      const origin = req.headers.get('origin');
      if(origin && origin !== url.origin && req.method !== 'GET') return err('forbidden', 403);
      return await route(req, env, url);
    }catch(e){
      if(e instanceof HttpError) return err(e.code, e.status, e.data);
      throw e;
    }
  },
});

async function route(req, env, url){
  const p = url.pathname, m = req.method;
  if(p === '/api/config') return json({ version:String(env.APP_VERSION || '0-dev') });
  if(p === '/api/accounts/start' && m === 'GET') return start(req, env, url);
  if(p === '/api/accounts/return' && m === 'GET') return comeBack(req, env, url);
  if(p === '/api/accounts/poke' && m === 'POST'){
    if(await limited(req, env, 'poke', 'all')) return err('slow-down', 429);
    return json({ ok:true, more:(await feedsNow(env)).more });
  }
  if(p === '/api/logout' && m === 'POST') return logout(req, env, url);
  if(p.startsWith('/api/t/')) return teacherRoute(req, env, url, await teacher(req, env));
  if(p.startsWith('/api/f/')) return studentRoute(req, env, p.slice('/api/f/'.length));
  if(p.startsWith('/api/dev/') && env.DEV_TESTS === '1' && isLocal(url)) return devRoute(req, env, url);
  return err('not-found', 404);
}

/* For the end-to-end tests, on this computer only. */
async function devRoute(req, env, url){
  const q = k => url.searchParams.get(k);
  if(url.pathname === '/api/dev/holds') return json({ directory:await dir(env, 'holds', q('kind'), q('id')) });
  if(url.pathname === '/api/dev/directory') return json({ value:await dir(env, 'dev', q('what'), Number(q('n')) || 0) ?? null });
  if(url.pathname === '/api/dev/owner'){ const [name, ...args] = await req.json(); return json({ value:await ownerDoor(env)[name](...args) }); }
  return err('not-found', 404);
}

/* The Owner Console's private way in, by service binding only (entrypoint "OwnerApi"); not reachable from the web.
   Counts and teacher emails only, never student names or what teachers wrote. See worker/owner.js. */
export class OwnerApi extends WorkerEntrypoint {
  #door(){ return ownerDoor(this.env); }
  info(){ return this.#door().info(); }
  list(opts){ return this.#door().list(opts); }
  stats(){ return this.#door().stats(); }
  usage(ref){ return this.#door().usage(ref); }
  lock(ref, locked){ return this.#door().lock(ref, locked); }
  purge(ref, opts){ return this.#door().purge(ref, opts); }
}
