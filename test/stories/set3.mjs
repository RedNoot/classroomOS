/* Task grid (and the student iPad), Behaviour, Task, and Forms with its quick poll. */
export default ({ computer, until, assert, NAMES, pair, mkClass, acctTeacher }) => {
  const LONG = [...Array.from({ length:25 }, (_, i) => 'Student ' + (i + 1)), 'Persephone-Rose Xanthopoulos', 'Bartholomew Featherstonehaugh', 'Clementine Q'];
  const board = (id, name, n = 5) => ({ id, name, stages:Array.from({ length:n }, (_, i) => ({ emoji:'📝', label:'Step ' + (i + 1) })), status:{} });
  const open = (p, id) => p.evaluate(id => openApp(id), id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const card = (p, n) => p.locator('.tc', { has:p.locator('.nm', { hasText:new RegExp('^' + n + '$') }) });
  // what is wrong with the front window: buttons or fields past its sides, names under 22px, any words under 16px
  const faults = (p, sel = '.win .win-body') => p.evaluate(sel => {
    const root = document.querySelector(sel), box = root.getBoundingClientRect(), out = [];
    const seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return e.offsetParent && r.width > 1 && s.visibility !== 'hidden'; };
    for(const e of root.querySelectorAll('button, select, input, textarea')) if(seen(e)){ const r = e.getBoundingClientRect(); if(r.left < box.left - 1 || r.right > box.right + 1) out.push('off the side: ' + (e.textContent.trim() || e.tagName).slice(0, 30)); }
    for(const e of root.querySelectorAll('.nm, .gs-name, .roster-pill b')) if(seen(e) && parseFloat(getComputedStyle(e).fontSize) < 22) out.push('small name: ' + e.textContent.slice(0, 30));
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while(w.nextNode()){ const e = w.currentNode.parentElement; if(!w.currentNode.data.trim() || e.closest('option') || !seen(e)) continue; const f = parseFloat(getComputedStyle(e).fontSize); if(f > 0 && f < 15.9) out.push(f + 'px: ' + w.currentNode.data.trim().slice(0, 30)); }
    return [...new Set(out)];
  }, sel);
  const covered = p => p.evaluate(() => { const l = document.querySelector('.win [data-log]'); if(!l || !l.inert) return false; const r = l.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2)); return !at?.closest('[data-log]'); });

  // signed in with both classes on this computer. The app shows a student's first name alone when nobody shares it
  const [ONE, TWO, BEN] = ['Ava T', 'Chloe', 'Ben'];
  const signedIn = async who => {
    const a = await acctTeacher(pair, `${who}.${Date.now()}@example.com`, 'Kit'); await mkClass(a, 'Blue Gum'); await mkClass(a, 'Red Gum', ['Quinn R', 'Tilly W']);
    const pc = await computer(a), p = pc.page; await pc.open('/api/accounts/start'); await p.waitForSelector('.ma-opt'); for(const o of await p.$$('.ma-opt[aria-pressed=false]')) await o.click(); await p.click('.ma-picker [data-done]');
    await until('a class', async () => (await pc.students()).length > 0); if(!(await pc.chip()).includes('Blue Gum')) await pc.pick('Blue Gum'); return pc;
  };

  const stories = {
    async 'Task grid, signed in: taps, notes and undo are saved, and each class keeps its own'(){
      const pc = await signedIn('grid3'), p = pc.page; await open(p, 'grid');
      const words = n => card(p, n).locator('.tc-s').textContent();
      const first = await words(ONE);
      await card(p, ONE).locator('.tc-go').click(); const second = await words(ONE); assert.notEqual(second, first);
      await card(p, ONE).locator('.tc-go').click(); await card(p, ONE).locator('.tc-back').click(); assert.equal(await words(ONE), second);
      await card(p, BEN).locator('.tc-add').click(); await p.locator('.tc-type').fill('fix punctuation'); await p.keyboard.press('Enter');
      assert.equal((await card(p, BEN).locator('.tc-note').textContent()).trim(), 'fix punctuation');
      await pc.saved(); await pc.open(); if(!await p.locator('.tg').count()) await open(p, 'grid');
      await until('the board to come back', async () => await words(ONE) === second); assert.equal(await card(p, BEN).locator('.tc-note').count(), 1);
      await pc.pick('Red Gum'); await until('the other class', async () => await card(p, 'Quinn').count() === 1); assert.equal(await card(p, ONE).count(), 0); assert.equal(await words('Quinn'), first); assert.equal(await p.locator('.tc-note').count(), 0);
      await pc.pick('Blue Gum'); await until('the first class again', async () => await card(p, ONE).count() === 1 && await words(ONE) === second);
      await card(p, TWO).locator('.tc-go').click(); assert.equal(await words(TWO), second); await p.click('#undo-btn'); await until('undo', async () => await words(TWO) === first); await pc.saved();
      await pc.done();
    },
    async 'Task grid: the list stays where it is after a tap, a new board, start again, and delete'(){
      const pc = await computer(null, { typed:{ students:LONG } }), p = pc.page; await pc.open(); await open(p, 'grid');
      await p.locator('.tg-cards').evaluate(e => { e.scrollTop = 200; }); await wait(100); const at = await p.locator('.tg-cards').evaluate(e => e.scrollTop); assert.ok(at > 0, 'the list scrolls');
      await p.evaluate(() => { const g = document.querySelector('.tg-cards').getBoundingClientRect(); [...document.querySelectorAll('.tc-go')].find(b => b.getBoundingClientRect().top > g.top + 5).click(); });
      assert.equal(await p.locator('.tg-cards').evaluate(e => e.scrollTop), at);
      await p.click('.tg [data-new]'); await p.fill('[data-name-input]', 'Volcano poster'); await p.fill('[data-stages]', '📝 Plan\nMake\n⭐ Show'); await p.click('.tg [data-save]');
      const g = await pc.ls('grid'), made = g.boards.at(-1); assert.equal(g.active, made.id); assert.deepEqual(Object.keys(made).sort(), ['id', 'name', 'stages', 'status']); assert.deepEqual(made.stages, [{ emoji:'📝', label:'Plan' }, { emoji:'•', label:'Make' }, { emoji:'⭐', label:'Show' }]);
      await p.locator('.tc-go').first().click(); await p.click('.tg [data-edit]'); await p.click('[data-reset-all]'); assert.deepEqual((await pc.ls('grid')).boards.at(-1).status, {});
      await p.click('.tg [data-edit]'); await p.click('.tg [data-del]'); assert.equal((await pc.ls('grid')).boards.length, g.boards.length, 'one tap is not enough'); await p.click('.tg [data-del]'); assert.equal((await pc.ls('grid')).boards.length, g.boards.length - 1);
      await pc.done();
    },
    async 'Student iPad page: the real board, no way to send feedback, two taps to leave'(){
      const pc = await computer(null, { typed:{ students:NAMES, grid:{ active:'b1', boards:[board('b1', 'Writing')] } }, view:{ width:1180, height:820 } }), p = pc.page;
      await pc.open('/?grid=student&board=b1'); await p.waitForSelector('.gs-card'); assert.equal(await p.locator('.gs-card').count(), NAMES.length); assert.deepEqual(await faults(p, '#grid-student'), []);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button, a, [role=button]')].filter(e => e.offsetParent && /feedback|report|suggest|problem|sign in/i.test(e.textContent + (e.title || '') + (e.getAttribute('aria-label') || ''))).map(e => e.outerHTML.slice(0, 80))), []);
      assert.deepEqual(await p.evaluate(() => [...document.body.children].filter(e => e.id !== 'grid-student' && e.getBoundingClientRect().width).map(e => e.id || e.className)), [], 'nothing of the teacher’s shows');
      await p.locator('.gs-go').first().click(); await until('the tap to be saved', async () => (await pc.ls('grid')).boards[0].status[NAMES[0]] === 1 || Object.values((await pc.ls('grid')).boards[0].status).includes(1));
      await p.click('[data-exit]'); assert.equal(await p.locator('#grid-student').count(), 1); await p.click('[data-exit]'); assert.equal(await p.locator('#grid-student').count(), 0); assert.deepEqual(pc.apis, []); await pc.done();
    },
    async 'Student iPad and board stay in step through a (pretend) database'(){
      const row = { ...board('b1', 'Writing'), notes:{} }; row.status = Object.fromEntries(NAMES.map(n => [n, 0]));
      const link = { sbUrl:'https://pretend.example', sbKey:'pretend' }, stub = cx => cx.route('https://pretend.example/**', async r => { const q = r.request(), head = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*', 'access-control-allow-methods':'*' };
        if(q.method() === 'OPTIONS') return r.fulfill({ status:204, headers:head }); if(q.method() === 'POST'){ Object.assign(row, q.postDataJSON()); return r.fulfill({ status:201, headers:head, json:[row] }); } return r.fulfill({ headers:head, json:[row] }); });
      const pad = await computer(null, { typed:{ settings:link }, view:{ width:820, height:1180 } }), desk = await computer(null, { typed:{ settings:link, students:NAMES, grid:{ active:'b1', boards:[board('b1', 'Writing')] } } }); await stub(pad.cx); await stub(desk.cx);
      await pad.open('/?grid=student&board=b1'); await pad.page.waitForSelector('.gs-card'); await desk.open(); await open(desk.page, 'grid');
      await pad.page.locator('.gs-card', { hasText:NAMES[3] }).locator('.gs-go').click(); await until('the teacher’s board to move', async () => (await card(desk.page, NAMES[3]).locator('.tc-s').textContent()).trim() === 'Step 2');
      await card(desk.page, NAMES[4]).locator('.tc-go').click(); await until('the iPad to move', async () => (await pad.page.locator('.gs-card', { hasText:NAMES[4] }).textContent()).includes('Step 2'));
      await pad.done(); await desk.done();
    },
    async 'Behaviour: the log is shut away and shuts itself again'(){
      const old = [{ id:1, name:'Student 3', type:'positive', note:'helped', time:'9:05 am' }, { id:2, name:'Student 4', type:'something else', note:'', time:'9:10 am' }];
      const pc = await computer(null, { typed:{ students:LONG, behavior:old } }), p = pc.page; await p.clock.install(); await pc.open(); await open(p, 'behavior'); const show = async () => { await p.click('.bh [data-show]'); assert.equal(await covered(p), false); };
      await wait(400); assert.ok(await covered(p), 'shut when it opens'); assert.equal(await p.locator('.bh-item').count(), 2);
      await p.selectOption('.bh-name', 'Student 5'); await p.fill('.bh [data-note]', 'shared the ball'); await p.click('.bh [data-t=positive]');
      const last = (await pc.ls('behavior')).at(-1); assert.deepEqual(Object.keys(last).sort(), ['id', 'name', 'note', 'time', 'type']); assert.equal(last.note, 'shared the ball'); assert.ok(await covered(p));
      assert.equal(await p.evaluate(() => [...document.body.children].filter(e => !e.querySelector('.win') && !e.matches('.win,script,style')).some(e => /Student 5/.test(e.innerText || ''))), false, 'no name in the message');
      await show(); await p.click('.bh [data-hide]'); assert.ok(await covered(p));
      await show(); await p.clock.fastForward(61000); await until('a minute of nothing', () => covered(p));
      await show(); await p.evaluate(() => toggleWinMax(document.querySelector('.win'))); await until('full size', () => covered(p)); await p.evaluate(() => toggleWinMax(document.querySelector('.win'))); await wait(300);
      await show(); await open(p, 'timer'); await until('another tool in front', () => p.evaluate(() => document.querySelector('.bh [data-log]').inert)); await p.evaluate(() => [...document.querySelectorAll('.win')].find(w => !w.querySelector('.bh')).querySelector('.close').click());
      await p.evaluate(() => { const w = document.querySelector('.win'); w.dispatchEvent(new PointerEvent('pointerdown', { bubbles:true })); });
      if(await p.locator('.bh [data-open]').isVisible()) await p.click('.bh [data-open]'); await show(); await pc.open(); if(!await p.locator('.bh').count()) await open(p, 'behavior'); await wait(300); assert.ok(await covered(p), 'shut after a reload');
      await show(); await p.click('.bh [data-clear]'); assert.equal((await pc.ls('behavior')).length, 3, 'one tap is not enough'); await p.click('.bh [data-clear]'); assert.equal((await pc.ls('behavior')).length, 0);
      await p.click('#undo-btn'); await until('undo', async () => (await pc.ls('behavior')).length === 3); assert.ok(await covered(p), 'undo does not open it'); await pc.done();
    },
    async 'Behaviour shuts when the class changes, and never leaves the computer'(){
      const pc = await signedIn('beh3'), p = pc.page, sent = []; p.on('request', r => { if(r.method() !== 'GET') sent.push(r.postData() || ''); }); await open(p, 'behavior');
      await p.selectOption('.bh-name', BEN); await p.fill('.bh [data-note]', 'purple giraffe'); await p.click('.bh [data-t=warning]'); await p.click('.bh [data-show]');
      await pc.pick('Red Gum'); await until('shut, with the other class', async () => await covered(p) && await p.locator('.bh-item').count() === 0); await pc.pick('Blue Gum'); await until('shut on the way back', async () => await covered(p) && await p.locator('.bh-item').count() === 1);
      await pc.saved(); await wait(1500); assert.ok(!sent.some(s => s.includes('giraffe')), 'a behaviour note was sent'); await pc.done();
    },
    async 'Task: same saved shape, words that fill the window, one step at a time'(){
      const text = 'Name on the page\nRead it twice\nCircle one thing\nWrite it in pen', pc = await computer(null, { typed:{ students:NAMES, task:{ title:'Writing', text, size:18 } } }), p = pc.page; await pc.open(); await open(p, 'task'); await p.waitForSelector('.tk-steps li');
      const size = () => p.locator('.tk-steps span').first().evaluate(e => parseFloat(getComputedStyle(e).fontSize)), small = await size(); await p.evaluate(() => toggleWinMax(document.querySelector('.win'))); await until('bigger words', async () => await size() > small * 1.4);
      await p.click('.tk [data-next]'); await p.click('.tk [data-next]'); assert.equal(await p.locator('.tk .was').count(), 1); assert.match(await p.locator('.tk .now').textContent(), /Read it twice/);
      await p.click('.tk [data-fs="-"]'); assert.deepEqual(await pc.ls('task'), { title:'Writing', text, size:16 });
      await p.click('.tk [data-edit]'); await p.fill('.tk [data-text]', 'Just one thing'); await p.click('.tk [data-showit]'); assert.equal(await p.locator('.tk-steps li').count(), 1); assert.deepEqual(await pc.ls('task'), { title:'Writing', text:'Just one thing', size:16 }); await pc.done();
    },
    async 'Quick poll counts hands, and a form is saved the way it always was'(){
      const pc = await computer(null, { typed:{ students:NAMES } }), p = pc.page; await pc.open(); await open(p, 'forms'); await p.click('.fm [data-poll]'); await p.click('.fm [data-start]'); assert.ok(await p.locator('.fm [data-say]').isVisible(), 'asks for two choices');
      const o = p.locator('.fm [data-o]'); await o.nth(0).fill('Tag'); await o.nth(1).fill('Octopus'); await p.click('.fm [data-start]'); for(let i = 0; i < 3; i++) await p.locator('.poll-add').first().click(); await p.locator('.poll-add').nth(1).click(); await p.locator('.poll-minus').first().click();
      assert.deepEqual(await p.locator('.poll-num').allTextContents(), ['2', '1']); assert.match(await p.locator('[data-total]').textContent(), /3 votes/); await p.click('.fm [data-done]');
      await p.click('.fm [data-new]'); await p.fill('.fm [data-title]', 'Exit ticket'); await p.click('.fm [data-identity] [data-v=code]'); await p.click('.fm [data-add]'); await p.fill('.fm [data-label]', 'What was tricky?'); await p.click('.fm [data-save]');
      await p.waitForSelector('.form-li:has-text("Exit ticket")'); const f = await p.evaluate(async () => (await FormsAPI.listForms()).find(f => f.title === 'Exit ticket')); assert.deepEqual(f.meta, { identity:'code', results:'shown' }); assert.equal(f.roster.length, NAMES.length); assert.deepEqual(Object.keys(f.fields[0]).sort(), ['id', 'label', 'max', 'options', 'type']);
      const row = p.locator('.form-li:has-text("Exit ticket")'); await row.locator('[data-results]').click(); await p.click('.fm [data-sim]'); await until('an answer', async () => /Completed: 1 \/ 5/.test(await p.locator('.fm').innerText())); await pc.done();
    },
    async 'Grid, Behaviour, Task and Forms fit in every size and look, full or empty'(){
      const task = { title:'Science: the bean experiment', text:Array.from({ length:14 }, (_, i) => `Step number ${i + 1} is a long one with quite a few words in it`).join('\n'), size:18 }, bad = [];
      await Promise.all([LONG, []].map(async students => {
        const pc = await computer(null, { typed:{ students, task:students.length ? task : { title:'', text:'', size:18 } } }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await pc.open();
        for(const [w, h] of [[1920, 1080], [1536, 695], [1180, 820], [820, 1180], [390, 844]]){ await p.setViewportSize({ width:w, height:h });
          for(const look of [{ theme:'daylight', calm:false }, { theme:'dusk', dysFont:true, nameSize:1.3, calm:true }]) for(const id of ['grid', 'behavior', 'task', 'forms']) for(const size of w > 700 ? ['', 'small', 'max'] : ['']){
            await p.evaluate(async ({ look, id, size }) => { Object.assign(SETTINGS, { theme:'daylight', dysFont:false, nameSize:1, calm:false }, look); applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready;
              document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); const win = document.querySelector('.win'); if(size === 'small'){ win.style.width = '300px'; win.style.height = '260px'; } if(size === 'max') toggleWinMax(win); }, { look, id, size });
            await wait(250); const f = await faults(p); if(f.length) bad.push(`${id} ${w}x${h} ${look.theme} ${size} ${students.length}: ${f.join('; ')}`);
          } }
        await pc.done();
      }));
      assert.deepEqual(bad, []);
    },
  };
  // every story in the suite starts at once: these take turns, two at a time, so a busy computer isn't swamped
  const lines = [Promise.resolve(), Promise.resolve()]; let i = 0;
  return Object.fromEntries(Object.entries(stories).map(([name, fn]) => [name, () => { const n = i++ % 2, run = lines[n].then(fn); lines[n] = run.catch(() => {}); return run; }]));
};
