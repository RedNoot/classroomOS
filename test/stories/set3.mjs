/* Task grid's panel, Behaviour, Task, and Forms with its quick poll. */
export default ({ computer, until, assert, NAMES, pair, mkClass, acctTeacher }) => {
  const LONG = [...Array.from({ length:25 }, (_, i) => 'Student ' + (i + 1)), 'Persephone-Rose Xanthopoulos', 'Bartholomew Featherstonehaugh', 'Clementine Q'];
  const board = (id, name, n = 5) => ({ id, name, stages:Array.from({ length:n }, (_, i) => ({ emoji:'📝', label:'Step ' + (i + 1) })), status:{} });
  const open = (p, id) => p.evaluate(id => openApp(id), id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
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
    async 'Task grid: the way to TaskGrid, and an old iPad link shows nothing of the teacher’s'(){
      const pc = await computer(null, { typed:{ students:NAMES, grid:{ active:'b1', boards:[{ ...board('b1', 'Writing'), status:{ [NAMES[0]]:2 } }] } }, view:{ width:1180, height:820 } }), p = pc.page; await pc.open(); await open(p, 'grid');
      const links = await p.locator('.tg a').evaluateAll(l => l.map(a => [a.href, a.target])); assert.equal(links.length, 2); for(const [href, target] of links){ assert.equal(href, 'https://taskgrid.robmakes.app/'); assert.equal(target, '_blank'); }
      await until('the picture', () => p.locator('.tg img').evaluate(i => i.naturalWidth > 0)); assert.match(await p.textContent('.tg-old'), /still saved/); assert.equal((await pc.ls('grid')).boards[0].status[NAMES[0]], 2, 'the old board is left alone');
      await pc.open('/?grid=student&board=b1'); assert.match(await p.innerText('body'), /This board has moved/); assert.deepEqual(await p.evaluate(() => [...document.body.children].filter(e => e.id !== 'grid-student' && e.getBoundingClientRect().width).map(e => e.id || e.className)), []);
      assert.doesNotMatch(await p.innerText('body'), new RegExp(NAMES[0])); assert.deepEqual(pc.apis, []); await pc.done();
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
    async 'Quick poll counts hands with nobody signed in, and forms ask for the sign-in'(){
      const pc = await computer(null, { typed:{ students:NAMES } }), p = pc.page; await pc.open(); await open(p, 'forms'); assert.match(await p.innerText('.fm-list'), /Sign in to use forms/);
      await p.click('.fm [data-poll]'); await p.click('.fm [data-start]'); assert.ok(await p.locator('.fm [data-say]').isVisible(), 'asks for two choices');
      const o = p.locator('.fm [data-o]'); await o.nth(0).fill('Tag'); await o.nth(1).fill('Octopus'); await p.click('.fm [data-start]'); for(let i = 0; i < 3; i++) await p.locator('.poll-add').first().click(); await p.locator('.poll-add').nth(1).click(); await p.locator('.poll-minus').first().click();
      assert.deepEqual(await p.locator('.poll-num').allTextContents(), ['2', '1']); assert.match(await p.locator('[data-total]').textContent(), /3 votes/); await p.click('.fm [data-done]'); assert.deepEqual(pc.apis, []); await pc.done();
    },
    async 'Forms from start to finish: make one, scan it, see the answers, let someone go again, stop the code'(){
      const pc = await signedIn('forms3'), p = pc.page; await open(p, 'forms'); await p.click('.fm [data-new]'); await p.fill('.fm [data-title]', 'Bean check'); await p.click('.fm [data-named] [data-v="1"]');
      await p.selectOption('.fm [data-addtype]', 'yesno'); await p.click('.fm [data-add]'); await p.fill('.fm [data-label]', 'Did it grow?'); await p.selectOption('.fm [data-addtype]', 'long'); await p.click('.fm [data-add]'); await p.locator('.fm [data-label]').nth(1).fill('What did you see?'); await p.click('.fm [data-save]');
      const row = p.locator('.form-li:has-text("Bean check")'); await row.locator('[data-present]').click(); await p.waitForSelector('.fm-qr svg'); const link = (await p.textContent('.fm-link')).trim(); assert.match(link, /\/answer#[\w-]{16,}$/); assert.match(await p.textContent('.fm [data-count]'), /0 of 5 in/);
      // a student's iPad: only first names, no sign-in, nothing to report with, nothing kept
      const kid = await computer(null, { view:{ width:820, height:1180 } }), k = kid.page; await k.goto(link); await k.waitForSelector('.an-names'); assert.equal(await k.locator('.an-names button').count(), 5);
      assert.doesNotMatch(await k.innerText('body'), /feedback|report|suggest|sign in|Blue Gum/i); assert.equal(await k.evaluate(() => !!window.DevNotes || !!document.querySelector('[class*=ar-],[id*=devnotes]')), false);
      await k.click('.an-names button:has-text("Ben")'); await k.click('label:has-text("Yes")'); await k.click('.an-go'); assert.match(await k.innerText('.an-say'), /missed one/); await k.fill('textarea', 'purple giraffe roots'); await k.click('.an-go'); await k.waitForSelector('.an-tick'); assert.match(await k.innerText('main'), /Thanks, Ben/);
      assert.ok(!(await k.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).includes('giraffe'), 'nothing kept on the iPad');
      // the teacher sees it arrive, live and not covered
      await until('the count', async () => /1 of 5 in/.test(await p.textContent('.fm [data-count]'))); await p.click('.fm-top [data-results]'); await until('the answer', async () => (await p.innerText('.fm')).includes('purple giraffe roots')); assert.ok(!(await p.evaluate(() => JSON.stringify({ ...localStorage }))).includes('giraffe'), 'nothing kept on the teacher’s computer');
      await p.click('.roster-pill:has-text("Ben")'); assert.match(await p.innerText('.fm-one'), /Did it grow\?\s*Yes/);
      // a second go with the same name is refused, until the teacher lets them
      await k.click('.an-btn'); await k.click('.an-names button:has-text("Ben")'); await k.click('label:has-text("No")'); await k.click('.an-go'); await k.click('.an-go'); await until('refused', async () => /Already sent/.test(await k.innerText('main')));
      await p.click('.fm-one button'); assert.match(await p.innerText('.fm-one button'), /Delete their answer/); await p.click('.fm-one button'); await until('gone', async () => !(await p.innerText('.fm')).includes('giraffe'));
      await k.click('.an-btn'); await k.click('.an-names button:has-text("Ben")'); await k.click('label:has-text("No")'); await k.click('.an-go'); await k.click('.an-go'); await k.waitForSelector('.an-tick'); await until('the new answer', async () => /1 of 5 in/.test(await p.innerText('.fm')));
      const save = p.waitForEvent('download'); await p.click('.fm [data-csv]'); assert.match((await save).suggestedFilename(), /^bean-check\.csv$/);
      // a new code stops the old one, and stopping closes the page
      await p.click('.fm-top [data-present]'); await p.waitForSelector('.fm-qr svg'); await p.click('.fm [data-new]'); await p.click('.fm [data-new]'); await until('another link', async () => (await p.textContent('.fm-link')).trim() !== link); await k.reload(); await until('closed', async () => /This form is closed/.test(await k.innerText('main')));
      const now = (await p.textContent('.fm-link')).trim(); await k.goto(now); await k.waitForSelector('.an-names'); await p.click('.fm [data-stop]'); await until('stopped', async () => /Not taking answers/.test(await p.innerText('.fm'))); await k.reload(); await until('closed again', async () => /This form is closed/.test(await k.innerText('main')));
      // the other class never sees it
      await pc.pick('Red Gum'); await until('back to the list', () => p.locator('.form-li').count()); assert.doesNotMatch(await p.innerText('.fm'), /1 answer/); assert.equal(await row.locator('[data-results]').count(), 0);
      await kid.done(); await pc.done();
    },
    async 'Forms with no names, forms from before, and the sample class'(){
      const old = [{ id:'f1', title:'Reading check', meta:{ identity:'anon', results:'shown' }, roster:[{ name:'Ben K', code:'12' }], fields:[{ id:'a', type:'choice', label:'Which book?', options:['Red', 'Blue'], max:5 }] }, { id:'f-wellbeing', title:'How did you feel today?', fields:[{ id:'m', type:'short', label:'x' }] }];
      const pc = await signedIn('forms4'), p = pc.page; await p.evaluate(f => localStorage.setItem('cos_fl_forms', JSON.stringify(f)), old); const sent = []; p.on('request', r => { if(r.method() !== 'GET') sent.push(r.postData() || ''); }); await open(p, 'forms');
      await p.waitForSelector('.fm-old'); assert.match(await p.innerText('.fm-old'), /has a form from before/); await p.click('.fm-old .primary'); const row = p.locator('.form-li:has-text("Reading check")'); await row.waitFor(); assert.equal(await p.locator('.form-li').count(), 1); assert.ok(!sent.some(s => s.includes('Ben K')), 'only the questions are copied'); assert.equal((await pc.ls('fl_forms')).length, 2, 'the old ones are left');
      await row.locator('[data-present]').click(); await p.waitForSelector('.fm-qr svg'); const kid = await computer(null, { view:{ width:390, height:844 } }), k = kid.page; await k.goto((await p.textContent('.fm-link')).trim()); await k.waitForSelector('.an-q'); assert.doesNotMatch(await k.innerText('body'), /Ava|Ben|Chloe/);
      await k.click('label:has-text("Blue")'); await k.click('.an-go'); await k.waitForSelector('.an-tick'); await k.reload(); await until('it remembers it has answered', async () => /Sent!/.test(await k.innerText('main'))); await k.click('.an-btn'); await k.waitForSelector('.an-q');
      // no internet: what they picked is still there, and it goes when the wifi is back
      await k.click('label:has-text("Red")'); await kid.cx.setOffline(true); await k.click('.an-go'); await until('says so', async () => /didn’t send/.test(await k.innerText('.an-say'))); assert.equal(await k.isChecked('input[value="0"]'), true); await kid.cx.setOffline(false); await k.click('.an-go'); await k.waitForSelector('.an-tick');
      await p.click('.fm-top [data-results]'); await until('both', async () => /2 answers/.test(await p.innerText('.fm-foot'))); await p.click('.fm [data-forget]'); await p.click('.fm [data-forget]'); await row.waitFor(); assert.equal(await row.locator('[data-results]').count(), 0); await kid.done(); await pc.done();
      // the sample class: all pretend, nothing sent
      const d = await computer(null, { typed:{ students:NAMES } }), q = d.page; await d.open(); await q.evaluate(() => startDemo().then(() => endTour())); await open(q, 'forms'); await q.locator('.form-li:has-text("Exit ticket") [data-present]').click(); await q.waitForSelector('.fm-qr svg'); await q.click('.fm [data-sim]'); await until('a pretend answer', async () => /1 answer/.test(await q.textContent('.fm [data-count]'))); assert.deepEqual(d.apis, []); await d.done();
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
