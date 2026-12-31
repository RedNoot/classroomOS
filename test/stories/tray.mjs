/* The tray at the bottom slides away when nobody is using it, and never moves a window. */
const students = Array.from({ length:28 }, (_, i) => 'Student ' + (i + 1));
const SEEN = { timer:1, names:1, seating:1, groups:1, noise:1 };
const away = p => p.evaluate(() => document.querySelector('#shelf').classList.contains('away'));
const rects = p => p.evaluate(() => JSON.stringify([...document.querySelectorAll('.win')].map(w => { const r = w.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })));
const start = async (computer, view, more = {}) => { const pc = await computer(null, { view, typed:{ coach_seen:SEEN, students }, ...more }); await pc.open(); await pc.page.evaluate(() => { WEATHER = null; const c = document.querySelector('#wx-chip'); c.textContent = '24°'; openApp('timer'); }); return pc; };

export default ({ computer, until, assert }) => ({
  async 'The tray slides away, and hover, a tap or Tab brings it back without moving a window'(){
    for(const view of [{ width:1536, height:695 }, { width:1180, height:820 }, { width:820, height:1180 }]){
      const pc = await start(computer, view), p = pc.page, at = `${view.width}x${view.height}: `, H = view.height;
      const gone = () => until(at + 'the tray to go', () => away(p)), back = () => until(at + 'the tray to come back', async () => !await away(p));
      await p.evaluate(() => toggleWinMax(document.querySelector('.win'))); await p.mouse.move(400, 200); await gone(); await p.waitForTimeout(300); const was = await rects(p); await pc.shot(`tray-${view.width}-away`);
      assert.ok(await p.evaluate(() => document.querySelector('.win').getBoundingClientRect().bottom <= innerHeight - 48), at + 'the window ends above the strip');
      // what stays can be read and pressed, and the rest is out of the way
      for(const s of ['#clock-btn', '#notif-btn', '#wx-chip', '#tray-tab']) assert.ok(await p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return r.width >= 44 && r.top >= innerHeight - 49 && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, s), at + s + ' is there to press');
      assert.equal(await p.evaluate(() => [...document.querySelectorAll('#dock button,#topbar button,#dock-layout,#undo-btn')].filter(e => e.getBoundingClientRect().top < innerHeight - 1 && +getComputedStyle(e.closest('#dock,#topbar') || e).opacity > 0).length), 0, at + 'the tools are away');
      await p.click('#notif-btn'); assert.equal(await p.locator('#notif-panel').isVisible(), true); await p.mouse.click(400, 200); assert.equal(await away(p), true, at + 'the bell works without opening the tray');
      // a mouse
      await p.mouse.move(view.width / 2, H - 6); await back(); await p.waitForTimeout(300); assert.equal(await rects(p), was); await pc.shot(`tray-${view.width}-open`);
      await p.click('.all-tools'); await p.mouse.move(400, 200); await p.waitForTimeout(1000); assert.equal(await away(p), false, at + 'an open menu holds it'); await p.keyboard.press('Escape'); await p.mouse.click(400, 200); await gone();
      await p.mouse.move(300, 300); await p.mouse.down(); await p.mouse.move(300, H - 6, { steps:4 }); await p.waitForTimeout(400); assert.equal(await away(p), true, at + 'dragging something to the edge leaves it alone'); await p.mouse.up(); await p.mouse.move(400, 200); await gone();
      // the keyboard
      await p.evaluate(() => document.querySelector('#tray-tab').focus()); await p.keyboard.press('Enter'); await back(); assert.equal(await p.evaluate(() => document.activeElement.classList.contains('dock-app')), true, at + 'the keyboard goes to the tools');
      await p.waitForTimeout(1000); assert.equal(await away(p), false, at + 'the keyboard holds it'); await p.mouse.click(400, 200); await gone();
      await p.evaluate(() => document.querySelector('#tray-tab').focus()); await p.keyboard.press('Shift+Tab'); await back(); await p.mouse.click(400, 200); await gone(); assert.equal(await rects(p), was, at + 'no window moved');
      // an empty desk keeps it
      await p.evaluate(() => document.querySelector('.win .close').click()); await back(); await p.waitForTimeout(900); assert.equal(await away(p), false, at + 'an empty desk shows the tools');
      await pc.done();
    }
  },
  async 'The tray by touch: tap Tools, open one, and it goes again'(){
    const pc = await start(computer, { width:1180, height:820 }, { touch:true }), p = pc.page;
    const gone = () => until('the tray to go', () => away(p));
    await gone(); await p.tap('#tray-tab'); await p.waitForTimeout(1200); assert.equal(await away(p), false, 'a tap opens it and it stays');
    await p.tap('#desktop', { position:{ x:600, y:60 } }); await gone();
    await p.tap('#tray-tab'); await p.waitForTimeout(350); await p.tap('.all-tools'); await p.waitForTimeout(900); assert.equal(await p.locator('#dock-submenu').count(), 1); await p.tap('#dock-submenu [data-appid=dice]');
    assert.equal(await p.locator('.win[data-app=dice]').count(), 1); await gone(); await pc.done();
  },
  async 'A phone keeps its tools in view'(){
    const pc = await start(computer, { width:390, height:844 }), p = pc.page; await p.waitForTimeout(1200); assert.equal(await away(p), false); assert.equal(await p.locator('#tray-tab').isVisible(), false); await pc.done();
  },
});
