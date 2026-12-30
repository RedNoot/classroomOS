/* Classroom OS and My apps (D:\accounts) running together on this computer, each with a fresh database, joined up as they
   are live. The tests use startPair(); `npm run dev` runs this file to click around by hand. */
import { spawn, execSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from '../scripts/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
export const ACCOUNTS_DIR = process.env.ACCOUNTS_DIR || 'D:/accounts';

function stop(proc){
  if(process.platform === 'win32'){ try{ execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio:'ignore' }); }catch(e){ /* already gone */ } }
  else proc.kill('SIGTERM');
}
async function startOs(port, vars){
  const state = `.wrangler/e2e-${port}`, env = { ...process.env, CI:'1', WRANGLER_SEND_METRICS:'false' };
  rmSync(root + state, { recursive:true, force:true });
  const proc = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--persist-to', state, '--ip', '127.0.0.1', '--local-upstream', `localhost:${port}`,
    ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { cwd:root, shell:true, env });
  let log = '';
  proc.stdout.on('data', d => { log += d; }); proc.stderr.on('data', d => { log += d; });
  const base = `http://localhost:${port}`;
  for(let i = 0; i < 160 && !log.includes('runtime failed to start'); i++){
    try{ if((await fetch(base + '/api/config')).ok) return { base, stop:() => stop(proc), log:() => log }; }catch(e){ /* not yet */ }
    await new Promise(r => setTimeout(r, 500));
  }
  stop(proc);
  throw new Error('Classroom OS didn\'t start:\n' + log);
}

export async function startPair({ port, accountsPort }){
  process.chdir(root);
  /* PAIR=1: use the pair `npm run dev` already has running (starting one takes ~25 seconds). Only for quick reruns:
     tests must use new teachers each time, and `npm test` always starts its own. */
  if(process.env.PAIR){ if(!process.env.NO_BUILD) build('0-test'); return { os:{ base:`http://localhost:${port}`, log:() => '' }, acc:{ base:`http://localhost:${accountsPort}` }, accountsPort, stop(){} }; }
  if(!existsSync(`${ACCOUNTS_DIR}/test/devserver.mjs`)) throw new Error(`My apps' code isn't at ${ACCOUNTS_DIR} (set ACCOUNTS_DIR)`);
  const dev = await import(pathToFileURL(`${ACCOUNTS_DIR}/test/devserver.mjs`).href);
  const secret = 'cos-test-' + Math.random().toString(36).slice(2);
  if(!process.env.NO_BUILD) build('0-test');
  const up = await Promise.allSettled([dev.startDevServer(accountsPort),
    startOs(port, { DEV_TESTS:'1', ACCOUNTS_BASE:`http://localhost:${accountsPort}`, ACCOUNTS_SECRET:secret })]);
  const down = up.find(x => x.status === 'rejected'); if(down){ for(const x of up) x.value?.stop(); throw down.reason; }   // never leave the other half running
  const [acc, os] = up.map(x => x.value);
  const stopAll = () => { os.stop(); acc.stop(); };
  for(const a of [
    { id:'classroomos', name:'Classroom OS', uses_pictures:false, students_sign_in:false, secret, return_urls:[`${os.base}/api/accounts/return`], play_urls:[] },
    { id:'otherapp', name:'Other App', uses_pictures:true, students_sign_in:true, secret:'other', return_urls:['http://localhost:1/r'], play_urls:['http://localhost:1/p'] },
  ]){
    const r = await client(acc.base).post('/api/dev/apps', a);
    if(r.status !== 200){ stopAll(); throw new Error('Registering ' + a.id + ': ' + JSON.stringify(r.data)); }
  }
  return { os, acc, secret, accountsPort, stop:stopAll };
}

/* Straight into a test's own throwaway database, for things neither app has a button for. fn gets the open database. */
// Stories run side by side, and My apps answers 500 (SQLITE_BUSY) if this file is locked while it saves. So an edit waits
// for every request the test has sent to finish, and requests started meanwhile wait for the edit.
export const inAccountsDb = (port, fn) => {
  const edit = gate.then(async () => { while(running) await new Promise(r => setTimeout(r, 5)); return inDb(`${ACCOUNTS_DIR}/scratch/e2e-state-${port}`, fn); });
  gate = edit.catch(() => {}); return edit;
};
let gate = Promise.resolve(), running = 0;
export async function request(send){
  for(let g; g !== gate;){ g = gate; await g; }
  running++; try{ return await send(); }finally{ running--; }
}
function inDb(state, fn){
  const dir = state + '/v3/d1/miniflare-D1DatabaseObject/', db = new DatabaseSync(dir + readdirSync(dir).find(f => /^[0-9a-f]{64}\.sqlite$/.test(f)));
  try{ db.exec('PRAGMA busy_timeout = 5000'); return fn(db); }finally{ db.close(); }
}

export const DEV_PORTS = { port:8843, accountsPort:8844 };
/* Two people testing at once: give each their own PORT_OFFSET (10, 20, …). */
const OFF = Number(process.env.PORT_OFFSET) || 0;
export const ports = own => process.env.PAIR ? DEV_PORTS : { port:own.port + OFF, accountsPort:own.accountsPort + OFF };

/* A client that keeps cookies, one per teacher. Redirects are returned, not followed. */
export function client(base){
  const jar = new Map();
  const call = async (method, path, body, headers = {}) => {
    const raw = body instanceof Uint8Array;
    const res = await request(() => fetch(path.startsWith('http') ? path : base + path, { method, redirect:'manual',
      headers:{ ...(body !== undefined && !raw ? { 'content-type':'application/json' } : {}), ...(jar.size ? { cookie:[...jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...headers },
      body:body === undefined ? undefined : raw ? body : JSON.stringify(body) }));
    for(const set of res.headers.getSetCookie()){
      const pair = set.split(';')[0], i = pair.indexOf('='), k = pair.slice(0, i), v = pair.slice(i + 1);
      if(v && !/Max-Age=0/.test(set)) jar.set(k, v); else jar.delete(k);
    }
    const text = await res.text();
    let data; try{ data = JSON.parse(text); }catch(e){ data = text; }
    return { status:res.status, data, location:res.headers.get('location') };
  };
  return { jar, call, get:(p, h) => call('GET', p, undefined, h), post:(p, b = {}, h) => call('POST', p, b, h), put:(p, b = {}, h) => call('PUT', p, b, h),
    patch:(p, b = {}, h) => call('PATCH', p, b, h), del:(p, h) => call('DELETE', p, undefined, h) };
}
export async function acctTeacher(pair, email, name = email.split('@')[0]){
  const a = client(pair.acc.base);
  const r = await a.post('/api/auth/dev', { email, name });
  if(r.status !== 200) throw new Error('My apps dev sign-in: ' + r.status);
  return a;
}
/* A Classroom OS session for a teacher signed in to My apps: Classroom OS → My apps → back. */
export async function signIn(pair, a, f = client(pair.os.base), extra = ''){
  const st = await f.get('/api/accounts/start'), to = new URL(st.location, pair.os.base);
  const h = await a.post('/api/handoff', { app:'classroomos', return:to.searchParams.get('return'), state:to.searchParams.get('state') });
  if(h.status !== 200) throw new Error('Hand-off: ' + JSON.stringify(h.data));
  const back = new URL(h.data.redirect);
  f.back = await f.get(back.pathname + back.search + extra);
  if((f.back.location || '').startsWith('/?signin=')) throw new Error('The sign-in bounced: ' + f.back.location);
  return f;
}

if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href){
  const pair = await startPair(DEV_PORTS);
  console.log(`\nClassroom OS  ${pair.os.base}\nMy apps       ${pair.acc.base}  (sign in there first: any email works on this computer)\nCtrl+C stops both.`);
  process.on('SIGINT', () => { pair.stop(); process.exit(0); });
  setInterval(() => {}, 1e6);
}
