/* The shape of the day: the timetable editor, reminders, the morning cards and the countdown. The clock is set to a
   Tuesday at 11:44 in term 2, week 4, so nothing here depends on when it runs. */
const L = (label, start, detail = '') => ({ emoji:'📖', label, start, detail, links:[] });
const DAY = () => [L('Reading', '09:00'), L('Writing', '10:00'), L('Maths', '11:20'), L('Sport', '12:20'), L('Pack up', '15:15')];
const SET = () => ({ schedule:{ side:'left', days:{ 0:[], 1:DAY(), 2:DAY(), 3:DAY(), 4:DAY(), 5:DAY(), 6:[] } }, terms:[{ n:1, start:'2026-01-28', end:'2026-04-02' }, { n:2, start:'2026-04-20', end:'2026-06-26' }],
  coach_seen:{ reminders:true, activity:true, countdown:true, schedule:true }, students:['Student 1', 'Student 2'] });
const rem = (id, label, time, days = [], x = {}) => ({ id, label, time, sound:'ding', dismiss:false, days, _fired:'', ...x });
export default ({ computer, assert }) => {
  async function at(time, typed = {}, o = {}){ const pc = await computer(null, { typed:{ ...SET(), ...typed }, ...o }); await pc.page.emulateMedia({ reducedMotion:'reduce' }); await pc.page.clock.install({ time:new Date(time) }); await pc.open(); return [pc, pc.page]; }
  const undo = async p => { await p.clock.runFor(700); await p.keyboard.press('Control+z'); };   // typing in a hurry is one step, so it waits half a second
  const TUE = '2026-05-12T11:44:00';
  const days = p => p.evaluate(() => JSON.parse(JSON.stringify([SCHEDULE.days, WEEKPLAN])));
  return {
    async 'Timetable: two changes to one day this week leave the usual timetable alone'(){
      const [pc, p] = await at(TUE); await p.evaluate(() => openScheduleEditor()); await p.waitForSelector('.tt-plan .tt-row.now');
      assert.equal(await p.inputValue('.tt-row.now [data-label]'), 'Maths');
      await p.click('.tt-row[data-i="2"] [data-by="5"]'); await p.fill('.tt-row[data-i="3"] [data-label]', 'Sports day'); await pc.shot('set2-editor'); await p.click('.tt-plan [data-save]');
      const [base, plan] = await days(p);
      assert.deepEqual(base[2].map(s => s.label + s.start), DAY().map(s => s.label + s.start)); assert.deepEqual(Object.keys(plan), ['t2w4']); assert.deepEqual(Object.keys(plan.t2w4), ['2']);
      assert.deepEqual(plan.t2w4[2].map(s => s.label + s.start), ['Reading09:00', 'Writing10:00', 'Maths11:25', 'Sports day12:20', 'Pack up15:15']);
      assert.deepEqual((await pc.ls('weekplan')), plan); await pc.done();
    },
    async 'Timetable: a cleared time keeps its session, later ones can move too, and undo puts it all back'(){
      const [pc, p] = await at(TUE); await p.evaluate(() => openScheduleEditor()); await p.click('.tt-plan [data-f=all]');
      await p.focus('.tt-row[data-i="1"] [data-start]'); await p.evaluate(() => { const t = document.querySelector('.tt-row[data-i="1"] [data-start]'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles:true })); t.blur(); });
      assert.equal(await p.inputValue('.tt-row[data-i="1"] [data-start]'), '10:00');
      await p.click('.tt-plan [data-push]'); await p.click('.tt-row[data-i="1"] [data-by="5"]'); await p.click('.tt-row[data-i="1"] [data-by="5"]');
      assert.deepEqual(await p.$$eval('.tt-plan .tt-row [data-start]', l => l.map(x => x.value)), ['09:00', '10:10', '11:30', '12:30', '15:25']);
      await p.click('.tt-plan [data-undo]'); assert.equal(await p.inputValue('.tt-row[data-i="4"] [data-start]'), '15:15');
      await p.click('.tt-row[data-i="4"] [data-by="-5"]'); await p.click('.tt-plan [data-save]'); const [base, plan] = await days(p);
      assert.deepEqual(base[2].map(s => s.start), ['09:00', '10:00', '11:20', '12:20', '15:10']); assert.deepEqual(plan, {}); assert.equal(base[1].length, 5);
      await undo(p); assert.equal((await days(p))[0][2][4].start, '15:15'); await pc.done();
    },
    async 'Timetable: an empty weekend, a session out of order, and the day changing over while it is open'(){
      const [pc, p] = await at('2026-05-12T12:19:30'); await p.evaluate(() => openScheduleEditor()); await p.click('.tt-days [data-d="6"]');
      assert.match(await p.textContent('.tt-rows'), /Nothing on Saturday/); await p.click('.tt-plan [data-add]'); assert.equal(await p.locator('.tt-row').count(), 1);
      await p.click('.tt-plan [data-undo]'); await p.click('.tt-days [data-d="2"]'); assert.equal(await p.inputValue('.tt-row.now [data-label]'), 'Maths');
      await p.fill('.tt-row[data-i="4"] [data-start]', '08:30'); await p.focus('.tt-row[data-i="0"] [data-label]');
      await p.waitForFunction(() => document.querySelector('.tt-row [data-label]').value === 'Pack up'); await p.click('.tt-plan [data-undo]');
      const on = () => p.evaluate(() => [document.querySelector('.tt-row.now [data-label]').value, document.querySelector('.sched-list .now').textContent.includes('Sport')]);
      assert.deepEqual(await on(), ['Maths', false]); await p.clock.runFor(60000); assert.deepEqual(await on(), ['Sport', true], 'both moved on by themselves'); await pc.done();
    },
    async 'Reminders: written, warned about, changed, and what is typed survives another one ringing'(){
      const [pc, p] = await at(TUE, { reminders:[rem(1, 'Library books', '11:45', [2]), rem(2, 'Sport shoes', '11:45', [1, 2, 3, 4, 5]), rem(3, 'Assembly', '14:20', [5], { dismiss:true }), rem(4, 'Bus list', '11:45')] });
      await p.evaluate(() => openApp('reminders')); await p.waitForSelector('.rem .next'); assert.match(await p.textContent('.rem .next'), /in 1 min/);
      await p.click('[data-new]'); await p.fill('.rem-form [data-label]', 'Return the ball'); await p.fill('.rem-form [data-time]', '08:00'); assert.match(await p.textContent('[data-say]'), /already gone/); assert.ok(await p.isDisabled('.rem-form .primary'));
      await p.click('[data-p="1,2,3,4,5"]'); assert.ok(!await p.isDisabled('.rem-form .primary'));
      await p.evaluate(() => { const x = document.createElement('input'); x.id = 'elsewhere'; document.body.append(x); x.focus(); });
      for(let i = 0; i < 75 && !await p.locator('.toast').count(); i++) await p.clock.runFor(1000); assert.equal(await p.locator('.toast').count(), 3, 'three rang together'); assert.equal(await p.evaluate(() => document.activeElement.id), 'elsewhere', 'typing somewhere else is left alone'); await p.evaluate(() => document.getElementById('elsewhere').remove()); await pc.shot('set2-three-ring');
      assert.equal(await p.inputValue('.rem-form [data-label]'), 'Return the ball'); assert.equal(await p.inputValue('.rem-form [data-time]'), '08:00');
      await p.evaluate(() => document.querySelector('.rem-form .primary').click()); const all = await pc.ls('reminders'), mine = all.find(r => r.label === 'Return the ball');
      assert.deepEqual({ ...mine, id:0 }, { id:0, label:'Return the ball', time:'08:00', sound:'ding', dismiss:false, days:[1, 2, 3, 4, 5], _fired:'' }); assert.equal(all.find(r => r.id === 3).dismiss, true);
      const n = all.length; await p.evaluate(() => document.querySelector('.rem .next .x').click()); assert.equal((await pc.ls('reminders')).length, n - 1); await undo(p); assert.equal((await pc.ls('reminders')).length, n); await pc.done();
    },
    async 'Morning: no card twice until the deck is through, answers on the back, and the list saved as it was typed'(){
      const deck = ['🧩 Riddle: What has keys? :: A piano', '➗ Maths: Half of 50 :: 25', '🎨 Draw a robot', 'Plain line'], [pc, p] = await at(TUE, { activities:deck });
      await p.evaluate(() => openApp('activity')); const seen = new Set(), txt = () => p.textContent('.act-text');
      for(let i = 0; i < 4; i++){ seen.add(await txt()); if(i < 3) await p.click('.act [data-new]'); } assert.deepEqual([...seen].sort(), ['Draw a robot', 'Half of 50', 'Plain line', 'What has keys?']);
      await p.evaluate(() => { const w = document.querySelector('.win'); w.act.line = ACTIVITIES[0]; w.act.flip = false; refreshOpen(['activity']); }); assert.doesNotMatch(await p.textContent('.act-card'), /piano/);
      await p.click('.act [data-reveal]'); assert.equal(await txt(), 'A piano'); await p.evaluate(() => refreshOpen(['activity'])); assert.equal(await txt(), 'A piano'); await p.click('.act-card'); assert.equal(await txt(), 'What has keys?');
      await p.evaluate(() => document.querySelector('.act [data-edit]').click()); await p.fill('.act [data-entries]', deck.slice(1).join('\n') + '\n\n  New one  '); await p.click('.act [data-save]'); assert.deepEqual(await pc.ls('activities'), [...deck.slice(1), 'New one']);
      await undo(p); assert.deepEqual(await pc.ls('activities'), deck);
      const now = await p.evaluate(() => document.querySelector('.win').act.day); await p.clock.fastForward(864e5); await p.clock.runFor(31000); assert.notEqual(await p.evaluate(() => document.querySelector('.win').act.day), now, 'left on overnight, it deals the new day’s card'); await pc.done();
    },
    async 'Countdown: a link for each day, one less after midnight, and the day itself'(){
      const [pc, p] = await at('2026-05-12T23:59:30', { countdown:{ label:'Zoo', date:'2026-05-14' } }); await p.evaluate(() => openApp('countdown')); await p.waitForSelector('.cd-page');
      const num = () => p.textContent('.cd-num'), links = () => p.locator('.cd-chain i').count(); assert.deepEqual([await num(), await links()], ['2', 2]);
      await p.clock.runFor(60000); assert.deepEqual([await num(), await links()], ['1', 1]); await p.clock.fastForward(864e5); await p.clock.runFor(21000); assert.equal(await num(), 'Today');
      await p.click('.cd [data-edit]'); await p.fill('.cd [data-label]', 'Camp'); await p.fill('.cd [data-date]', '2026-05-24'); await p.click('.cd-form .primary'); assert.equal(await num(), '10'); assert.deepEqual(await pc.ls('countdown'), { label:'Camp', date:'2026-05-24' }); await pc.done();
    },
    async 'The day tools fit in every look, big or small'(){
      const all = [], long = 'Whole school athletics carnival practice on the bottom oval', [pc, p] = await at(TUE, { countdown:{ label:long, date:'2026-06-20' }, reminders:[rem(1, long, '12:10', [2]), rem(2, 'Bus', '15:05')] });
      for(const [w, h] of [[1536, 695], [1920, 1080], [1180, 820], [820, 1180], [390, 844]]){
        await p.setViewportSize({ width:w, height:h });
        for(const look of [{ theme:'daylight' }, { theme:'dusk', dysFont:true, nameSize:1.3 }]) for(const id of ['countdown', 'activity', 'reminders', 'form']) for(const size of w > 700 ? ['', 'small', 'max'] : ['']){
          const bad = await p.evaluate(async ({ look, id, size }) => {
            Object.assign(SETTINGS, { theme:'daylight', dysFont:false, nameSize:1 }, look); applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready;
            document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id === 'form' ? 'reminders' : id); const win = document.querySelector('.win'); if(size) Object.assign(win.style, size === 'small' ? { width:'300px', height:'260px' } : { left:'0', top:'0', width:innerWidth + 'px', height:innerHeight - 90 + 'px' });
            if(id === 'form') win.querySelector('[data-new]').click(); await new Promise(r => setTimeout(r, 120)); const box = win.querySelector('.win-body').getBoundingClientRect(), out = [];
            for(const e of win.querySelectorAll('.win-body :is(button,b,input,select,.nm)')){ const r = e.getBoundingClientRect(); if(!r.width || !e.offsetParent) continue; const scrolls = e.closest('.big-list,.big-tool,.rem-form,.act-text');
              if(r.left < box.left - 1 || r.right > box.right + 1 || !scrolls && (r.top < box.top - 1 || r.bottom > box.bottom + 1)) out.push((e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 30)); }
            for(const e of win.querySelectorAll('.win-body *')) if(e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push('small words: ' + e.textContent.trim().slice(0, 30));
            return out;
          }, { look, id, size });
          if(bad.length) all.push(`${id} ${w}x${h} ${look.theme} ${size}: ${bad.join(" | ")}`);
        }
        for(const dys of [false, true]) for(const v of ['day', 'week', 'setup']){
          const bad = await p.evaluate(async ({ v, dys }) => { SETTINGS.dysFont = dys; applyTheme(); await document.fonts.ready; openScheduleEditor(); const o = document.querySelector('.tt-plan'); o.querySelector(`[data-v=${v}]`).click(); await new Promise(r => setTimeout(r, 60));
            const m = o.getBoundingClientRect(), out = [...o.querySelectorAll('button,input,select')].filter(e => e.offsetParent && !e.closest('.tt-week')).filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < m.left - 1 || r.right > m.right + 1); }).map(e => e.outerHTML.slice(0, 80)); for(const e of o.querySelectorAll('*')) if(e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push('small words ' + getComputedStyle(e).fontSize + ': ' + e.className + ' ' + e.textContent.trim().slice(0, 30)); o.querySelector('[data-close]').click(); return out.concat(m.right > innerWidth ? 'dialog too wide' : []); }, { v, dys });
          if(bad.length) all.push(`editor ${v} ${w}x${h}${dys ? ' friendly font' : ''}: ${bad.join(" | ")}`);
        }
      }
      // calm mode, and a computer set to less movement: nothing is left moving
      for(const calm of [true, false]) for(const id of ['countdown', 'activity', 'reminders']){
        await p.emulateMedia({ reducedMotion:calm ? 'no-preference' : 'reduce' });
        const left = await p.evaluate(async ({ calm, id }) => { SETTINGS.calm = calm; applyTheme(); document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); await new Promise(r => setTimeout(r, 600)); return document.querySelector('.win .win-body').getAnimations({ subtree:true }).filter(a => a.playState === 'running').map(a => a.animationName); }, { calm, id });
        if(left.length) all.push(`${id} still moves (${calm ? 'calm' : 'reduced motion'}): ${left}`);
      }
      assert.deepEqual(all, []); await pc.done();
    },
  };
};
