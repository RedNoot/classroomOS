/* Using a day again (the timetable's Day tab), saved days, patterns saved before whole days were kept, and naming the week. */
const L = (label, start, x = {}) => ({ emoji:'📖', label, start, detail:'', links:[], ...x });
const CARDS = [{ id:'c1', emoji:'🎵', name:'Music', color:'#15a2b8', links:[{ label:'Songs', url:'https://example.com' }] }, { id:'c2', emoji:'🏃', name:'PE', color:'#f0743a', links:[] }];
const MON = () => [L('Reading', '09:00'), L('Maths', '10:00', { detail:'Fractions' }), L('Library', '11:00')], TUE = () => [L('Writing', '09:10', { detail:'Capital letters' }), L('Maths', '10:10', { detail:'Halves' }), L('Art', '11:10'), L('Pack up', '15:00')];
const SET = (x = {}) => ({ schedule:{ side:'left', days:{ 0:[], 1:MON(), 2:TUE(), 3:TUE(), 4:TUE(), 5:TUE(), 6:[] } }, subjects:CARDS, terms:[{ n:1, start:'2026-01-28', end:'2026-04-02' }, { n:2, start:'2026-04-20', end:'2026-06-26' }],
  coach_seen:{ schedule:true }, students:['Student 1'], ...x });
export default ({ computer, assert }) => {
  async function at(typed, o = {}){ const pc = await computer(null, { typed:SET(typed), ...o }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await p.clock.install({ time:new Date('2026-05-11T09:30:00') }); await pc.open(); await p.evaluate(() => openScheduleEditor()); await p.waitForSelector('.tt-plan'); return [pc, p]; }
  const days = p => p.evaluate(() => JSON.parse(JSON.stringify([SCHEDULE.days, WEEKPLAN, SCHED_TPL]))), say = l => l.map(s => s.start + s.label);
  const words = async (p, q) => (await p.locator(q).innerText()).replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
  return {
    async 'Timetable: the week is named and dated, and a day goes on others with or without its times'(){
      const [pc, p] = await at();
      assert.equal(await words(p, '.tt-plan [data-for]'), 'This week only Term 2, week 4, May 11 – 15 Every week Your usual timetable');
      await p.selectOption('[data-week]', '1,10'); assert.match(await words(p, '.tt-plan [data-f=week]'), /^One week only Term 1, week 10, Mar 30 – Apr 3$/); await p.selectOption('[data-week]', '2,4');
      await p.click('.tt-plan [data-send]'); assert.ok(await p.isDisabled('.tt-send [data-go]')); assert.ok(await p.isDisabled('.tt-send [data-to="1"]'));
      await p.click('.tt-send [data-to="2"]'); assert.ok(await p.isDisabled('.tt-send [data-go]'), 'it asks what to bring every time'); await p.click('.tt-send [data-h=subj]'); await pc.shot('reuse-send'); await p.click('.tt-send [data-go]');
      await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-to="2"]'); await p.click('.tt-send [data-to="3"]'); await p.click('.tt-send [data-h=all]'); await p.click('.tt-send [data-f=all]');
      assert.match(await p.innerText('.tt-send .tt-warn'), /Tuesday in Term 2, week 4 \(May 11 – 15\) is already planned separately/); await p.click('.tt-send [data-go]'); await p.click('.tt-plan [data-save]');
      const [base, plan] = await days(p);
      assert.deepEqual(say(plan.t2w4[2]), ['09:10Reading', '10:10Maths', '11:10Library', '15:00Pack up'], 'times stay'); assert.deepEqual(plan.t2w4[2].map(s => s.detail), ['', 'Halves', '', '']);
      for(const d of [2, 3]){ assert.deepEqual(say(base[d]), say(MON())); assert.equal(base[d][1].detail, 'Fractions'); } assert.deepEqual(say(base[4]), say(TUE())); await pc.done();
    },
    async 'Timetable: "For" says where a day goes, never which version of it is copied'(){
      const [pc, p] = await at({ weekplan:{ t2w4:{ 1:[L('Excursion', '09:00')], 3:[L('Swimming', '09:00')] } } }), all = async () => { await p.click('.tt-send [data-h=all]'); await p.click('.tt-send [data-f=all]'); };
      await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-to="2"]'); await all(); await p.click('.tt-send [data-go]');
      await p.click('.tt-plan [data-send]'); await all(); await p.click('.tt-send [data-later]'); await p.fill('.tt-send [data-name]', 'Trip'); await p.click('.tt-send [data-go]');
      await p.click('.tt-days [data-d="4"]'); await p.click('.tt-plan [data-fill]'); await p.click('.tt-src [data-src="3"]'); await all(); await p.click('.tt-send [data-go]');
      await p.click('.tt-days [data-d="1"]'); await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-wd]'); assert.equal(await p.locator('.tt-pick .on').count(), 4); await p.click('.tt-send [data-h=all]'); await p.click('.tt-send [data-f=week]'); await p.click('.tt-send [data-go]'); await p.click('.tt-plan [data-save]');
      const [base, plan, tpl] = await days(p); assert.deepEqual([base[1], base[2], base[3], base[4]].map(say), [say(MON()), ['09:00Excursion'], say(TUE()), ['09:00Swimming']]); assert.deepEqual(say(tpl[0].list), ['09:00Excursion']); assert.deepEqual(say(plan.t2w4[5]), say(MON()), 'and from the usual Monday to one week'); await pc.done();
    },
    async 'Timetable: in the holidays the week is the next one, and old term dates are never offered'(){
      const [pc, p] = await at(), look = async day => { await p.click('.tt-plan [data-close]'); await p.clock.setSystemTime(new Date(day + 'T09:30:00')); await p.evaluate(() => openScheduleEditor()); return words(p, '.tt-plan [data-f=week]'); };
      assert.equal(await look('2026-04-10'), 'One week only Term 2, week 1, Apr 20 – 24'); await p.click('.tt-plan [data-f=week]'); assert.equal(await p.inputValue('[data-week]'), '2,1');
      assert.equal(await look('2026-07-20'), 'One week only Needs new term dates'); await p.click('.tt-plan [data-f=week]'); await p.click('.tt-terms [data-close]'); await pc.done();
    },
    async 'Timetable: a day saved for later fills another one, survives a restart, and Undo and Cancel cover it'(){
      const [pc, p] = await at(); await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-later]'); await p.fill('.tt-send [data-name]', 'Sports day'); await p.click('.tt-send [data-go]');
      assert.equal((await days(p))[2].length, 0, 'only kept on Save'); await p.click('.tt-plan [data-undo]'); await p.click('[data-v=setup]'); assert.equal(await p.locator('.tt-tplrow').count(), 0);
      await p.click('[data-v=day]'); await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-later]'); await p.fill('.tt-send [data-name]', 'Sports day'); await p.click('.tt-send [data-go]'); await p.click('.tt-plan [data-save]');
      await p.reload(); await p.waitForFunction(() => globalThis.__bootDone === true); await p.evaluate(() => openScheduleEditor()); await p.click('.tt-days [data-d="6"]'); assert.ok(await p.isDisabled('.tt-plan [data-send]'));
      await p.click('.tt-plan [data-fill]'); await pc.shot('reuse-fill'); await p.click('.tt-src button:has-text("Sports day")'); await p.click('.tt-send [data-h=all]'); await p.click('.tt-send [data-f=all]'); await p.click('.tt-send [data-go]');
      assert.equal(await p.locator('.tt-row').count(), 3); assert.match(await p.getAttribute('.tt-plan [data-f=all]', 'class'), /on/, 'the editor shows what was changed');
      await p.click('[data-v=setup]'); await pc.shot('reuse-year'); await p.fill('.tt-tplrow .field', 'Athletics'); await p.press('.tt-tplrow .field', 'Tab'); await p.click('.tt-plan [data-save]');
      const [base, , tpl] = await days(p); assert.deepEqual(say(base[6]), say(MON())); assert.deepEqual([tpl[0].name, tpl[0].slots, say(tpl[0].list)], ['Athletics', [null, null, null], say(MON())]); assert.deepEqual(await pc.ls('sched_tpl'), tpl); await pc.done();
    },
    async 'Timetable: a pattern from before still works, and never blanks a name'(){
      const old = [{ id:'t1', name:'Specialists', slots:['c1', null, 'gone', 'c2', 'c1'] }], [pc, p] = await at({ sched_tpl:old }); await p.click('.tt-plan [data-f=all]'); await p.click('.tt-days [data-d="2"]');
      const use = async () => { await p.click('.tt-plan [data-fill]'); await p.click('.tt-src button:has-text("Specialists")'); };
      await use(); assert.ok(await p.isDisabled('.tt-send [data-h=all]')); assert.match(await p.innerText('.tt-send .tt-warn'), /Tuesday has fewer sessions/); await p.click('.tt-send [data-go]');
      await p.click('.tt-days [data-d="6"]'); await use(); assert.ok(await p.isDisabled('.tt-send [data-go]'), 'nothing to put subjects on'); await p.click('.tt-send [data-close]'); await p.click('.tt-plan [data-save]');
      const [base, , tpl] = await days(p); assert.deepEqual(say(base[2]), ['09:10Music', '10:10Maths', '11:10Art', '15:00PE']); assert.equal(base[2][1].detail, 'Halves'); assert.equal(base[2][0].links[0].label, 'Songs'); assert.deepEqual(tpl, old, 'left as it was saved'); await pc.done();
    },
    async 'Timetable: with no term dates the week button says so, and everything fits a phone'(){
      const [pc, p] = await at({ terms:[], sched_tpl:[{ id:'t1', name:'A very long name for a saved day at school', slots:['c1', null] }] }, { view:{ width:390, height:844 } });
      assert.match(await words(p, '.tt-plan [data-f=week]'), /Needs your term dates/); await p.click('.tt-plan [data-f=week]'); await p.click('.tt-terms [data-close]');
      const fits = async what => assert.deepEqual(await p.evaluate(() => { const m = [...document.querySelectorAll('.modal.tt')].at(-1), b = m.getBoundingClientRect(); return [...m.querySelectorAll('button,input,select,i,p,small')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < b.left - 1 || r.right > b.right + 1); }).map(e => e.outerHTML.slice(0, 90)).concat([...m.querySelectorAll('button')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => 'cut off: ' + e.innerText)); }), [], what);
      for(const dys of [false, true]){ await p.evaluate(async d => { SETTINGS.dysFont = d; applyTheme(); await document.fonts.ready; }, dys);
        await fits('day'); if(!dys) await pc.shot('reuse-ph-day'); await p.click('.tt-plan [data-send]'); await p.click('.tt-send [data-to="2"]'); await p.click('.tt-send [data-h=all]'); await fits('send'); if(!dys) await pc.shot('reuse-ph-send'); await p.click('.tt-send [data-close]');
        await p.click('.tt-plan [data-fill]'); await fits('fill'); await p.click('.tt-src button'); await fits('fill, chosen'); if(!dys) await pc.shot('reuse-ph-fill'); await p.click('.tt-send [data-close]'); await p.click('[data-v=setup]'); await fits('once a year'); if(!dys) await pc.shot('reuse-ph-year'); await p.click('[data-v=day]'); }
      await pc.done();
    },
  };
};
