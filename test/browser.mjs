/* Classroom OS in a real browser against a local My apps. Each story has its own teacher and browser window, so they run
   side by side. `npm run dev` in one window and PAIR=1 for quick reruns; SHOTS=folder saves pictures; ONLY=word picks stories. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { startPair, ports, client, acctTeacher, inAccountsDb } from './local.mjs';

const own = ports({ port:8845, accountsPort:8846 }), pair = await startPair(own), run = Date.now().toString(36), t0 = Date.now();
const browser = await chromium.launch(), shots = process.env.SHOTS; if(shots) mkdirSync(shots, { recursive:true });
const NAMES = ['Ava T', 'Ava S', 'Ben K', 'Chloe M', 'Dev P'], OS = pair.os.base;
const until = async (what, fn, ms = 12e3) => { const end = Date.now() + ms; let last; for(;;){ try{ last = await fn(); if(last) return last; }catch(e){ last = e.message; } if(Date.now() > end) throw new Error('Never happened: ' + what + ' (' + JSON.stringify(last) + ')'); await new Promise(r => setTimeout(r, 120)); } };

async function mkClass(a, name, names = NAMES){
  const r = await a.post('/api/classes', { name, app:'classroomos' }); assert.ok(r.status < 300, JSON.stringify(r.data));
  const id = r.data.id || r.data.class.id, s = await a.post(`/api/classes/${id}/students`, { names:names.join('\n') }); assert.ok(s.status < 300, JSON.stringify(s.data));
  return id;
}
/* A teacher's computer. `typed` = what was already saved in this browser. */
async function computer(a, { typed, view = { width:1280, height:800 }, sw = 'block' } = {}){
  const cx = await browser.newContext({ viewport:view, serviceWorkers:sw, ...(shots ? { deviceScaleFactor:2 } : {}) }), apis = [], errors = [];
  if(a) await cx.addCookies([...a.jar].map(([name, value]) => ({ name, value, url:pair.acc.base })));
  await cx.route(/relay\.robmakes|devnotes\.robmakes|cdnjs|open-meteo|fonts\./, r => r.abort());
  if(typed) await cx.addInitScript(t => { if(!localStorage.getItem('cos_seen')) for(const [k, v] of Object.entries(t)) localStorage.setItem('cos_' + k, JSON.stringify(v)); }, { seen:true, ...typed });
  const page = await cx.newPage();
  page.on('request', r => { if(r.url().startsWith(OS + '/api/')) apis.push(r.url().slice(OS.length)); });
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  const pc = { cx, page, apis, errors,
    open:async (q = '/') => { await page.goto(OS + q); await until('the page to start', () => page.evaluate(() => globalThis.__bootDone === true)); },
    signIn:async () => { await page.click('#cls-chip'); await page.click('#cls-menu [data-act=in]'); await until('coming back from My apps', async () => page.url().startsWith(OS) && await page.evaluate(() => globalThis.__bootDone === true && !!localStorage.getItem('cos_account'))); },
    ls:k => page.evaluate(k => JSON.parse(localStorage.getItem('cos_' + k)), k),
    keys:() => page.evaluate(() => Object.keys(localStorage).sort()),
    students:() => page.evaluate(() => [...STUDENTS]),
    points:() => page.evaluate(() => ({ ...POINTS.students })),
    give:(n, v) => page.evaluate(([n, v]) => { POINTS.mode = 'students'; POINTS.students[n] = v; Store.set('points', POINTS); }, [n, v]),
    chip:() => page.textContent('#cls-chip'),
    saved:() => until('everything sent', () => page.evaluate(() => document.querySelector('#cls-chip').classList.contains('ok') && !Object.keys(localStorage).some(k => k.startsWith('cos_@') && JSON.parse(localStorage[k])?.dirty))),
    pick:async name => { await page.click('#cls-chip'); await page.click(`#cls-menu .ma-item:has-text("${name}")`); await until(name + ' to open', async () => (await pc.chip()).includes(name)); },
    shot:async n => { if(shots) await page.screenshot({ path:`${shots}/${n}.png` }); },
    done:() => { assert.deepEqual(errors, []); return cx.close(); } };
  return pc;
}

const TYPED = { students:['Ava T', 'Ava Smith', 'ben', 'Chloe', 'Zed'], points:{ mode:'students', class:3, students:{ 'Ava T':5, 'Ava Smith':2, ben:7, Zed:9 } },
  seating:{ seats:[{ id:1, x:10, y:10, student:'Ava T' }, { id:2, x:90, y:10, student:'ben' }], pairs:[], apartPairs:[['Ava T', 'ben']], prefs:{ 'ava t':['ben', '', ''] } },
  behavior:[{ id:1, name:'ben', type:'good', note:'helped tidy up', date:'2026-12-01' }], jobassign:{ Librarian:'Chloe' } };

const stories = {
  async 'signed out, nothing changes and nothing is sent'(){
    const pc = await computer(null, { typed:TYPED }), old = Object.keys(TYPED).map(k => 'cos_' + k);
    await pc.open(); await pc.give('Zed', 10);
    assert.equal(await pc.chip(), 'Sign in'); assert.equal((await pc.ls('points')).students.Zed, 10);
    assert.deepEqual((await pc.ls('students')), TYPED.students); assert.ok((await pc.keys()).every(k => !k.includes('@'))); for(const k of old) assert.ok((await pc.keys()).includes(k));
    await pc.page.click('#cls-chip'); await pc.shot('01-signed-out-menu'); await pc.page.keyboard.press('Escape');
    assert.deepEqual(pc.apis, []);
    await pc.open('/?grid=student'); assert.equal(await pc.page.locator('#cls-chip').count(), 0); assert.deepEqual(pc.apis, []);
    await pc.done();
    const first = await computer(null); await first.open(); await first.page.waitForSelector('[data-myapps]'); await first.shot('02-welcome'); await first.done();
  },
  async 'first sign-in: the class opens, and the typed one can come across'(){
    const a = await acctTeacher(pair, `match.${run}@example.com`, 'Mia'), c = await mkClass(a, '3/4 Kookaburra');
    const pc = await computer(a, { typed:TYPED }); await pc.open(); await pc.signIn();
    await pc.page.click('text=Yes, bring it over'); await pc.page.waitForSelector('.ma-match'); await pc.shot('03-match');
    const guess = await pc.page.$$eval('.ma-match select', l => l.map(s => s.selectedOptions[0].textContent));
    assert.deepEqual(guess, ['Ava T', 'Ava S', 'Ben K', 'Chloe M', 'Not in this class']);
    await pc.page.click('.ma-modal [data-go]'); await until('the points to come across', async () => (await pc.points())['Ben'] === 7);
    assert.deepEqual((await pc.students()).sort(), ['Ava S', 'Ava T', 'Ben', 'Chloe', 'Dev']);
    assert.deepEqual(await pc.points(), { 'Ava T':5, 'Ava S':2, Ben:7 });
    assert.equal(await pc.page.evaluate(() => BEHAVIOR[0].name), 'Ben'); await pc.saved();
    // on the server and in this browser's copies: ids, never names; behaviour never sent; the typed class untouched
    const here = await pc.page.evaluate(() => Object.entries(localStorage).filter(([k]) => /^cos_@.*:(points|seating|jobassign|grid|behavior)$/.test(k)).map(x => x[1]).join()); assert.ok(!/Ava|Ben|Chloe/.test(here), here);
    assert.deepEqual((await pc.ls('students')), TYPED.students); assert.equal((await pc.ls('points')).students.Zed, 9);
    // their other computer: straight in, same points, no behaviour notes
    const two = await computer(a, { view:{ width:390, height:780 } }); await two.open('/api/accounts/start'); await until('the class on the other computer', async () => (await two.points()).Ben === 7);
    assert.equal(await two.page.evaluate(() => BEHAVIOR.length), 0); assert.equal(await two.page.locator('.welcome-overlay').count(), 0);
    await two.page.click('#cls-chip'); await two.shot('04-phone-menu'); await two.page.keyboard.press('Escape');
    // changed on one: the other catches up when it's looked at
    await two.give('Dev', 4); await two.saved(); await pc.page.evaluate(() => { const n = Date.now; Date.now = () => n() + 120e3; dispatchEvent(new Event('focus')); });
    await until('the first computer to catch up', async () => (await pc.points()).Dev === 4);
    // changed on both: asked, and "this screen" wins
    await two.give('Dev', 5); await two.saved(); await pc.give('Dev', 9); await pc.page.click('text=Keep what’s on this screen'); await pc.saved();
    await two.give('Ben', 1); await two.page.waitForSelector('text=Changed on two computers'); await two.shot('05-phone-clash'); await two.page.click('text=Use the other computer’s'); await until('the other copy', async () => (await two.points()).Dev === 9 && (await two.points()).Ben === 7);
    // undo can't cross back into the typed class, and going back to it shows it as it was
    await pc.pick('Typed class'); assert.deepEqual(await pc.students(), TYPED.students); assert.equal((await pc.points()).Zed, 9); await pc.page.keyboard.press('Control+z'); assert.deepEqual(await pc.students(), TYPED.students);
    await pc.done(); await two.done();
  },
  async 'two classes: picker, switching inside the save delay, two Avas and one leaves'(){
    const a = await acctTeacher(pair, `two.${run}@example.com`, 'Tom'), c1 = await mkClass(a, '3/4 Wattle'), c2 = await mkClass(a, 'Prep Gum', ['Ava Q', 'Finn R']);
    const pc = await computer(a, { view:{ width:1024, height:768 } }); await pc.open('/api/accounts/start');
    await pc.page.waitForSelector('.ma-opt'); await pc.shot('06-ipad-picker'); for(const o of await pc.page.$$('.ma-opt[aria-pressed=false]')) await o.click(); await pc.page.click('.ma-picker [data-done]');
    await until('a class', async () => (await pc.students()).length > 0); await pc.pick('3/4 Wattle');
    assert.deepEqual((await pc.students()).sort(), ['Ava S', 'Ava T', 'Ben', 'Chloe', 'Dev']);
    const board = await pc.page.evaluate(() => GRID.boards[0].id);
    await pc.page.evaluate(() => { POINTS.students = { 'Ava T':5, 'Ava S':2 }; Store.set('points', POINTS); GRID.boards[0].status = { 'Ava T':2, 'Ava S':1 }; GRID.boards[0].notes = { 'Ava T\u00001':'great start', 'Ava S\u00000':'plan it' }; Store.set('grid', GRID);
      SEATING.seats = [{ id:1, x:1, y:1, student:'Ava T' }, { id:2, x:9, y:1, student:'Ava S' }, { id:3, x:20, y:1, student:'Ben' }]; SEATING.apartPairs = [['Ava T', 'Ben']]; Store.set('seating', SEATING); });
    await pc.pick('Prep Gum');   // straight away, inside the delay
    assert.deepEqual(await pc.points(), {}); assert.deepEqual((await pc.students()).sort(), ['Ava', 'Finn']); assert.notEqual(await pc.page.evaluate(() => GRID.boards[0].id), board);
    await pc.give('Ava', 8); await pc.saved(); await pc.pick('3/4 Wattle'); assert.deepEqual(await pc.points(), { 'Ava T':5, 'Ava S':2 });
    // Ava S moves class: the other is just "Ava" now, and keeps her own things
    const s = (await a.get('/api/classes/' + c1)).data.students, ava = s.find(x => x.name === 'Ava S') || s.find(x => /^Ava/.test(x.name) && /S/.test(x.name + (x.initial || '')));
    assert.ok(ava, JSON.stringify(s[0])); await inAccountsDb(own.accountsPort, d => d.prepare('DELETE FROM enrolments WHERE class_id = ? AND student_id = ?').run(c1, ava.id));
    await pc.page.click('#cls-chip'); await pc.shot('07-ipad-menu'); await pc.page.click('[data-act=names]'); await until('Ava S to go', async () => (await pc.students()).length === 4);
    assert.deepEqual(await pc.page.evaluate(() => [STUDENTS.filter(n => /^Ava/.test(n)), { ...POINTS.students }, GRID.boards[0].status, Object.values(GRID.boards[0].notes), SEATING.seats.map(s => s.student), SEATING.apartPairs]),
      [['Ava'], { Ava:5 }, { Ava:2 }, ['great start'], ['Ava', '', 'Ben'], [['Ava', 'Ben']]]);
    await pc.give('Ava', 6); await pc.saved();
    // a new class made on the way: My apps' own page asks for the name, so only the trip's start is checked here
    await pc.page.evaluate(() => openApp('settings')); await pc.shot('08-ipad-settings'); await pc.page.evaluate(() => document.querySelector('[data-edit-students]').click()); await pc.page.waitForSelector('text=Open My apps'); await pc.shot('09-edit-in-my-apps');
    await pc.done();
  },
  async 'no internet: keeps working, warns before signing out, loses nothing'(){
    const a = await acctTeacher(pair, `off.${run}@example.com`, 'Ola'); await mkClass(a, 'Wombats');
    const pc = await computer(a); await pc.open('/api/accounts/start'); await until('the class', async () => (await pc.students()).length === 5); await pc.saved();
    await pc.page.evaluate(() => { BEHAVIOR = [{ id:1, name:'Ben', type:'good', note:'kind' }]; Store.set('behavior', BEHAVIOR); });
    await pc.cx.setOffline(true); await pc.give('Ben', 3); await until('the offline dot', () => pc.page.evaluate(() => document.querySelector('#cls-chip').classList.contains('offline'))); assert.equal((await pc.points()).Ben, 3);
    await pc.page.click('#cls-chip'); await pc.page.click('[data-act=out]'); await pc.page.click('text=Stay signed in'); assert.ok((await pc.chip()).includes('Wombats'));
    await pc.page.click('#cls-chip'); await pc.page.click('[data-act=out]'); await pc.page.click('text=Sign out anyway'); await until('signed out', async () => (await pc.chip()) === 'Sign in');
    assert.ok(!/Ava|Chloe|Wombats/.test(await pc.page.evaluate(() => JSON.stringify(localStorage)))); assert.deepEqual(await pc.students(), []);
    await pc.cx.setOffline(false); await pc.open(); await until('the server to hear about the sign-out', async () => (await pc.ls('bye')) === null); assert.equal((await pc.cx.request.post(OS + '/api/t/me')).status(), 401);
    await pc.signIn(); await until('the points back', async () => (await pc.points()).Ben === 3); assert.equal(await pc.page.evaluate(() => BEHAVIOR[0]?.name), 'Ben'); await pc.saved();
    // a sign-in that has run out: still saves here, says so, and sends after signing in again
    await pc.cx.clearCookies({ domain:'localhost', name:/^(?!.*acc)/ }).catch(() => {}); await pc.cx.clearCookies(); await pc.give('Ben', 4); await pc.page.waitForSelector('#ma-again'); await pc.shot('10-sign-in-again'); assert.equal((await pc.points()).Ben, 4);
    await pc.cx.addCookies([...a.jar].map(([name, value]) => ({ name, value, url:pair.acc.base }))); await pc.page.click('#ma-again .btn'); await until('back', async () => pc.page.url().startsWith(OS) && await pc.page.evaluate(() => globalThis.__bootDone && !document.querySelector('#ma-again') && POINTS.students.Ben === 4)); await pc.saved();
    // the sample classroom never touches the class or sends anything
    const n = pc.apis.length; await pc.page.evaluate(async () => { await startDemo(); POINTS.students.Archie = 99; Store.set('points', POINTS); }); await new Promise(r => setTimeout(r, 1800)); assert.equal(pc.apis.length, n); await pc.page.evaluate(() => exitDemo()); assert.deepEqual(await pc.points(), { Ben:4 });
    // problem reports never carry names; a backup file holds no My apps names
    assert.ok(!/Ava|Chloe|Wombats|Ola/.test(await pc.page.evaluate(() => scrub('Ava T and Chloe in Wombats with Ola'))));
    assert.ok(!/Ava|Chloe/.test(await pc.page.evaluate(async () => JSON.stringify(await buildFullBackup()))));
    await pc.done();
  },
  async 'installed app: no class data in the offline store, and it opens with no internet'(){
    const a = await acctTeacher(pair, `sw.${run}@example.com`, 'Sam'); await mkClass(a, 'Echidnas');
    const pc = await computer(a, { sw:'allow' }); await pc.open(); await pc.page.evaluate(() => navigator.serviceWorker.ready); await pc.page.reload(); await until('the worker to take over', () => pc.page.evaluate(() => !!navigator.serviceWorker.controller && globalThis.__bootDone));
    if(await pc.page.locator('[data-skip]').count()) await pc.page.click('[data-skip]');
    await pc.signIn(); await until('the class', async () => (await pc.students()).length === 5); await pc.give('Ben', 2); await pc.saved();
    await pc.page.evaluate(() => fetch('/privacy').then(r => r.text()));
    const kept = await pc.page.evaluate(async () => { const out = []; for(const n of await caches.keys()){ const c = await caches.open(n); for(const q of await c.keys()) out.push([q.url, await (await c.match(q)).text()]); } return out; });
    assert.ok(kept.length >= 8); for(const [u, t] of kept){ assert.ok(!/\/api\/|privacy/.test(u), u); assert.ok(!/Echidnas/.test(t), u); }
    await pc.cx.setOffline(true); await pc.page.goto(OS + '/'); await until('opening offline', () => pc.page.evaluate(() => globalThis.__bootDone === true)); assert.equal((await pc.points()).Ben, 2); assert.ok((await pc.chip()).includes('Echidnas'));
    await pc.cx.close();
  },
};
let bad = 0;
try{
  await Promise.all(Object.entries(stories).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY)).map(async ([name, fn]) => {
    try{ await fn(); console.log(`  ✓ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }catch(e){ bad++; console.log(`  ✗ ${name}\n    ${String(e.stack || e).split('\n').slice(0, 9).join('\n    ')}`); }
  }));
}finally{ await browser.close(); pair.stop(); }
console.log(bad ? `\nBrowser: ${bad} failed.` : '\nBrowser: all good.'); process.exit(bad ? 1 : 0);
