/* Slides, Noise, Corkboard, Spinner, Jobs, Dice, Scoreboard, Focus and Settle. The microphone here is a made-up tone. */
const wait = (p, ms) => p.waitForTimeout(ms);
const shut = p => p.evaluate(() => document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()));
const open = async (p, id) => { await shut(p); await p.evaluate(id => openApp(id), id); await wait(p, 250); };
const students = [...Array.from({ length:27 }, (_, i) => 'Student ' + (i + 1)), 'Persephone-Rose X'];
/* a pretend microphone: its loudness is window.LOUD, and every track handed out is kept so it can be checked */
const mic = p => p.evaluate(() => { window.LOUD = .02; window.TRACKS = []; window.HOLD = null;
  navigator.mediaDevices.getUserMedia = async () => { if(window.HOLD) await window.HOLD; const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); o.connect(g).connect(d); o.start();
    setInterval(() => g.gain.value = window.LOUD * 1.414, 20); window.TRACKS.push(...d.stream.getTracks()); return d.stream; }; });
const live = p => p.evaluate(() => TRACKS.filter(t => t.readyState === 'live').length);

export default ({ computer, assert, until, pair, mkClass, acctTeacher }) => ({
    async 'Browser pop-ups are chosen in Settings, not in the notifications panel'(){
      for(const [width, height] of [[1536, 695], [820, 1180], [390, 844]]){
        const pc = await computer(null, { view:{ width, height }, typed:{ students:['Student 1'], settings:{ theme:'daylight', enabled:{}, order:[], browserNotify:'reminders' } } }), p = pc.page;
        await p.addInitScript(() => { let perm = sessionStorage.perm || 'granted'; globalThis.sent = []; globalThis.asked = 0; globalThis.answer = x => { sessionStorage.perm = perm = x; };
          globalThis.Notification = class { constructor(t){ sent.push(t); } static get permission(){ return perm; } static async requestPermission(){ asked++; return perm = sessionStorage.next; } }; });
        await pc.open(); const on = () => p.textContent('[data-pushmode] .on'), hint = () => p.textContent('[data-pushhint]'), mode = async () => (await pc.ls('settings')).browserNotify;
        if(width > 400){ await p.click('#notif-btn'); assert.equal(await p.locator('#notif-panel [data-pushmode]').count(), 0); assert.ok(await p.locator('#notif-panel [data-clear-notes]').isVisible(), 'the panel still opens'); await p.click('#notif-btn'); }
        await p.evaluate(() => openSettings()); await p.fill('[data-find]', 'notification'); await p.click('.set-card'); assert.ok(await p.locator('[data-pushmode]').isVisible());
        assert.equal(await on(), 'Reminders', 'the choice already made is kept'); assert.match(await hint(), /on for reminders/);
        assert.ok(await p.evaluate(() => { const s = document.querySelector('[data-pushmode]').getBoundingClientRect(), w = document.querySelector('.set-pane:has([data-pushmode])').getBoundingClientRect(); return s.left >= w.left && s.right <= w.right + 1 && s.height >= 44; }), 'fits');
        await p.locator('[data-pushmode]').scrollIntoViewIfNeeded(); await pc.shot(`popups-${width}x${height}`);
        await p.click('[data-pm=all]'); assert.equal(await mode(), 'all'); assert.equal(await p.evaluate(() => sent.length), 1, 'one to show it works');
        await p.click('[data-pm=off]'); assert.equal(await mode(), 'off'); assert.match(await hint(), /^Off/);
        await p.evaluate(() => { answer('default'); sessionStorage.next = 'denied'; }); await p.click('[data-pm=all]'); assert.equal(await p.evaluate(() => asked), 1, 'the browser is asked'); await p.waitForFunction(() => /blocked/.test(document.querySelector('[data-pushhint]').textContent)); assert.equal(await mode(), 'off', 'blocked: nothing changes');
        await p.evaluate(() => { answer('default'); sessionStorage.next = 'granted'; openSettings('day'); }); assert.match(await hint(), /^Off/, 'looked at again: up to date'); await p.click('[data-pm=reminders]'); await p.waitForFunction(() => /on for reminders/.test(document.querySelector('[data-pushhint]').textContent)); assert.equal(await mode(), 'reminders');
        await pc.done();
      }
    },
  async 'Jobs: switching class after Clear names never puts the last class back'(){
    const a = await acctTeacher(pair, `jobs.${Date.now().toString(36)}@example.com`, 'Nia'); await mkClass(a, 'Red Gum'); await mkClass(a, 'Blue Gum', ['Quinn R', 'Tilly W', 'Uma X']);
    const pc = await computer(a), p = pc.page; await pc.open('/api/accounts/start'); await p.waitForSelector('.ma-opt'); for(const o of await p.$$('.ma-opt[aria-pressed=false]')) await o.click(); await p.click('.ma-picker [data-done]');
    await until('a class', async () => (await pc.students()).length > 0); if(!(await pc.chip()).includes('Red Gum')) await pc.pick('Red Gum');
    await p.evaluate(() => openApp('jobs')); await wait(p, 400); await p.click('.jobs [data-auto]'); await wait(p, 600); await p.evaluate(() => document.querySelector('.jobs [data-clear]').click()); assert.match(await p.textContent('.jobs [data-clear]'), /Put them back/);
    await pc.pick('Blue Gum'); await until('Blue Gum in Jobs', async () => /Quinn/.test(await p.textContent('.jobs'))); assert.match(await p.textContent('.jobs [data-clear]'), /Clear names/);
    await p.evaluate(() => document.querySelector('.jobs [data-clear]').click()); assert.doesNotMatch(await p.evaluate(() => document.querySelector('.jobs').textContent + JSON.stringify(JOBASSIGN)), /Ava|Ben|Chloe|Dev/); await pc.done();
  },
  async 'Noise wakes the wombat over the line, and the microphone always goes off'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await mic(p);
    const mood = () => p.evaluate(() => document.querySelector('.noise').dataset.mood);
    await open(p, 'noise'); assert.equal(await live(p), 0, 'nothing listens until Start'); await p.click('[data-start]');
    await until('quiet: asleep', async () => await mood() === 'asleep');
    await p.evaluate(() => window.LOUD = .12); await until('near the line: restless', async () => await mood() === 'stirring');
    await p.evaluate(() => window.LOUD = .3); await until('over it: awake', async () => await mood() === 'awake');
    assert.equal(await p.textContent('.noise [data-count]'), '1', 'one ding, however long it stays loud'); await until('the plain words follow', async () => await p.textContent('.noise [data-lbl]') === 'Too loud!');
    await p.evaluate(() => window.LOUD = .02); await until('back to sleep', async () => await mood() === 'asleep');
    await p.click('[data-stop]'); assert.equal(await live(p), 0, 'Stop');
    await p.click('[data-start]'); await until('listening', async () => await live(p) === 1); await p.evaluate(() => refreshOpen(['noise'])); await until('drawn again', async () => await live(p) === 0);
    assert.equal(await p.textContent('.noise [data-count]'), '1', 'the count is kept');
    // put away: off, it says so, and it stays off when it comes back until Start
    await p.click('[data-start]'); await until('listening once more', async () => await live(p) === 1); await p.evaluate(() => hideWin(document.querySelector('.win[data-app=noise]'))); await until('put away', async () => await live(p) === 0);
    await p.evaluate(() => showWin(document.querySelector('.win[data-app=noise]'))); await wait(p, 300); assert.equal(await live(p), 0, 'still off when it comes back'); assert.match(await p.textContent('.noise [data-lbl]'), /went off while this was put away/); assert.ok(await p.isVisible('.noise [data-start]')); assert.equal(await p.textContent('.noise [data-count]'), '1');
    const size = p.viewportSize(); await p.setViewportSize({ width:390, height:844 }); await p.click('.noise [data-start]'); await until('listening on a phone', async () => await live(p) === 1); await p.evaluate(() => openApp('timer')); await until('another tool covers it on a phone', async () => await live(p) === 0);
    await p.evaluate(() => { document.querySelector('.win[data-app=timer] .close').click(); showWin(document.querySelector('.win[data-app=noise]')); }); await p.setViewportSize(size); await wait(p, 300);
    await p.click('[data-start]'); await until('listening again', async () => await live(p) === 1); await shut(p); await until('closed', async () => await live(p) === 0);
    await open(p, 'noise'); await p.evaluate(() => { window.HOLD = new Promise(r => window.LETGO = r); }); await p.click('[data-start]'); await shut(p); await p.evaluate(() => LETGO());
    await until('the browser said yes after the window closed', async () => await p.evaluate(() => TRACKS.length) === 6); await until('and it was handed straight back', async () => await live(p) === 0);
    await pc.done();
  },
  async 'Slides show behind the tools, clear of the day list and shelf'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await open(p, 'slides');
    const links = await p.evaluate(() => ['javascript:alert(1)', 'hello', 'https://docs.google.com/presentation/d/abc123/edit#slide=1', '<iframe src="https://x.example/embed?a=1&amp;b=2" width="4"></iframe>', 'https://docs.google.com/presentation/d/e/2PACX/pub?start=false'].map(normalizeEmbed));
    assert.deepEqual(links, ['', '', 'https://docs.google.com/presentation/d/abc123/embed?start=false&loop=false', 'https://x.example/embed?a=1&b=2', 'https://docs.google.com/presentation/d/e/2PACX/embed?start=false']);
    const files = await p.evaluate(() => [1, 2, 3].map(n => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 360); x.fillStyle = '#123'; x.font = '80px sans-serif'; x.fillText('Slide ' + n, 60, 200); return c.toDataURL().split(',')[1]; }));
    await p.setInputFiles('.slides [data-file]', files.map((f, i) => ({ name:`s${i}.png`, mimeType:'image/png', buffer:Buffer.from(f, 'base64') })));
    await p.waitForSelector('body.presenting'); const at = () => p.textContent('#slide-count'); assert.equal(await at(), '1 / 3');
    assert.equal(await p.evaluate(() => winsOf('slides').length && !winsOf('slides')[0].offsetParent), true, 'the remote is put away');
    // the day list full of sessions, on either side or put away, in both fonts
    await p.evaluate(() => { const t = i => String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0'), n = new Date(), m = Math.min(1380, Math.max(60, n.getHours() * 60 + n.getMinutes())); window.todayList = todayList = () => [-60, -10, 30, 60].map((d, i) => ({ id:'t' + i, start:t(m + d), label:['Reading', 'Physical education', 'Lunch', 'Science'][i], emoji:'📖', links:[] })); });
    for(const dys of [false, true]) for(const rail of ['left', 'right', 'hidden']){
      const got = await p.evaluate(async ([dys, rail]) => { SETTINGS.dysFont = dys; applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready; SCHEDULE.side = rail === 'right' ? 'right' : 'left'; setRail(rail !== 'hidden'); await new Promise(r => setTimeout(r, 900));
        const box = e => e.getBoundingClientRect(), hit = (a, b) => a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1, days = [...document.querySelectorAll('#sched-rail .sched-item')].filter(e => e.offsetParent), o = [];
        for(const a of ['#slide-prev', '#slide-next', '#slide-count', '#slide-controls', '#slide-img']) for(const b of [document.querySelector('#tray-tab'), document.querySelector('#clock-btn'), document.querySelector('#sched-tab'), ...days]) if(hit(box(document.querySelector(a)), box(b))) o.push(a + ' on ' + (b.id || b.className));
        return { days:days.length, side:days.length ? (box(days[0]).left < innerWidth / 2 ? 'left' : 'right') : 'hidden', wide:box(document.querySelector('#slide-img')).width > innerWidth * .5, o }; }, [dys, rail]);
      assert.deepEqual(got, { days:rail === 'hidden' ? 0 : 4, side:rail, wide:true, o:[] }, `day list ${rail}${dys ? ', friendly font' : ''}`);
    }
    await p.evaluate(() => { SETTINGS.dysFont = false; applyTheme(); SCHEDULE.side = 'left'; setRail(true); });
    await p.click('#slide-next'); assert.equal(await at(), '2 / 3'); await p.click('#slide-img'); assert.equal(await at(), '3 / 3', 'a tap on the slide moves on'); await p.keyboard.press('ArrowLeft'); assert.equal(await at(), '2 / 3');
    await p.evaluate(() => openApp('dice')); await wait(p, 300);
    assert.equal(await p.evaluate(() => { const r = document.querySelector('.dice [data-roll]').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('.dice'); }), true, 'a tool is on top of the slide');
    await p.evaluate(() => openApp('slides')); await wait(p, 200); await p.click('.slides .thumb:nth-child(1)'); assert.equal(await at(), '1 / 3', 'the remote moves the slide');
    const n = await p.evaluate(() => document.querySelectorAll('.win').length); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(() => [document.body.classList.contains('presenting'), document.querySelectorAll('.win').length]), [false, n], 'Esc ends the show and closes nothing else');
    await pc.done();
  },
  async 'Corkboard: tap the pin, drag a note, shrink the board, and put notes back'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await open(p, 'cork'); await p.click('[data-add]'); await p.keyboard.type('Bring your hat'); await p.click('[data-add]'); await wait(p, 500);
    const notes = () => p.evaluate(() => structuredClone(CORK)), first = p.locator('.cork-note').first(), was = await notes();
    assert.equal(was[0].text, 'Bring your hat'); assert.deepEqual(Object.keys(was[0]).sort(), ['color', 'id', 'rot', 'text', 'x', 'y']);
    await first.locator('.cork-pin').click(); let now = await notes(); assert.notEqual(now[0].color, was[0].color, 'a tap recolours'); assert.equal(now[0].x, was[0].x);
    const g = await first.locator('.cork-pin').boundingBox(), x = g.x + g.width / 2, y = g.y + g.height / 2, c = now[0].color;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 260, y + 120, { steps:3 }); await p.mouse.up(); await wait(p, 100); now = await notes();
    assert.ok(now[0].x > was[0].x + 150 && now[0].y > was[0].y + 60, 'dragged'); assert.equal(now[0].color, c, 'a drag is not a tap');
    await p.evaluate(() => { const w = document.querySelector('.win'); w.style.width = '520px'; w.style.height = '430px'; }); await wait(p, 300);
    assert.deepEqual((await notes()).map(n => [n.x, n.y]), now.map(n => [n.x, n.y]), 'a small window does not move saved notes');
    assert.equal(await p.evaluate(() => { const b = document.querySelector('.cork-board').getBoundingClientRect(); return [...document.querySelectorAll('.cork-note')].every(n => { const r = n.getBoundingClientRect(); return r.right < b.right + 12 && r.left > b.left - 12; }); }), true, 'every note still on the board');
    await p.click('.cork [data-clear]'); assert.equal((await notes()).length, 0); await p.click('.cork [data-clear]'); assert.equal((await notes()).length, 2, 'put back');
    await pc.done();
  },
  async 'Jobs share out, choose, clear and come back, with whole words on a phone'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await p.setViewportSize({ width:390, height:844 });
    await p.evaluate(() => { JOBS = ['🧹 Tidy the classroom', 'Whiteboard superintendent', 'Librarian']; Store.set('jobs', JOBS); SETTINGS.nameSize = 1.3; SETTINGS.dysFont = true; applyTheme(); }); await open(p, 'jobs'); await p.evaluate(() => document.fonts.ready);
    await p.click('.jobs [data-auto]'); let a = await p.evaluate(() => ({ ...JOBASSIGN })); assert.deepEqual(Object.keys(a), ['🧹 Tidy the classroom', 'Whiteboard superintendent', 'Librarian'], 'the saved job names are unchanged'); assert.equal(new Set(Object.values(a)).size, 3);
    await p.locator('.jobs select').first().selectOption('Persephone-Rose X'); assert.equal(await p.evaluate(() => JOBASSIGN['🧹 Tidy the classroom']), 'Persephone-Rose X'); await wait(p, 700);
    const split = await p.evaluate(() => [...document.querySelectorAll('.job-name,.jobs .nm')].flatMap(e => { const t = e.firstChild, o = []; for(const m of t.data.matchAll(/[^\s-]+/g)){ const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); if(new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) o.push(m[0]); } return o; }));
    assert.deepEqual(split, [], 'no word is split over two lines');
    a = await p.evaluate(() => ({ ...JOBASSIGN })); await p.evaluate(() => { document.querySelector('.jobs [data-clear]').click(); }); assert.equal(await p.evaluate(() => Object.keys(JOBASSIGN).length), 0);
    await p.evaluate(() => { document.querySelector('.jobs [data-clear]').click(); }); assert.deepEqual(await p.evaluate(() => ({ ...JOBASSIGN })), a, 'put back'); await pc.done();
  },
  async 'Scoreboard shows the whole team name'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await p.evaluate(() => document.fonts.ready.then(() => 1)); await open(p, 'scoreboard');
    for(const name of ['Wombats', 'WOMBATS', 'Kookaburras', 'Mmmwww', 'Red', 'Illilli']) for(const [w, h] of [[440, 440], [560, 560], [625, 540], [900, 640]]){
      await p.locator('.sb-name').first().fill(name); await p.evaluate(([w, h]) => { Object.assign(document.querySelector('.win[data-app=scoreboard]').style, { left:'10px', top:'10px', width:w + 'px', height:h + 'px' }); }, [w, h]); await wait(p, 60);
      const [need, has, px] = await p.locator('.sb-name').first().evaluate(e => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(e); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return [c.measureText(e.value).width, e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), parseFloat(s.fontSize)]; });
      assert.ok(need <= has + 1, `${name} at ${w}x${h}: needs ${need.toFixed()} and has ${has.toFixed()}`); assert.ok(px >= 22);
    }
    await pc.done();
  },
  async 'Scoreboard, Dice and Spinner'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await open(p, 'scoreboard');
    const scores = () => p.evaluate(() => SCOREBOARD.map(t => t.score)); const hit = p.locator('.sb-hit'); await hit.first().click({ position:{ x:12, y:12 } }); await hit.first().click({ position:{ x:12, y:12 } }); await hit.last().click({ position:{ x:12, y:12 } }); assert.deepEqual(await scores(), [2, 1]);
    assert.equal(await p.locator('.sb-panel.leading').count(), 1); await p.locator('.sb-minus').first().click(); assert.deepEqual(await scores(), [1, 1]);
    await p.click('.sb [data-reset]'); assert.deepEqual(await scores(), [0, 0]); await p.click('.sb [data-reset]'); assert.deepEqual(await scores(), [1, 1], 'put back');
    await p.click('.sb [data-add]'); assert.equal((await scores()).length, 3); await p.locator('.sb-remove').last().click(); assert.equal((await scores()).length, 2);
    await wait(p, 700); await p.evaluate(() => { SCOREBOARD[0].score = 1; }); await p.locator('.sb-hit').first().click({ position:{ x:12, y:12 } }); await wait(p, 700); await p.evaluate(() => document.querySelector('#undo-btn').click()); await wait(p, 200); assert.deepEqual(await scores(), [1, 1], 'undo');
    await open(p, 'dice'); await p.waitForSelector('.dice'); await p.evaluate(() => { document.querySelector('[data-s="20"]').click(); for(let i = 0; i < 9; i++) document.querySelector('.dice [data-plus]').click(); document.querySelector('.dice [data-roll]').click(); }); await p.waitForSelector('.dice-sum b');
    const d = await p.evaluate(() => ({ dice:[...document.querySelectorAll('.die')].map(x => +x.getAttribute('aria-label')), sum:+document.querySelector('.dice-sum b').textContent })); assert.equal(d.dice.length, 8); assert.equal(d.dice.reduce((x, y) => x + y), d.sum, 'the sum is right'); assert.ok(d.dice.every(v => v >= 1 && v <= 20));
    await open(p, 'spinner'); await p.click('.spinner [data-edit]'); await p.fill('.spinner textarea', 'Red\nBlue\nGreen'); await p.click('.spinner [data-save]'); await p.click('.spinner [data-spin]'); assert.equal(await p.isDisabled('.spinner [data-spin]'), true, 'one spin at a time');
    await p.waitForSelector('.spinner.won', { timeout:9000 }); const w = await p.evaluate(() => { const m = new DOMMatrix(document.querySelector('.wheel').style.transform), a = (360 - (Math.atan2(m.b, m.a) * 180 / Math.PI + 360) % 360) % 360; return [document.querySelector('.spin-got').textContent, SPINNER[Math.floor(a / 120)]]; }); assert.equal(w[0], w[1], 'the answer is the slice under the flapper');
    await p.emulateMedia({ reducedMotion:'reduce' }); await p.evaluate(() => document.fonts.ready); for(const dys of [false, true]) for(const [ww, wh] of [[520, 500], [900, 600], [380, 620]]) for(const t of ['Heads', 'WWWWW', 'Silent reading', 'Mathematics']){
      const lines = await p.evaluate(async ([dys, ww, wh, t]) => { SETTINGS.dysFont = dys; applyTheme(); await document.fonts.load('800 20px OpenDyslexic'); const win = document.querySelector('.win'); win.style.width = ww + 'px'; win.style.height = wh + 'px'; SPINNER = [t, t]; refreshOpen(['spinner']); document.querySelector('.spinner [data-spin]').click();
        for(let i = 0; i < 90 && !document.querySelector('.spinner.won'); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 450)); const e = document.querySelector('.spinner.won .spin-got').firstChild;
        return [...e.data.matchAll(/\S+/g)].map(m => { const r = document.createRange(); r.setStart(e, m.index); r.setEnd(e, m.index + m[0].length); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size; }); }, [dys, ww, wh, t]);
      assert.ok(lines.every(n => n === 1), `${t} ${ww}x${wh} ${dys ? 'friendly font' : ''}: a word is split`);
    }
    await pc.done();
  },
  async 'Focus and Settle keep going when drawn again, and stay quiet once closed'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await pc.open(); await p.evaluate(() => { window.TONES = 0; const t = tone; tone = (...a) => { TONES++; return t(...a); }; window.SKIP = 0; const real = Date.now; Date.now = () => real() + SKIP; });
    await open(p, 'pomodoro'); await p.fill('.pom [data-f]', '10'); await p.press('.pom [data-f]', 'Enter'); await p.locator('.pom [data-f]').blur(); assert.equal(await p.textContent('.pom [data-disp]'), '10:00', 'new minutes show at once'); await p.click('.pom [data-go]');
    await p.evaluate(() => { window.SKIP += 240000; refreshOpen(['pomodoro']); }); await wait(p, 400); assert.match(await p.textContent('.pom [data-disp]'), /^0(6:00|5:5\d)$/, 'a sleeping tab catches up');
    await p.evaluate(() => { window.SKIP += 400000; }); await until('on to the break', async () => await p.textContent('.pom .pom-phase') === 'Break'); assert.match(await p.textContent('.pom [data-done]'), /1 session done/);
    await p.click('.pom [data-go]'); await shut(p); let n = await p.evaluate(() => TONES); await p.evaluate(() => { window.SKIP += 900000; }); await wait(p, 700); assert.equal(await p.evaluate(() => TONES), n, 'no alarm from a closed window');
    await open(p, 'settle'); await p.click('.settle [data-pre="15"]'); await p.click('.settle [data-start]'); assert.equal(await p.textContent('.settle [data-cap]'), 'Breathe in…'); await wait(p, 4600); assert.equal(await p.textContent('.settle [data-cap]'), 'Breathe out…');
    const size = () => p.evaluate(() => document.querySelector('.lotus-front').getBoundingClientRect().width); const big = await size(); await wait(p, 2200); assert.ok(await size() < big * .9, 'the flower closes on the out breath');
    await p.evaluate(() => { window.SKIP += 20000; }); await until('finishes', async () => await p.textContent('.settle [data-cap]') === 'All settled'); assert.equal(await p.evaluate(() => SETTINGS.settleSecs), 15); await pc.done();
  },
  async 'The fun tools fit in every look, big or small'(){
    const pc = await computer(null, { typed:{ students } }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await pc.open();
    for(const [w, h] of [[1536, 695], [820, 1180], [390, 844]]){
      await p.setViewportSize({ width:w, height:h });
      for(const look of [{ theme:'daylight' }, { theme:'dusk', dysFont:true, nameSize:1.3 }]) for(const id of ['slides', 'noise', 'cork', 'spinner', 'jobs', 'dice', 'scoreboard', 'pomodoro', 'settle']) for(const small of w > 700 ? [false, true] : [false]){
        const bad = await p.evaluate(async ({ look, id, small }) => {
          Object.assign(SETTINGS, { theme:'daylight', dysFont:false, nameSize:1 }, look); applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready;
          document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); await Store.set('coach_seen', { cork:1 }); openApp(id); const win = document.querySelector('.win'); if(small){ win.style.width = '300px'; win.style.height = '260px'; }
          await new Promise(r => setTimeout(r, 200)); const body = win.querySelector('.win-body'), box = body.getBoundingClientRect(), o = [], scrolls = e => { for(let q = e.parentElement; q && q !== body; q = q.parentElement) if(/auto|scroll/.test(getComputedStyle(q).overflowY)) return true; return false; };
          if(win.querySelector('.win-scale')) o.push('shrunk'); if(body.scrollWidth > body.clientWidth + 1) o.push('sideways');
          for(const e of body.querySelectorAll('button,input:not([type=range]):not([type=file]),textarea,label.btn')){ const r = e.getBoundingClientRect(); if(!e.offsetParent || !r.width || scrolls(e)) continue; const n = e.className + JSON.stringify(e.dataset); if(r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) o.push('outside ' + n); if(r.height < 43) o.push('small ' + n); }
          return o;
        }, { look, id, small });
        assert.deepEqual(bad, [], `${id} ${w}x${h} ${look.theme}${small ? ' small' : ''}`);
      }
    }
    await pc.done();
  },
});
