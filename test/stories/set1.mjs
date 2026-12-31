/* Seating, Groups, Queue and Points: the tools with a name for every student. */
const KIDS = [...Array.from({ length:26 }, (_, i) => 'Student ' + (i + 1)), 'Bartholomew U', 'Persephone-Rose X'];
const TOOLS = ['points', 'queue', 'groups', 'seating'];
const rowsOf = n => Array.from({ length:n }, (_, i) => ({ id:i + 1, x:24 + (i % 5) * 120, y:56 + Math.floor(i / 5) * 92, student:'' }));
const SEEN = { points:1, queue:1, groups:1, seating:1 };   // the first-time tip takes room and arrives late
const show = (p, id) => p.evaluate(async id => { document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); await new Promise(r => setTimeout(r, 250)); }, id);
const mid = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height * .6]; };
const drag = async (p, [x, y], [x2, y2]) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2, { steps:4 }); await p.mouse.move(x2, y2, { steps:4 }); await p.mouse.up(); };
const fingers = async p => { const c = await p.context().newCDPSession(p); await c.send('Emulation.setTouchEmulationEnabled', { enabled:true });
  const send = (type, at) => c.send('Input.dispatchTouchEvent', { type, touchPoints:at ? [{ x:at[0], y:at[1] }] : [] });
  return async (a, b, end = 'touchEnd') => { await send('touchStart', a); for(let i = 1; i <= 6; i++) await send('touchMove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await send(end); }; };
const seats = p => p.evaluate(() => SEATING.seats.map(s => ({ ...s })));
const desk = (p, id) => p.locator(`.seat[data-id="${id}"]`);

export default ({ computer, until, assert, pair, mkClass, client, acctTeacher }) => ({
  async 'Points, Queue, Groups and Seating fit in every look, big or small, and with no class'(){
    for(const students of [KIDS, []]){
      const pc = await computer(null, { typed:{ coach_seen:SEEN, students, seating:{ seats:students.length ? rowsOf(28) : [], pairs:students.length ? [[KIDS[0], KIDS[1]]] : [], apartPairs:[], prefs:{} } } }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await pc.open();
      for(const [w, h] of [[1536, 695], [1920, 1080], [820, 1180], [1180, 820], [390, 844]]){
        await p.setViewportSize({ width:w, height:h });
        for(const look of [{ theme:'daylight' }, { theme:'dusk', dysFont:true, nameSize:1.3 }]) for(const each of [...TOOLS, 'points each']) for(const small of w === 1536 ? [false, true] : [false]){
          const id = each.split(' ')[0], bad = await p.evaluate(async ({ look, id, small, each }) => {
            POINTS.mode = each === 'points each' ? 'students' : 'class';
            Object.assign(SETTINGS, { theme:'daylight', dysFont:false, nameSize:1 }, look); applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready;
            document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); const win = document.querySelector('.win'); if(small){ win.style.width = '300px'; win.style.height = '260px'; }
            for(const k of id === 'queue' ? ['[data-all]'] : id === 'seating' ? ['[data-fill]'] : []){ const b = win.querySelector(k); if(b && !b.disabled) b.click(); }
            await new Promise(r => setTimeout(r, 200)); const box = win.querySelector('.win-body').getBoundingClientRect(), out = [];
            const lists = [...win.querySelectorAll('.points-list,.queue-list,.groups-list,.seat-scroll,.seat-pool,.seat-start')];
            for(const e of win.querySelectorAll('.win-body button, .win-body b, .win-body .nm')){ if(!e.offsetParent) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if(!r.width || s.visibility === 'hidden') continue;
              const list = lists.some(l => l.contains(e)); if(r.left < box.left - 1 && !e.closest('.seat-scroll,.seat-pool') || !e.closest('.seat-scroll,.seat-pool') && r.right > box.right + 1 || !list && (r.top < box.top - 1 || r.bottom > box.bottom + 1)) out.push('outside: ' + (e.textContent || e.className) + ' ' + [r.left, r.top, r.right, r.bottom, box.left, box.top, box.right, box.bottom].map(Math.round)); }
            for(const e of win.querySelectorAll('.win-body .nm, .win-body .filled .seat-name, .win-body .seat-chip')){ if(!e.offsetParent) continue; const f = parseFloat(getComputedStyle(e).fontSize), least = !e.matches('.seat-name') ? 22 * (look.nameSize || 1) : small || innerWidth < 700 ? 8.5 : look.dysFont ? 12 : 16;   // the whole room is shown, so its names may be smaller
              if(f < least - .1) out.push(`small ${f}: ${e.textContent}`);
              if(e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 11 && e.matches('.seat-name')) out.push(`cut off ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}: ${e.textContent}`); }
            const room = id === 'seating' && !small && win.querySelector('.seat-scroll'); if(room && room.clientHeight && !(look.dysFont && innerWidth < 700) && (room.scrollHeight > room.clientHeight + 1 || room.scrollWidth > room.clientWidth + 1)) out.push(`the room scrolls: ${room.scrollWidth}x${room.scrollHeight} in ${room.clientWidth}x${room.clientHeight}`);
            for(const s of win.querySelectorAll('[data-strip]:not(.wraps)')){ const t = [...s.children].filter(x => x.offsetWidth).map(x => x.getBoundingClientRect()); if(t.some(r => r.top > t[0].bottom)) out.push('two rows of buttons'); }
            return out;
          }, { look, id, small, each });
          assert.deepEqual(bad, [], `${each} ${w}x${h} ${look.theme}${small ? ' small' : ''} ${students.length} students`);
          await pc.shot(`set1-${each.replace(' ', '-')}-${w}-${look.theme}${small ? '-small' : ''}-${students.length}`);
        }
      }
      await pc.done();
    }
  },
  async 'Points: taps count, minus takes one off, undo works, and the jar keeps the class score'(){
    const pc = await computer(null, { view:{ width:1536, height:695 }, typed:{ coach_seen:SEEN, students:KIDS, points:{ mode:'students', class:19, students:{ 'Student 2':4 } } } }), p = pc.page; await pc.open(); await show(p, 'points');
    const row = p.locator('.points .list-item').first(); await row.locator('[data-p]').click(); await row.locator('[data-p]').click(); await row.locator('[data-m]').click(); assert.equal(await row.locator('.pill').textContent(), '1');
    await row.locator('[data-m]').click(); await row.locator('[data-m]').click(); assert.equal(await row.locator('.pill').textContent(), '-1'); assert.equal((await pc.ls('points')).students['Student 1'], -1);
    assert.match(await p.textContent('[data-sum]'), /^3 points/);
    await p.waitForTimeout(700); await p.click('#undo-btn'); await until('undo', async () => (await pc.points())['Student 1'] !== -1);
    await p.click('.points [data-m=class]'); assert.equal(await p.textContent('[data-cnum]'), '19'); assert.equal(await p.locator('.star').count(), 19);
    await p.click('.points [data-d="1"]'); assert.match(await p.textContent('[data-jarsay]'), /jar is full/); await p.click('.points [data-d="5"]'); assert.equal(await p.locator('.star').count(), 5); assert.equal((await pc.ls('points')).class, 25);
    await p.click('.points [data-reset]'); assert.equal((await pc.ls('points')).class, 0); await p.click('.points [data-reset]'); assert.equal((await pc.ls('points')).class, 25);
    await pc.done();
  },
  async 'Points: the teacher sets the target, the jar fills in step with it, and it is kept for each class'(){
    for(const [width, height] of [[1536, 695], [820, 1180]]){
      const pc = await computer(null, { view:{ width, height }, typed:{ coach_seen:SEEN, students:KIDS, points:{ mode:'class', class:8, students:{} } } }), p = pc.page; await pc.open(); await show(p, 'points');
      const say = () => p.textContent('[data-jarsay]'), stars = () => p.locator('.star').count(), set = async n => { await p.click('.points [data-goal]'); await p.fill('.points [data-goalin]', n); await p.press('.points [data-goalin]', 'Enter'); };
      assert.match(await say(), /^12 more/, 'saved before there was a target: still twenty'); assert.equal(await stars(), 8);
      await set('50'); assert.match(await say(), /^42 more/); assert.equal(await stars(), 3); assert.equal((await pc.ls('points')).goal, 50); assert.match(await p.textContent('.points [data-goal]'), /50/); await p.waitForTimeout(600); await pc.shot(`points-target-${width}x${height}`);
      await pc.open(); await show(p, 'points'); assert.match(await say(), /^42 more/, 'kept after a reload');
      for(const bad of ['', '0', 'abc']){ await set(bad); assert.equal((await pc.ls('points')).goal, 50, 'nothing typed changes nothing'); }
      await p.click('.points [data-goal]'); await p.fill('.points [data-goalin]', '7'); await p.press('.points [data-goalin]', 'Escape'); assert.equal((await pc.ls('points')).goal, 50, 'Escape leaves it');
      await set('99999'); assert.equal((await pc.ls('points')).goal, 1000); assert.equal(await stars(), 1, 'a little is still a star');
      await set('12'); assert.equal(await stars(), 13); await p.click('.points [data-d="5"]'); assert.match(await say(), /^11 more to fill the next jar/, '13 of 12: one jar full and one started');
      await p.click('.points [data-reset]'); assert.match(await say(), /^12 more to fill the jar/, 'starting again keeps the target');
      await set('5'); await p.click('.points [data-d="5"]'); assert.match(await say(), /jar is full/); assert.equal(await stars(), 20);
      await p.evaluate(() => { const w = document.querySelector('.win[data-app=points]'); w.style.width = '300px'; w.style.height = '240px'; }); await p.waitForTimeout(300); assert.ok(!await p.locator('.points [data-goal]').isVisible());
      await p.click('.win[data-app=points] .win-btn.more'); await p.click('.menu-row:has-text("Set the target")'); await p.waitForTimeout(200); await p.keyboard.type('40'); await p.keyboard.press('Enter'); assert.equal((await pc.ls('points')).goal, 40, 'from the menu of a small window');
      const bad = await computer(null, { view:{ width, height }, typed:{ coach_seen:SEEN, students:KIDS, points:{ mode:'class', class:8, goal:'lots', students:{} } } }); await bad.open(); await show(bad.page, 'points'); assert.match(await bad.page.textContent('[data-jarsay]'), /^12 more/, 'nonsense saved: twenty'); await bad.done();
      await pc.done();
    }
  },
  async 'Queue: tap names in order, work through them, and a name typed by hand'(){
    const twins = ['Ella', 'Ella', 'Sam'], pc = await computer(null, { typed:{ coach_seen:SEEN, students:twins } }), p = pc.page; await pc.open(); await show(p, 'queue');
    const names = () => p.$$eval('.queue-line .nm', l => l.map(e => e.textContent)), kid = i => p.locator('.queue-kid').nth(i);
    await p.click('[data-names]'); await kid(2).click(); await kid(0).click(); assert.deepEqual(await p.$$eval('.queue-kid em', l => l.map(e => e.textContent)), ['2', '', '1']);
    await kid(1).click(); await kid(0).click(); await p.fill('[data-in]', 'Mr <b>B</b>'); await p.press('[data-in]', 'Enter'); await p.click('[data-names]');
    assert.deepEqual(await names(), ['Sam', 'Ella', 'Mr <b>B</b>']);
    await p.evaluate(() => refreshOpen(['queue'])); assert.equal((await names()).length, 3, 'a redraw keeps the line');
    await p.click('.now [data-up]'); assert.deepEqual(await names(), ['Ella', 'Mr <b>B</b>']); await p.click('[data-all]'); assert.equal((await names()).length, 4, 'only those not waiting are added');
    await p.click('[data-clear]'); assert.equal((await names()).length, 0); await p.click('[data-clear]'); assert.equal((await names()).length, 4); assert.ok(!(await pc.keys()).includes('cos_queue'), 'nothing saved');
    await pc.done();
  },
  async 'Groups: even sizes, swap two names, move one, and seating links'(){
    const same = ['Ella', 'Ella', ...KIDS.slice(0, 23)], pc = await computer(null, { typed:{ coach_seen:SEEN, students:same, seating:{ seats:[], pairs:[['Student 1', 'Student 2']], apartPairs:[['Student 3', 'Student 4']], prefs:{} } } }), p = pc.page; await pc.open(); await show(p, 'groups');
    const list = () => p.$$eval('.grp', l => l.map(g => [...g.querySelectorAll('.nm')].map(e => e.textContent))), all = async () => (await list()).flat().sort(), who = [...same].sort();
    let g = await list(); assert.deepEqual(g.map(x => x.length).sort(), [3, 3, 3, 4, 4, 4, 4]); assert.deepEqual(await all(), who);
    const home = (g, n) => g.findIndex(x => x.includes(n)); assert.equal(home(g, 'Student 1'), home(g, 'Student 2')); assert.notEqual(home(g, 'Student 3'), home(g, 'Student 4')); assert.equal(await p.locator('.grp-n.kept').count(), 2);
    const a = p.locator('.grp').nth(0).locator('.grp-n').nth(0), b = p.locator('.grp').nth(3).locator('.grp-n').nth(1); await a.click(); await b.click(); const s = await list(); assert.equal(s[0][0], g[3][1]); assert.equal(s[3][1], g[0][0]); assert.deepEqual(await all(), who);
    await a.click(); await p.locator('.grp-h').nth(6).click(); const m = await list(); assert.equal(m[6].length, s[6].length + 1); assert.deepEqual(await all(), who);
    await p.evaluate(() => { STUDENTS = STUDENTS.filter(n => n !== 'Student 5').concat('Newby'); refreshOpen(['groups']); }); const after = await all(); assert.ok(after.includes('Newby') && !after.includes('Student 5')); assert.equal(after.length, 25);
    await p.click('[data-b=num]'); await p.click('[data-less]'); assert.equal((await list()).length, 6);
    await p.evaluate(() => { SETTINGS.seatKidMode = true; refreshOpen(['groups']); }); assert.equal(await p.locator('.grp-n em').count(), 0, 'no marks when flags are hidden');
    await pc.done();
  },
  async 'Seating: an old room opens as it was, and desks and students move by mouse, finger and tap'(){
    const was = rowsOf(10); was[0].student = 'Student 1'; was[1].student = 'Student 2'; const pc = await computer(null, { view:{ width:1536, height:900 }, typed:{ coach_seen:SEEN, students:KIDS.slice(0, 6), seating:{ seats:was, pairs:[], apartPairs:[], prefs:{} } } }), p = pc.page; await pc.open(); await show(p, 'seating');
    assert.deepEqual(await seats(p), was, 'opening changes nothing');
    const at = async id => (await seats(p)).find(s => s.id === id);
    await drag(p, await mid(desk(p, 1)), await mid(desk(p, 2))); assert.deepEqual([(await at(1)).student, (await at(2)).student], ['Student 2', 'Student 1'], 'dropped on a full desk, they swap');
    await drag(p, await mid(p.locator('.seat-chip', { hasText:'Student 3' })), await mid(desk(p, 7))); assert.equal((await at(7)).student, 'Student 3');
    await drag(p, await mid(desk(p, 7)), await mid(p.locator('.seat-chip').first())); assert.equal((await at(7)).student, '', 'dropped on the list, they are taken out');
    await p.waitForTimeout(900);   // undo treats quick changes as one
    let b = await desk(p, 8).boundingBox(); await drag(p, await mid(desk(p, 8)), (await mid(desk(p, 8))).map((v, i) => v + [-40, 15][i])); let c = await desk(p, 8).boundingBox(); assert.ok(Math.abs(c.x - b.x + 40) < 2 && Math.abs(c.y - b.y - 15) < 2, 'the desk stays under the mouse');
    await p.waitForTimeout(700); await p.click('#undo-btn'); await until('undo', async () => (await at(8)).y === was[7].y); assert.equal((await at(8)).x, was[7].x);
    await p.waitForTimeout(700); await drag(p, await mid(desk(p, 8)), (await mid(desk(p, 8))).map((v, i) => v + [0, 110][i])); assert.ok((await at(8)).y > was[7].y + 45, 'a desk can go past the last row');
    { const d = await desk(p, 8).boundingBox(), f = await p.locator('.seat-floor').boundingBox(); assert.ok(d.y + d.height <= f.y + f.height + 1, 'and the room grows to hold it'); }
    await p.waitForTimeout(700); await p.click('#undo-btn'); await until('undo again', async () => (await at(8)).y === was[7].y);
    await p.locator('.seat-chip', { hasText:'Student 4' }).click(); await desk(p, 9).click(); assert.equal((await at(9)).student, 'Student 4', 'tap a name, tap a desk');
    await desk(p, 9).click(); await p.click('[data-do=apartPairs]'); await desk(p, 1).click(); assert.deepEqual(await p.evaluate(() => SEATING.apartPairs), [['Student 4', 'Student 2']]);
    await desk(p, 9).click(); await desk(p, 2).click(); assert.equal(await p.locator('.seat.clash').count(), 2); assert.match(await p.textContent('[data-warn]'), /too close/);
    await p.evaluate(() => document.querySelector('[data-kid]').click()); assert.equal(await p.locator('.seat.clash, .seat-flag, [data-warn], .seat-links line').count(), 0, 'nothing shows with flags hidden'); await p.evaluate(() => document.querySelector('[data-kid]').click());
    // several desks at once
    await p.click('[data-move]'); await desk(p, 6).click(); await desk(p, 7).click(); const g6 = await at(6), g7 = await at(7), m = await mid(desk(p, 7)); await drag(p, m, [m[0] + 30, m[1] + 40]); const h6 = await at(6), h7 = await at(7); assert.ok(h6.x > g6.x + 10 && Math.abs((h6.x - g6.x) - (h7.x - g7.x)) < .01 && Math.abs((h6.y - g6.y) - (h7.y - g7.y)) < .01);
    await p.click('[data-do=off]'); await p.click('[data-do=done]');
    // a finger: swap, a cancelled drag, then a desk
    const touch = await fingers(p), x = (await at(1)).student, y = (await at(2)).student; await touch(await mid(desk(p, 1)), await mid(desk(p, 2))); assert.deepEqual([(await at(1)).student, (await at(2)).student], [y, x], 'swapped by touch');
    const before = await seats(p); await touch(await mid(desk(p, 1)), await mid(desk(p, 3)), 'touchCancel'); assert.deepEqual(await seats(p), before); assert.equal(await p.locator('.seat-ghost').count(), 0, 'no name left hanging');
    b = await desk(p, 10).boundingBox(); await touch(await mid(desk(p, 10)), (await mid(desk(p, 10))).map((v, i) => v + [-30, -20][i])); c = await desk(p, 10).boundingBox(); assert.ok(Math.abs(c.x - b.x + 30) < 2 && Math.abs(c.y - b.y + 20) < 2, 'a desk stays under the finger');
    // clearing is one tap and one tap back
    const full = await seats(p); await p.evaluate(() => document.querySelector('[data-clear]').click()); assert.equal((await seats(p)).length, 0); await p.click('[data-do=back]'); assert.deepEqual(await seats(p), full);
    assert.deepEqual(Object.keys((await pc.ls('seating')).seats[0]).sort(), ['id', 'student', 'x', 'y']); await pc.done();
  },
  async 'Seating: each ready-made room seats everyone with no desks on top of each other'(){
    const pc = await computer(null, { view:{ width:1536, height:900 }, typed:{ coach_seen:SEEN, students:KIDS, seating:{ seats:[], pairs:[], apartPairs:[], prefs:{} } } }), p = pc.page; await pc.open(); await show(p, 'seating');
    for(const k of ['rows', 'pairs', 'tables', 'shoe']){
      await p.evaluate(() => { if(SEATING.seats.length) document.querySelector('[data-rooms]').click(); }); await p.click(`[data-room=${k}]`); await p.click('[data-fill]'); const s = await seats(p);
      assert.equal(new Set(s.map(x => x.student)).size, 28, k); assert.equal(new Set(s.map(x => x.id)).size, 28); assert.ok(!s.some((a, i) => s.some((b, j) => j > i && Math.abs(a.x - b.x) < 108 && Math.abs(a.y - b.y) < 60)), k + ' overlaps');
      assert.ok(await p.evaluate(() => { const e = document.querySelector('.seat-scroll'); return e.scrollWidth <= e.clientWidth + 1; }), k + ' fits across the window'); await p.waitForTimeout(1100); await pc.shot('set1-room-' + k);
    }
    for(let n = 1; n < 36; n++) assert.ok(await p.evaluate(n => Object.values(ROOMS).every(r => [4, 5, 6, 7].every(c => { const s = r.at(n, c); return s.length === n && !s.some((a, i) => s.some((b, j) => j > i && Math.abs(a[0] - b[0]) < 108 && Math.abs(a[1] - b[1]) < 60)); })), n), n + ' desks');
    await p.click('[data-who]'); await p.locator('.seat-whorow').nth(0).locator('[data-k=pairs]').click(); await p.locator('.seat-whorow').nth(4).click(); assert.equal((await pc.ls('seating')).pairs.length, 1); await pc.shot('set1-who');
    await p.click('.seat-tag'); assert.equal((await pc.ls('seating')).pairs.length, 0); await p.click('[data-sm=prefs]'); await p.locator('.seat-whorow select').nth(0).selectOption('Student 9'); assert.deepEqual((await pc.ls('seating')).prefs, { 'student 1':['Student 9', '', ''] });
    await p.click('.modal-foot [data-close]'); await p.click('[data-fill]'); assert.match(await p.textContent('#undo-toast.show'), /^Seated 28 students\. 1 of 1/); await pc.done();
  },
  async 'Seating and Points signed in: a second computer sees them, and only numbers are kept'(){
    const a = await acctTeacher(pair, `set1.${Date.now()}@example.com`, 'Mia'); await mkClass(a, '3/4 Wombat');
    const one = await computer(a, { view:{ width:1536, height:900 } }); await one.open(); await one.signIn(); await until('the class', async () => (await one.students()).length > 3); const p = one.page, n = (await one.students()).length;
    await show(p, 'seating'); await p.click('[data-room=rows]'); await p.click('[data-fill]'); await show(p, 'points'); if(!await p.locator('.points [data-p]').count()) await p.click('.points [data-m=students]'); await p.locator('.points [data-p]').first().click(); const who = await p.locator('.points .nm').first().textContent(); await one.saved();
    const two = await computer(a); await two.open(); await two.signIn(); await until('the room', () => two.page.evaluate(() => SEATING.seats.length > 0)); assert.deepEqual(await seats(two.page), await seats(p)); assert.equal((await seats(p)).filter(s => s.student).length, n); await until('the point', async () => (await two.points())[who] === 1);
    await one.done(); await two.done();   // done() fails if a student's name was ever written to this browser's class data
  },
});
