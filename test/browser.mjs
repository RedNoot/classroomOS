/* Classroom OS in a real browser against a local My apps. Each story has its own teacher and browser window, so they run
   side by side. `npm run dev` in one window and PAIR=1 for quick reruns; SHOTS=folder saves pictures; ONLY=word picks stories; REPEAT=9 runs them over and over,
   for a fault that comes and goes. */
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { startPair, ports, client, acctTeacher as teacher, inAccountsDb } from './local.mjs';
let nth = 0; const acctTeacher = (pair, email, name) => teacher(pair, process.env.REPEAT ? `${++nth}.${email}` : email, name);   // a new teacher each time round

const own = ports({ port:8845, accountsPort:8846 }), pair = await startPair(own), run = Date.now().toString(36), t0 = Date.now();
const browser = await chromium.launch(), shots = process.env.SHOTS; if(shots) mkdirSync(shots, { recursive:true });
/* Requests to the app's own server that failed or took over 5 seconds, printed after a failure (any story's: they run four at a time). */
const slips = [], watch = page => { const at = () => new Date().toISOString().slice(14, 23), own = r => r.url().includes('/api/') && r.url().split('/api/')[1].split('?')[0];
  page.on('requestfailed', r => own(r) && slips.push(`${at()} ${own(r)} ${r.failure()?.errorText}`)); page.on('requestfinished', async r => { if(!own(r)) return; const ms = r.timing().responseEnd, s = (await r.response().catch(() => null))?.status(); if(s >= 500 || ms > 5000) slips.push(`${at()} ${own(r)} ${s} ${Math.round(ms)} ms`); }); };
const NAMES = ['Ava T', 'Ava S', 'Ben K', 'Chloe M', 'Dev P'], OS = pair.os.base;
const until = async (what, fn, ms = 30e3) => { const end = Date.now() + ms; let last; for(;;){ try{ last = await fn(); if(last) return last; }catch(e){ last = e.message; } if(Date.now() > end) throw new Error('Never happened: ' + what + ' (' + JSON.stringify(last) + ')'); await new Promise(r => setTimeout(r, 120)); } };

async function mkClass(a, name, names = NAMES){
  const r = await a.post('/api/classes', { name, app:'classroomos' }); assert.ok(r.status < 300, JSON.stringify(r.data));
  const id = r.data.id || r.data.class.id, s = await a.post(`/api/classes/${id}/students`, { names:names.join('\n') }); assert.ok(s.status < 300, JSON.stringify(s.data));
  return id;
}
/* A teacher's computer. `typed` = what was already saved in this browser. */
async function computer(a, { typed, view = { width:1280, height:800 }, sw = 'block', touch = false } = {}){
  const cx = await browser.newContext({ viewport:view, serviceWorkers:sw, hasTouch:touch, ...(shots ? { deviceScaleFactor:2 } : {}) }), apis = [], errors = [];
  if(a) await cx.addCookies([...a.jar].map(([name, value]) => ({ name, value, url:pair.acc.base })));
  await cx.route(/relay\.robmakes|devnotes\.robmakes|cdnjs|open-meteo|fonts\./, r => r.abort());
  if(typed) await cx.addInitScript(t => { if(!localStorage.getItem('cos_seen')) for(const [k, v] of Object.entries(t)) localStorage.setItem('cos_' + k, JSON.stringify(v)); }, { seen:true, ...typed });
  // every single write of class data is watched, not just what is there at the end: a student's name must never be in one
  await cx.exposeFunction('__slip', t => errors.push('a name was saved: ' + t));
  await cx.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v){ const m = /^cos_@.*:(points|seating|jobassign|grid|behavior)$/.test(k) && String(v).match(/.{0,40}["\\0](Ava|Ben|Chloe|Dev|Zed)( \w+)?["\\].{0,40}/); if(m) globalThis.__slip(k.split(':').pop() + ' ' + m[0]); return set.call(this, k, v); }; });
  const page = await cx.newPage(); watch(page);
  // the tools slide away when nobody is using them: bring them back the way a teacher does, then click
  const click = page.click.bind(page); page.click = async (sel, o) => { if(/^(#cls-chip|#dock |\.all-tools|#dock-layout|#layout-more|#undo-btn|#redo-btn|#appfull-btn)/.test(sel) && await page.evaluate(() => document.querySelector('#shelf')?.classList.contains('away'))) await click('#tray-tab'); return click(sel, o); };
  page.on('request', r => { if(r.url().startsWith(OS + '/api/')) apis.push(r.url().slice(OS.length)); });
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  const pc = { cx, page, apis, errors,
    open:async (q = '/') => { await page.goto(OS + q); await until('the page to start', () => page.evaluate(() => globalThis.__bootDone === true)); },
    signIn:async () => { if(await page.locator('.fp').count()) await page.click('[data-fp=teacher]'); else{ await page.click('#cls-chip'); await page.click('#cls-menu [data-act=in]'); } await until('coming back from My apps', async () => page.url().startsWith(OS) && await page.evaluate(() => globalThis.__bootDone === true && !!localStorage.getItem('cos_account'))); },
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
    const first = await computer(null); await first.open(); await first.page.waitForSelector('.fp'); await first.shot('02-front'); await first.page.click('[data-fp=open]'); assert.equal(await first.page.locator('.fp').count(), 0); await first.page.waitForSelector('[data-myapps]'); await first.shot('02-welcome'); await first.done();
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
    const here = await pc.page.evaluate(() => Object.entries(localStorage).filter(([k]) => /^cos_@.*:(points|seating|jobassign|grid|behavior)$/.test(k)).map(x => x[1]).join()); const slip = here.match(/.{0,60}"(Ava|Ben|Chloe)( \w+)?["\\].{0,60}/); assert.ok(!slip, slip?.[0]);
    assert.deepEqual((await pc.ls('students')), TYPED.students); assert.equal((await pc.ls('points')).students.Zed, 9);
    await pc.page.evaluate(() => { Object.assign(SETTINGS, { calm:true, nameSize:1.3 }); applyTheme(); saveSettings(); }); await new Promise(r => setTimeout(r, 300)); await pc.saved();
    assert.deepEqual(await pc.page.evaluate(async () => { const t = JSON.stringify(await buildFullBackup()); return [/calm\W+true/.test(t), /nameSize\W+1\.3/.test(t)]; }), [true, true], 'the new settings are in a backup');
    // their other computer: straight in, same points, no behaviour notes, and the same look
    const two = await computer(a, { view:{ width:390, height:780 } }); await two.open('/api/accounts/start'); await until('the class on the other computer', async () => (await two.points()).Ben === 7); await until('the look on the other computer', () => two.page.evaluate(() => SETTINGS.calm === true && SETTINGS.nameSize === 1.3));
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
    await pc.page.evaluate(() => { POINTS.students = { 'Ava T':5, 'Ava S':2 }; POINTS.goal = 30; Store.set('points', POINTS); GRID.boards[0].status = { 'Ava T':2, 'Ava S':1 }; GRID.boards[0].notes = { 'Ava T\u00001':'great start', 'Ava S\u00000':'plan it' }; Store.set('grid', GRID);
      SEATING.seats = [{ id:1, x:1, y:1, student:'Ava T' }, { id:2, x:9, y:1, student:'Ava S' }, { id:3, x:20, y:1, student:'Ben' }]; SEATING.apartPairs = [['Ava T', 'Ben']]; Store.set('seating', SEATING); });
    await pc.pick('Prep Gum');   // straight away, inside the delay
    assert.deepEqual(await pc.points(), {}); assert.equal(await pc.page.evaluate(() => POINTS.goal), undefined, 'the points target is the other class’s'); assert.deepEqual((await pc.students()).sort(), ['Ava', 'Finn']); assert.notEqual(await pc.page.evaluate(() => GRID.boards[0].id), board);
    await pc.give('Ava', 8); await pc.saved(); await pc.pick('3/4 Wattle'); assert.deepEqual(await pc.points(), { 'Ava T':5, 'Ava S':2 }); assert.equal(await pc.page.evaluate(() => POINTS.goal), 30);
    const other = await computer(a); await other.open('/api/accounts/start'); await until('the points target on another computer', () => other.page.evaluate(() => POINTS.goal === 30)); await other.done();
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
  async 'switching class: windows kept, or each class has its own, and never the last class on the screen'(){
    const a = await acctTeacher(pair, `wins.${run}@example.com`, 'Nia'); await mkClass(a, 'Red Gum'); await mkClass(a, 'Blue Gum', ['Quinn R', 'Tilly W', 'Uma X']); await mkClass(a, 'Grey Gum', ['Yusuf Z']);
    const pc = await computer(a, { view:{ width:1536, height:695 } }), p = pc.page; await pc.open('/api/accounts/start');
    await p.waitForSelector('.ma-opt'); for(const o of await p.$$('.ma-opt[aria-pressed=false]')) await o.click(); await p.click('.ma-picker [data-done]'); await until('a class', async () => (await pc.students()).length > 0);
    if(!(await pc.chip()).includes('Red Gum')) await pc.pick('Red Gum');
    const wins = () => p.evaluate(() => Object.values(openWindows).map(w => w.dataset.app + (w.style.display === 'none' ? ' (min)' : '')).sort()), RED = /Ava|Ben|Chloe|Dev/, BLUE = /Quinn|Tilly|Uma/;
    const words = () => p.evaluate(() => Object.values(openWindows).map(w => w.textContent + [...w.querySelectorAll('input,textarea')].map(i => i.value).join(' ')).join(' '));
    // every tool that shows a class, filled in, one of them minimised, and a form's results
    await p.evaluate(async () => { POINTS.mode = 'students'; Store.set('points', POINTS); BEHAVIOR = [{ id:1, name:'Ben', type:'positive', note:'kind', time:'09:40' }]; Store.set('behavior', BEHAVIOR);
      const { id } = await FormsAPI.call('save', { form:{ title:'Exit ticket', named:true, fields:[{ type:'yesno', label:'Done?' }] } }); await FormsAPI.call('start', { id, class:FormsAPI.classId() });
      for(const id of ['timer', 'names', 'groups', 'queue', 'points', 'behavior', 'jobs', 'seating', 'grid', 'settings', 'forms']) openApp(id); });
    const inWin = (app, sel) => p.evaluate(([app, sel]) => { Object.values(openWindows).find(w => w.dataset.app === app).querySelector(sel).click(); }, [app, sel]);
    await inWin('groups', '[data-go]'); await inWin('queue', '[data-all]'); await inWin('jobs', '[data-auto]'); await inWin('names', '[data-pick]'); await p.waitForTimeout(900);
    await until('the form', () => p.evaluate(() => !!document.querySelector('.form-li [data-results]'))); await p.evaluate(() => [...document.querySelectorAll('.form-li')].find(f => f.textContent.includes('Exit ticket')).querySelector('[data-results]').click()); await until('its results', async () => (await words()).includes('0 of 5 in'));
    await p.evaluate(() => { const w = Object.values(openWindows).find(w => w.dataset.app === 'points'); w.style.left = '333px'; w.style.top = '111px'; w.querySelector('.min').click(); });
    const all = await wins(); assert.equal(all.length, 11); assert.match(await words(), RED);
    const timer = () => p.evaluate(() => document.querySelector('.win[data-app=timer]')?.dataset.mark || ''); await p.evaluate(() => { document.querySelector('.win[data-app=timer]').dataset.mark = 'same one'; });
    // ticked, as it has always been: the same windows, now about Blue Gum
    await p.click('#cls-chip'); assert.equal(await p.isChecked('[data-keep]'), true); await p.waitForTimeout(200); await pc.shot('17-keep-ticked'); await p.keyboard.press('Escape');
    await pc.pick('Blue Gum'); await until('Blue Gum in the windows', async () => BLUE.test(await words())); assert.deepEqual(await wins(), all); assert.doesNotMatch(await words(), RED); assert.equal(await timer(), 'same one');
    await pc.pick('Red Gum'); await until('Red Gum in the windows', async () => RED.test(await words())); assert.deepEqual(await wins(), all); assert.doesNotMatch(await words(), BLUE);
    // unticked, the menu staying open to say what that does: a class that has none starts clear
    await p.click('#cls-chip'); await p.click('[data-keep]'); assert.match(await p.textContent('[data-keep-hint]'), /had last time/); await pc.shot('18-keep-unticked'); await p.keyboard.press('Escape');
    await pc.pick('Grey Gum'); await until('a clear desktop', async () => (await wins()).length === 0); assert.match(await p.textContent('#ma-note'), /Grey Gum has no windows of its own yet/); await pc.shot('19-clear');
    await p.evaluate(() => { openApp('queue'); openApp('timer'); }); await inWin('queue', '[data-all]'); assert.match(await words(), /Yusuf/);
    // back: Red Gum's own windows, where they were, one still minimised, and none of Grey Gum's names
    await pc.pick('Red Gum'); await until('Red Gum’s windows', async () => (await wins()).length === 11); assert.deepEqual(await wins(), all); assert.doesNotMatch(await words(), /Yusuf/); assert.match(await words(), RED);
    assert.deepEqual(await p.evaluate(() => { const w = document.querySelector('.win[data-app=points]'); return [w.style.left, w.style.top]; }), ['333px', '111px']);
    await pc.pick('Grey Gum'); await until('Grey Gum’s two', async () => (await wins()).join() === 'queue,timer'); assert.doesNotMatch(await words(), RED);
    // remembered after a reload, and nothing kept about windows holds a name or is sent
    await pc.saved(); await p.waitForTimeout(600); await p.reload(); await until('the page again', () => p.evaluate(() => globalThis.__bootDone === true && Object.keys(openWindows).length === 2)); await p.click('#cls-chip'); assert.equal(await p.isChecked('[data-keep]'), false);
    assert.ok(!/Ava|Ben|Quinn|Yusuf/.test(await p.evaluate(() => Object.entries(localStorage).filter(([k]) => /windows$|session_wins$/.test(k)).join())));
    // ticked again: Red Gum gets Grey Gum's two windows, not its own eleven
    await p.click('[data-keep]'); await p.keyboard.press('Escape'); await pc.pick('Red Gum'); await until('Red Gum', async () => (await pc.students()).includes('Ben')); await p.waitForTimeout(300); assert.deepEqual(await wins(), ['queue', 'timer']); assert.doesNotMatch(await words(), /Yusuf/);
    // a form half written is not thrown away by a switch
    await p.evaluate(() => openApp('forms')); await p.click('.win [data-new]'); await p.fill('.win [data-title]', 'Half written'); await pc.pick('Blue Gum'); assert.equal(await p.inputValue('.win [data-title]'), 'Half written');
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
    await pc.page.waitForSelector('.fp');   // a new computer signs in from the front page
    await pc.signIn(); await until('the class', async () => (await pc.students()).length === 5); await pc.give('Ben', 2); await pc.saved();
    await pc.page.evaluate(() => fetch('/privacy').then(r => r.text()));
    const kept = await pc.page.evaluate(async () => { const out = []; for(const n of await caches.keys()){ const c = await caches.open(n); for(const q of await c.keys()) out.push([q.url, await (await c.match(q)).text()]); } return out; });
    assert.ok(kept.length >= 8); for(const [u, t] of kept){ assert.ok(!/\/api\/|privacy|\/front\//.test(u), u); assert.ok(!/Echidnas/.test(t), u); }
    await pc.cx.setOffline(true); await pc.page.goto(OS + '/'); await until('opening offline', () => pc.page.evaluate(() => globalThis.__bootDone === true)); assert.equal((await pc.points()).Ben, 2); assert.ok((await pc.chip()).includes('Echidnas'));
    await pc.cx.close();
  },
  async 'no classes yet: the empty list, a trip to make one, back out, then make it'(){
    const a = await acctTeacher(pair, `empty.${run}@example.com`, 'Priya'), other = await a.post('/api/classes', { name:'From another app', app:'otherapp' }); assert.ok(other.status < 300);
    const pc = await computer(a, { typed:TYPED, view:{ width:390, height:780 } }), p = pc.page; await pc.open(); await pc.signIn();
    await p.waitForSelector('.ma-picker [data-report=missing-make-class]'); const words = await p.textContent('.ma-picker'); assert.match(words, /From another app is an Other App class|A class you made in another app may only open there/); assert.equal(await p.locator('.ma-picker .modal-foot .btn').count(), 1);   // the second wording is for an older My apps
    await p.waitForTimeout(300); await pc.shot('11-phone-empty-picker');
    const away = async () => { await p.click('.ma-picker [data-report=missing-make-class]'); await p.waitForURL(u => u.href.startsWith(pair.acc.base)); }, home = () => until('Classroom OS again', async () => p.url().startsWith(OS) && await p.evaluate(() => globalThis.__bootDone === true));
    await away(); await p.click('[data-backapp=""]'); await home();                       // changed their mind
    await p.waitForSelector('.ma-picker [data-report=missing-make-class]'); assert.deepEqual(await pc.students(), TYPED.students); assert.equal((await pc.points()).Zed, 9);
    await away(); await p.goBack(); await home(); assert.deepEqual(await pc.students(), TYPED.students);   // the browser's own back button
    if(!await p.locator('.ma-picker').count()){ await p.click('#cls-chip'); await p.click('#cls-menu [data-act=new]'); await p.waitForURL(u => u.href.startsWith(pair.acc.base)); }else await away();
    await p.fill('#newc input', '3/4 Banksia'); await p.press('#newc input', 'Enter'); await p.waitForSelector('textarea[name=names]'); await p.fill('textarea[name=names]', 'Ava T\nBen K\nChloe M');
    await p.locator('form:has(textarea[name=names]) button').last().click(); await until('the names to be added', async () => (await p.textContent('body')).includes('Chloe'));
    await p.click('[data-backapp]:not([data-backapp=""])'); await home();
    await until('the new class to open', async () => (await pc.chip()).includes('3/4 Banksia')); assert.equal(new URL(p.url()).search, '');
    await p.waitForSelector('text=Yes, bring it over');                                   // and the typed class can come across
    await p.reload(); await until('it to stay open', async () => (await pc.chip()).includes('3/4 Banksia')); await pc.done();
  },
  async '40 classes on a phone: year groups, own classes first, Just mine, Clear, Done in reach'(){
    const a = await acctTeacher(pair, `many.${run}@example.com`, 'Sam'), b = await acctTeacher(pair, `other.${run}@example.com`, 'Kim'), id = 'sch_many_' + run; await mkClass(a, 'Sample');
    await inAccountsDb(own.accountsPort, d => {
      const t = m => d.prepare('SELECT id FROM teachers WHERE email = ?').get(m).id, me = t(`many.${run}@example.com`), kim = t(`other.${run}@example.com`), now = Date.now(), { year } = d.prepare('SELECT c.year FROM classes c JOIN class_teachers x ON x.class_id = c.id WHERE x.teacher_id = ?').get(me);
      d.prepare('DELETE FROM classes WHERE id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?)').run(me);
      const put = (table, row) => { const cols = d.prepare(`PRAGMA table_info(${table})`).all(); for(const c of cols) if(c.notnull && c.dflt_value == null && !(c.name in row)) row[c.name] = /INT|REAL/i.test(c.type) ? now : 'x' + Math.random().toString(36).slice(2, 10);
        const ks = Object.keys(row).filter(k => cols.some(c => c.name === k)); d.prepare(`INSERT INTO ${table} (${ks}) VALUES (${ks.map(() => '?')})`).run(...ks.map(k => row[k])); };
      put('schools', { id, name:'Wattle Primary', plan:'school' }); put('school_apps', { school_id:id, app_id:'classroomos', is_on:1 }); for(const x of [me, kim]) put('school_staff', { school_id:id, teacher_id:x, role:'teacher' });
      for(let i = 0; i < 40; i++){ const c = `cls_many_${run}_${i}`; put('classes', { id:c, name:`${i % 7 || 'Prep'} Class ${i}`, school_id:id, year }); put('class_teachers', { class_id:c, teacher_id:i < 3 ? me : kim, role:'owner' });
        const s = `stu_many_${run}_${i}`; put('students', { id:s, school_id:id, first_name:'Kid', initial:'K' }); put('enrolments', { class_id:c, student_id:s, year, year_level:i % 7 }); }
    });
    const pc = await computer(a, { view:{ width:390, height:780 } }), p = pc.page; await pc.open(); await p.keyboard.press('Escape'); await pc.open('/api/accounts/start');
    await p.waitForSelector('.ma-picker .ma-opt'); const rows = () => p.locator('.ma-opt').count(); await p.waitForTimeout(300); await pc.shot('12-phone-40-classes');
    assert.equal(await rows(), 40); assert.ok(!(await p.textContent('.ma-picker')).includes('Kid')); assert.ok(await p.locator('.ma-picker h3').count() >= 7);
    assert.match(await p.locator('.ma-opt').first().textContent(), /Yours/);
    const inView = async sel => { const r = await p.locator(sel).boundingBox(); return r && r.x >= 0 && r.y >= 0 && r.x + r.width <= 390 && r.y + r.height <= 780; };
    assert.ok(await inView('.ma-picker [data-done]'), 'Done is on the screen'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scrolling'); assert.ok((await p.locator('.ma-opt').first().boundingBox()).height >= 44);
    await p.click('[data-mine]'); assert.equal(await rows(), 3); await p.locator('.ma-opt').nth(0).click(); await p.locator('.ma-opt').nth(1).click(); assert.match(await p.textContent('.ma-picker [data-n]'), /^2 /);
    await p.click('[data-mine]'); assert.equal(await rows(), 40); await p.click('[data-clear]'); assert.match(await p.textContent('.ma-picker [data-n]'), /^0 /); assert.ok(await p.isDisabled('[data-done]'));
    await p.fill('[data-q]', 'class 39'); assert.equal(await rows(), 1); await p.locator('.ma-opt').click(); await p.click('[data-done]'); await until('it to open', async () => (await pc.chip()).includes('Class 39'));
    await p.setViewportSize({ width:1920, height:1080 }); await p.click('#cls-chip'); await p.waitForTimeout(300); await pc.shot('13-projector'); await pc.done();
  },
  async 'windows as they open: desks and notes show, messages appear, nothing shrinks away or is cut off'(){
    const students = Array.from({ length:28 }, (_, i) => `Kid${i} ${'ABCDEFG'[i % 7]}`);
    for(const [n, view] of [['desk', { width:1280, height:800 }], ['ipad', { width:1024, height:768 }]]){
      const pc = await computer(null, { view, typed:{ students, seating:{ seats:[], pairs:[['Kid1 B', 'Kid2 C']], apartPairs:[], prefs:{} } } }), p = pc.page; await pc.open();
      const show = async id => { await p.evaluate(id => { document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); }, id); await p.waitForTimeout(250); };
      const size = sel => p.locator(sel).first().boundingBox();
      await show('seating'); for(let i = 0; i < 6; i++) await p.locator('[data-row]').click();
      assert.ok((await size('.seat-floor')).height > 150, 'room for desks'); assert.equal(await p.locator('.seat').count(), 30);
      const apart = () => p.evaluate(() => { const r = [...document.querySelectorAll('.seat')].map(s => s.getBoundingClientRect()); return !r.some((a, i) => r.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)); });
      assert.ok(await apart(), 'no desk sits on another'); await p.locator('[data-add]').click(); assert.ok(await apart(), 'one more desk finds a free spot');
      const last = p.locator('.seat').last(); const lb = await last.boundingBox(), fl = await size('.seat-scroll'); assert.ok(lb.y + lb.height <= fl.y + fl.height + 1, 'the new desk is in view'); assert.ok(await p.locator('.seat-scroll').evaluate(e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), 'the whole room is in view');
      await p.mouse.move(lb.x + 50, lb.y + 30); await p.mouse.down(); await p.mouse.move(lb.x - 150, lb.y + 20, { steps:4 }); await p.mouse.up(); assert.ok(Math.abs((await last.boundingBox()).x - lb.x + 200) < 3, 'desks drag on a scrolled floor');
      await p.locator('.seat .seat-x').last().evaluate(b => b.click()); await p.locator('.seat-scroll').evaluate(e => { e.scrollTop = 0; });
      const f = await size('.seat-floor'), d = await size('.seat'); assert.ok(d.y >= f.y && d.y + d.height <= f.y + f.height, 'the first desk is on the floor');
      await p.locator('[data-fill]').click(); assert.match(await p.textContent('#undo-toast.show'), /^Seated/); assert.ok(await p.locator('.seat.filled').count() > 0); await pc.shot(`14-${n}-seating`);
      await show('cork'); assert.ok((await size('.cork-board')).height > 150, 'room for notes');
      await show('groups'); await p.locator('.win [data-go]').click(); await p.waitForTimeout(250); assert.ok((await size('.win [data-go]')).height > 24, 'groups stay readable'); await pc.shot(`15-${n}-groups`);
      // the lists read from the back of the room: never shrunk, at any window size, and every name can be scrolled to
      const lists = { queue:'[data-list]', points:'[data-students]', behavior:'[data-log]', jobs:'[data-list]', reminders:'[data-list]' };
      await p.evaluate(names => { BEHAVIOR = names.map((name, i) => ({ id:i, name, type:'positive', note:'kind', time:'09:40' })); JOBS = names.map((_, i) => 'Job ' + i); POINTS.mode = 'students'; REMINDERS = names.map((_, i) => ({ id:i, label:'Library books ' + i, time:'10:00', days:[1, 2, 3], sound:'ding' })); }, students);
      for(const [id, sel] of Object.entries(lists)){
        await show(id); await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => 0)))); if(id === 'queue') await p.locator('[data-all]').click();
        for(const how of ['as it opens', 'small', 'maximised']){
          await p.evaluate(how => { const w = document.querySelector('.win'); if(how === 'small'){ w.style.width = '300px'; w.style.height = '260px'; fitWindowContent(w); } if(how === 'maximised') toggleWinMax(w); }, how); await p.waitForTimeout(120);
          const r = await p.evaluate(sel => { const b = document.querySelector('.win .win-body'), l = b.querySelector(sel), items = [...l.querySelectorAll('.list-item')], names = items.map(x => x.querySelector('.nm')); items.at(-1).scrollIntoView();
            const q = items.at(-1).getBoundingClientRect(), c = b.getBoundingClientRect();
            return { n:items.length, size:Math.min(...names.map(x => parseFloat(getComputedStyle(x).fontSize))), shrunk:!!b.querySelector('.win-scale'), reach:q.top >= c.top - 1 && q.top < c.bottom - 10, cut:items.some(x => x.scrollWidth > x.clientWidth + 1), over:items.some((x, i) => items.some((y, j) => j > i && (([m, o]) => m.left < o.right - 1 && o.left < m.right - 1 && m.top < o.bottom - 1 && o.top < m.bottom - 1)([x.getBoundingClientRect(), y.getBoundingClientRect()]))) }; }, sel);
          assert.deepEqual({ ...r, size:r.size >= 22 }, { n:28, size:true, shrunk:false, reach:true, cut:false, over:false }, `${id} ${how}: ${JSON.stringify(r)}`);
        }
      }
      await show('points'); const row = p.locator('.win .list-item').nth(26), from = await p.evaluate(() => { const l = document.querySelector('.win [data-students]'); l.scrollTop = 1e4; return l.scrollTop; });
      for(const b of ['[data-p]', '[data-p]', '[data-m]']) await row.locator(b).evaluate(x => x.click());   // not Playwright's click: on a busy computer it scrolls the list itself to reach the button
      assert.equal(await row.locator('.pill').textContent(), '1'); assert.equal(Object.values(await pc.points()).reduce((x, y) => x + y, 0), 1);
      assert.ok(from > 100 && await p.evaluate(() => document.querySelector('.win [data-students]').scrollTop) === from, 'giving a point leaves the list where it was'); await pc.shot(`15-${n}-points`);
      await p.locator('.win [data-m=class]').click(); assert.ok((await size('.win [data-cnum]')).height > 40, 'the class score still shows');
      await show('queue'); await p.locator('.win [data-all]').click(); await p.evaluate(() => { document.querySelector('.win [data-list]').scrollTop = 400; }); await p.locator('.win .list-item').nth(9).locator('[data-up]').click();
      assert.equal(await p.locator('.win .list-item').count(), 27); assert.ok(await p.evaluate(() => document.querySelector('.win [data-list]').scrollTop) > 300, 'ticking someone off leaves the queue where it was'); await pc.shot(`15-${n}-queue`);
      await show('settings'); assert.ok(await p.evaluate(() => !document.querySelector('.win-settings .win-scale')), 'settings stay full size'); await pc.shot(`16-${n}-settings`);
      for(const id of ['timer', 'spinner', 'grid', 'noise', 'names', 'points', 'groups', 'settings']){ await show(id);
        const over = await p.evaluate(() => { const b = document.querySelector('.win .win-body'), r = b.getBoundingClientRect(); return [...b.querySelectorAll('button,select,input')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.right > r.right + 1; }).map(e => e.textContent || e.tagName); });
        assert.deepEqual(over, [], id + ' runs off its right edge'); }
      await pc.done();
    }
  },
  async 'the look: old saved settings still work, every setting is on a card, and a phone leaves the board alone'(){
    // a teacher from before the new look: dark theme, own accent, own dock order, a tool turned off, windows left open
    const wins = [{ app:'points', x:333, y:111, w:640, h:420, z:5 }, { app:'names', x:20, y:40, w:560, h:380, z:4, min:true }];
    const settings = { theme:'dusk', accent:'#112233', dysFont:true, enabled:{ dice:false }, order:['noise', 'timer', 'names'], schedLevel:'hidden' };
    const pc = await computer(null, { view:{ width:1536, height:695 }, typed:{ students:NAMES, settings, session_wins:wins } }), p = pc.page; await pc.open();
    assert.deepEqual(await p.evaluate(() => { const c = getComputedStyle(document.documentElement), d = document.documentElement.dataset; return [d.theme, d.dys, d.calm, c.getPropertyValue('--accent').trim(), c.getPropertyValue('--accent-ink').trim()]; }), ['dusk', '1', '0', '#112233', '#ffffff']);
    assert.ok(await p.evaluate(() => document.fonts.load('700 20px OpenDyslexic').then(f => f.length > 0)), 'the friendly font comes with the app');
    assert.deepEqual(await p.$$eval('#dock [data-appid]', l => l.slice(0, 3).map(b => b.dataset.appid)), ['noise', 'timer', 'names']);
    await p.click('.all-tools'); assert.equal(await p.locator('#dock-submenu [data-appid=dice]').count(), 0); assert.equal(await p.locator('#dock-submenu [data-appid=task]').count(), 1); await p.keyboard.press('Escape');
    assert.equal(await p.locator('#dock-submenu').count(), 0); assert.equal(await p.evaluate(() => Object.keys(openWindows).length), 2, 'Escape closed the menu, not a tool');
    assert.equal((await pc.ls('settings')).theme, 'dusk', 'what was saved is not rewritten');
    // a put-away tool comes back from the dock, and goes again
    const gone = () => p.evaluate(() => Object.values(openWindows).find(w => w.dataset.app === 'names').style.display === 'none');
    await p.click('#dock [data-appid=names]'); assert.equal(await gone(), false); await p.click('#dock [data-appid=names]'); assert.equal(await gone(), true);
    // on a phone the tool fills the screen, and where it sits on the board is remembered as it was
    await p.waitForTimeout(500); const before = (await pc.ls('session_wins')).map(({ app, x, y, w, h }) => ({ app, x, y, w, h }));
    assert.deepEqual(before.find(w => w.app === 'points'), { app:'points', x:333, y:111, w:640, h:420 });
    await p.setViewportSize({ width:390, height:844 }); await pc.open(); await p.waitForTimeout(500); const box = await p.locator('.win.front').boundingBox(); assert.ok(box.width > 360 && box.x >= 0 && box.x + box.width <= 390);
    await p.click('#dock [data-appid=names]'); assert.equal(await p.locator('.win:visible').count(), 1, 'one tool at a time'); await p.evaluate(() => { autoSnap(); applySnap('2h'); saveSession(); }); await p.waitForTimeout(500);
    const after = (await pc.ls('session_wins')).map(({ app, x, y, w, h }) => ({ app, x, y, w, h })); for(const w of before) assert.deepEqual(after.find(x => x.app === w.app), w);
    // Settings: everything is behind a card, and nothing is behind none
    await p.setViewportSize({ width:1536, height:695 }); await pc.open(); await p.evaluate(() => openSettings()); const cards = await p.$$eval('.set-card', l => l.map(b => b.dataset.card)); assert.equal(cards.length, 9);
    const want = 'class save-class edit-students class-count themes name-size accent accent-reset dys calm-set keys sched-on sched-side pushmode pushhint edit-sched edit-subj storage-info bk-status bk-restore rerun demo demo-note bug tools test-hook test-stat export import wipe'.split(' '), seen = new Set();
    for(const c of cards){ await p.click(`.set-card[data-card=${c}]`); for(const k of await p.evaluate(want => want.filter(k => { const e = document.querySelector(`.win-settings [data-${k}]`); return e && !e.closest('[hidden]'); }), want)) seen.add(k); await p.locator('.set-sec:not([hidden]) [data-back]').click(); }
    assert.deepEqual(want.filter(k => !seen.has(k)), []);
    await p.fill('[data-find]', 'timetable'); assert.equal(await p.locator('.set-card').count(), 1); await p.click('.set-card'); await p.evaluate(() => refreshOpen(['settings'])); assert.ok(await p.locator('[data-edit-sched]').isVisible(), 'a redraw comes back to the same section');
    await p.evaluate(() => openSettings('look')); await p.click('[data-name-size] [data-v="1.3"]'); await p.click('[data-theme-key=meadow]'); await p.evaluate(() => openSettings('read')); await p.click('[data-calm-set]'); await p.waitForTimeout(100);
    await pc.open(); assert.deepEqual(await p.evaluate(() => { const d = document.documentElement; return [d.dataset.theme, d.dataset.calm, d.style.getPropertyValue('--ns')]; }), ['meadow', '1', '1.3']);
    await p.evaluate(() => { SETTINGS.theme = 'something old'; applyTheme(); }); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'daylight');
    await pc.done();
  },
  async 'Name picker and Timer: everyone gets a turn, and the time is right'(){
    const students = ['Ava T', 'Ava T', 'Persephone-Rose Xanthopoulos', 'Bo'], pc = await computer(null, { typed:{ students } }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await pc.open();
    await p.evaluate(() => openApp('names')); const got = [], big = () => p.evaluate(() => { const b = document.querySelector('.names-main b.got'), r = b.getBoundingClientRect(), m = b.closest('.win-body').getBoundingClientRect(); return { name:b.textContent, size:parseFloat(getComputedStyle(b).fontSize), fits:r.left >= m.left - 1 && r.right <= m.right + 1 }; });
    for(let i = 0; i < 4; i++){ await p.click('[data-pick]'); const b = await big(); got.push(b.name); assert.ok(b.fits && b.size >= 22, JSON.stringify(b)); }
    assert.deepEqual(got.sort(), [...students].sort(), 'no repeats, and two students can share a name'); assert.equal(await p.textContent('.win [data-count]'), 'Everyone has had a turn'); assert.equal(await p.locator('canvas.party').count(), 0, 'no confetti when things should be still');
    await p.click('[data-restart]'); assert.match(await p.textContent('.win [data-count]'), /^4 of 4/); await p.click('.names [data-m=wheel]'); await p.click('[data-pick]'); await until('the wheel to land', () => p.locator('[data-wheelresult].got').count()); assert.match(await p.textContent('.win [data-count]'), /^3 of 4/);
    await p.evaluate(() => refreshOpen(['names'])); assert.match(await p.textContent('.win [data-count]'), /^3 of 4/, 'a redraw keeps who has been picked');
    await p.clock.install(); await p.evaluate(() => { closePop(); document.querySelector('.win .close').click(); openApp('timer'); }); const time = () => p.textContent('.win [data-disp]');
    await p.click('.timer [data-set="60"]'); assert.equal(await time(), '01:00'); await p.click('.timer [data-go]'); await p.clock.runFor(10000); assert.equal(await time(), '00:50'); await p.click('.timer [data-add]'); await p.clock.runFor(400); assert.match(await time(), /^01:(50|49)$/); 
    await p.click('.timer [data-go]'); const held = await time(); await p.clock.runFor(5000); assert.equal(await time(), held, 'paused'); await p.click('.timer [data-go]'); await p.clock.runFor(111000); assert.equal(await time(), "Time's up"); assert.match(await p.textContent('#toasts'), /Time is up/);
    await p.click('.timer [data-reset]'); await p.click('.timer [data-disp]'); await p.fill('.timer [data-type]', '2:30'); await p.keyboard.press('Enter'); assert.equal(await time(), '02:30');
    await p.click('.timer [data-m=watch]'); await p.click('.timer [data-go]'); await p.clock.runFor(65000); assert.equal(await time(), '01:05'); await p.click('.win .more'); assert.ok(await p.locator('.menu [data-snd]').isVisible(), 'the sound is in the menu');
    await pc.done();
  },
};
/* Stories for one tool or a set of them can live in their own file: test/stories/<name>.mjs with
   export default ({ computer, until, assert, NAMES }) => ({ async 'what it shows'(){ … } }) */
for(const f of readdirSync(new URL('./stories/', import.meta.url)).filter(f => f.endsWith('.mjs'))) Object.assign(stories, (await import('./stories/' + f)).default({ computer, until, assert, NAMES, pair, mkClass, client, acctTeacher }));
let bad = 0;
/* After a failure: what was on each screen still open, so a fault that only happens when the computer is busy can be explained. */
const screens = async () => { for(const x of slips.splice(0)) console.log('      request: ' + x); for(const cx of browser.contexts()) for(const p of cx.pages()) console.log('      open: ' + await Promise.race([p.evaluate(() => [location.pathname, 'note: ' + (document.querySelector('#ma-note')?.innerText || '-'), 'menu: ' + (document.querySelector('#cls-chip')?.innerText || '-'), 'dialog: ' + (document.querySelector('.modal')?.innerText.slice(0, 80) || '-')].join(' | ').replace(/\s+/g, ' ')), new Promise(r => setTimeout(r, 2000, 'no answer'))]).catch(x => x.message.split('\n')[0])); };
try{
  const todo = Array.from({ length:+process.env.REPEAT || 1 }, () => Object.entries(stories).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY))).flat();   // four at a time: all at once, pages time out
  await Promise.all(Array.from({ length:4 }, async () => { for(let s; s = todo.shift();){ const [name, fn] = s;
    try{ await fn(); console.log(`  ✓ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }catch(e){ bad++; console.log(`  ✗ ${name}\n    ${String(e.stack || e).split('\n').slice(0, 9).join('\n    ')}`); await screens(); }
  } }));
}finally{ await browser.close(); pair.stop(); }
console.log(bad ? `\nBrowser: ${bad} failed.` : '\nBrowser: all good.'); process.exit(bad ? 1 : 0);
