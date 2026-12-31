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
  };
};
