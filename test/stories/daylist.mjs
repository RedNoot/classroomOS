/* The day list down the side, and what opens from it. The clock is a Tuesday at 11:44, on a board and on an iPad both ways up. */
const L = (label, start, links = []) => ({ emoji:'📖', label, start, detail:'', links });
const DAY = () => [L('Reading', '09:00'), L('Writing', '10:00'), L('Maths', '11:20', [{ label:'Times tables', url:'https://example.com' }]), L('Sport', '12:20', [{ label:'Rules of the game', url:'https://example.com' }]), L('Pack up', '15:15')];
const SIZES = [[1536, 695], [1180, 820], [820, 1180]];   // the last one is too narrow for the list to stay out: it opens from the clock
export default ({ computer, assert }) => {
  async function at([width, height], side, settings = {}){
    const pc = await computer(null, { view:{ width, height }, typed:{ schedule:{ side, days:Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, DAY()])) }, settings:{ theme:'daylight', enabled:{}, order:[], ...settings }, students:['Student 1', 'Student 2'] } }), p = pc.page;
    await p.emulateMedia({ reducedMotion:'reduce' }); await p.clock.install({ time:new Date('2026-05-12T11:44:00') }); await pc.open(); return [pc, p, `${width}x${height} ${side}`];
  }
  const box = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); return r.width ? { l:r.left, t:r.top, r:r.right, b:r.bottom, w:innerWidth, shelf:document.querySelector('#shelf').offsetTop } : null; }, sel);
  /* The pop-out is on the screen, clear of the list, and on the list's inner side. */
  async function beside(p, pop, what){
    const a = await box(p, pop), r = await box(p, '#sched-rail'); assert.ok(a && r, what + ': both showing');
    assert.ok(a.l >= 0 && a.r <= a.w && a.t >= 0 && a.b <= a.shelf, `${what}: on the screen ${JSON.stringify(a)}`);
    assert.ok(r.l + r.r < r.w ? a.l >= r.r : a.r <= r.l, `${what}: beside the list ${JSON.stringify([a, r])}`);
  }
  return {
    async 'Day list: the subject cards open beside it, and a card can be dragged onto a session'(){
      for(const size of SIZES) for(const side of ['left', 'right']){
        const [pc, p, what] = await at(size, side); if(size[0] < 1000) await p.click('#clock-btn');
        await p.click('.sched-cards'); await beside(p, '#sched-cardtray', what); await pc.shot('daylist-cards-' + what.replace(' ', '-'));
        const card = p.locator('#sched-cardtray .subj-chip:not(.subj-clear)').first(), name = await card.locator('.subj-name').textContent();
        await card.dragTo(p.locator('.sched-list .sched-item').nth(3)); await p.waitForFunction(n => document.querySelectorAll('.sched-list .sched-item')[3].textContent.includes(n), name);
        await beside(p, '#sched-cardtray', what + ' after a drop');
        await p.evaluate(() => { SCHEDULE.side = SCHEDULE.side === 'left' ? 'right' : 'left'; renderSchedule(); }); await beside(p, '#sched-cardtray', what + ' after changing sides');
        if(size[0] >= 1000) await p.click('.sched-toggle'); else await p.click('.ct-x'); assert.equal(await box(p, '#sched-cardtray'), null, 'gone when the list is tucked away, or closed'); await pc.done();
      }
    },
    async 'Day list: opened from the clock it is on the side chosen in Settings, and its links open towards the middle'(){
      for(const size of SIZES) for(const side of ['left', 'right']){
        const [pc, p, what] = await at(size, side, { schedLevel:'hidden' }); await p.click('#clock-btn');
        const r = await box(p, '#sched-rail'); assert.equal(r.l + r.r < r.w ? 'left' : 'right', side, what); assert.ok(r.l >= 0 && r.r <= r.w && r.t >= 0 && r.b <= r.shelf, what + ': the list is on the screen');
        for(const i of [2, 3]){ await p.locator('.sched-list .sched-item').nth(i).click(); await beside(p, '#sched-flyout', what + ' links ' + i); }
        await pc.shot('daylist-clock-' + what.replace(' ', '-'));
        await p.mouse.click(size[0] / 2, 60); assert.equal(await box(p, '#sched-rail'), null, 'a tap elsewhere puts it away'); assert.equal(await box(p, '#sched-flyout'), null, 'and its links');
        // the setting moves it, and the list that stays out has its links on the right side too
        await p.evaluate(() => openSettings('day')); await p.click(`[data-sched-side] [data-v=${side === 'left' ? 'right' : 'left'}]`); await p.click('#clock-btn'); const now = await box(p, '#sched-rail'); assert.notEqual(now.l + now.r < now.w ? 'left' : 'right', side, what + ': moved');
        if(size[0] >= 1000){ await p.click('.sched-toggle.keep'); await p.locator('.sched-list .sched-item').nth(3).click(); await beside(p, '#sched-flyout', what + ' links, list kept out'); }
        await pc.done();
      }
    },
    async 'Day list: the tab comes back after slides, and on a small screen S opens and shuts the list'(){
      const [pc, p] = await at(SIZES[0], 'left', { slideOverlay:{ rail:false, notif:true } }); await p.click('.sched-toggle'); assert.ok(await box(p, '#sched-tab'));
      await p.evaluate(() => { SLIDE_EMBED = 'about:blank'; stageOn = true; renderStage(); renderSchedule(); }); assert.equal(await box(p, '#sched-tab'), null, 'the day list is off in Slides'); assert.ok(!await p.evaluate(() => document.body.classList.contains('tab-left')));
      await p.evaluate(() => { stageOn = false; SLIDE_EMBED = null; renderStage(); }); assert.ok(await box(p, '#sched-tab'), 'slides away: the tab is back'); await pc.done();
      for(const size of [[820, 1180], [390, 844]]) for(const side of ['left', 'right']){
        const [pc, p, what] = await at(size, side); assert.equal(await box(p, '#sched-tab'), null, what + ': the clock is the way in');
        await p.keyboard.press('s'); const r = await box(p, '#sched-rail'); assert.ok(r.l >= 0 && r.r <= r.w && r.t >= 0 && r.b <= r.shelf, what + ': on the screen ' + JSON.stringify(r)); assert.equal(r.l + r.r < r.w ? 'left' : 'right', side, what);
        await p.locator('.sched-list .sched-item').nth(3).click(); const f = await box(p, '#sched-flyout'); assert.ok(f.l >= 0 && f.r <= f.w && f.t >= 0 && f.b <= f.shelf, what + ': its links too ' + JSON.stringify(f));
        await p.keyboard.press('s'); assert.equal(await box(p, '#sched-rail'), null, what + ': shut again'); await pc.done();
      }
    },
    async 'Day list: once tucked away, a tab on its side brings it back, and so do S and the Day list button'(){
      for(const size of SIZES.slice(0, 2)) for(const side of ['left', 'right']){
        const [pc, p, what] = await at(size, side), out = () => p.locator('#sched-rail:visible:not(.peek)').count();
        await p.evaluate(() => { SETTINGS.order = ['schedule']; renderDock(); }); const marked = () => p.evaluate(() => document.querySelector('#dock [data-appid=schedule]').classList.contains('active')); assert.equal(await marked(), true, 'the button is marked while the list is out');
        await p.evaluate(() => { openSettings('day'); toggleWinMax(winsOf('settings')[0]); }); await p.waitForTimeout(100);
        const wide = (await box(p, '.win-settings')).r - (await box(p, '.win-settings')).l;
        await p.click('.sched-toggle'); assert.equal(await out(), 0); assert.equal(await marked(), false, 'and not once it is tucked away'); assert.equal(await p.getAttribute('[data-sched-on]', 'aria-checked'), 'false', 'Settings agrees');
        const t = await box(p, '#sched-tab'), w = await box(p, '.win-settings'); assert.ok(t && t.r - t.l >= 44 && t.b - t.t >= 44 && t.l >= 0 && t.r <= t.w && t.b <= t.shelf, what + ': a tab to tap ' + JSON.stringify(t));
        assert.equal(t.l + t.r < t.w ? 'left' : 'right', side); assert.ok(side === 'left' ? w.l >= t.r : w.r <= t.l, what + ': the tab covers nothing of a tool filling the screen'); assert.ok(w.r - w.l > wide, 'which still gains room');
        await pc.shot('daylist-tab-' + what.replace(' ', '-')); await pc.open(); assert.ok(await box(p, '#sched-tab'), 'still there after a reload');
        await p.click('#sched-tab'); assert.equal(await out(), 1, what + ': back'); await p.evaluate(() => { SETTINGS.order = ['schedule']; renderDock(); }); assert.equal(await marked(), true, 'marked again'); assert.equal(await box(p, '#sched-tab'), null);
        await p.click('.sched-toggle'); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('s'); assert.equal(await out(), 1, 'S brings it back in one go');
        await p.keyboard.press('s'); assert.equal(await out(), 0); assert.equal(await box(p, '#sched-tab'), null, 'turned off: no tab'); await p.evaluate(() => openApp('schedule')); assert.equal(await out(), 1, 'and the Day list button');
        await p.click('.sched-toggle'); await p.evaluate(() => { openSettings('day'); }); await p.click('[data-sched-on]'); assert.equal(await out(), 1, 'and the switch in Settings');
        // off altogether, then looked at from the clock: "keep it showing" does
        await p.evaluate(() => toggleSchedule()); await p.click('#clock-btn'); await p.click('.sched-toggle.keep'); assert.equal(await out(), 1, 'and Keep the list showing'); await pc.done();
      }
    },
  };
};
