/* The server end to end against a real local My apps (D:\accounts): sign-in, who can open what, saving from two computers,
   joins and deletions, the owner door, and the deletion check every app must pass. No browser. */
import assert from 'node:assert/strict';
import { startPair, ports, client, acctTeacher, signIn, inAccountsDb } from './local.mjs';
import { deletionCheck } from './deletion-check.mjs';

const own = ports({ port:8841, accountsPort:8842 }), APORT = own.accountsPort, run = Date.now().toString(36), mail = n => `${n}.${run}@example.com`;
const t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const pair = await startPair(own), base = pair.os.base;
const ok = m => console.log(`  ✓ ${m} (${secs()})`);
const is = (r, status, what) => { assert.equal(r.status, status, `${what}: ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`); return r.data; };
const dev = client(base), db = fn => inAccountsDb(APORT, fn);
const holds = async (kind, id) => is(await dev.get(`/api/dev/holds?kind=${kind}&id=${id}`), 200, 'holds').directory;
const poke = async () => { for(let i = 0; i < 10; i++) if(!is(await client(base).post('/api/accounts/poke'), 200, 'poke').more) return; };
const sync = async (t, cls, extra = {}) => is(await t.post('/api/t/sync', { class:cls, names:'try', ...extra }), 200, 'sync');
const save = (t, cls, key, rev, data) => t.post('/api/t/save', { class:cls, key, rev, data });
const mkClass = async (acct, name, names) => {   // made in My apps, as teachers do
  const { id } = is(await acct.post('/api/classes', { name, app:'classroomos' }), 201, 'My apps: class');
  const r = await acct.post(`/api/classes/${id}/students`, { names:names.join('\n') }); assert.ok(r.status < 300, 'My apps: students ' + JSON.stringify(r.data));
  return id;
};
const tickAll = async t => { const p = is(await t.post('/api/t/picker'), 200, 'picker'); is(await t.post('/api/t/picks', { ids:p.classes.map(c => c.id) }), 200, 'picks'); return p; };
const pts = students => ({ mode:'student', class:2, students });

try{
  console.log('  both apps up: ' + secs());
  const annA = await acctTeacher(pair, mail('ann'), 'Ann'), bobA = await acctTeacher(pair, mail('bob'), 'Bob'), delA = await acctTeacher(pair, mail('del'), 'Del');
  const bossA = await acctTeacher(pair, mail('boss'), 'Boss'), colA = await acctTeacher(pair, mail('col'), 'Col');
  const ann = await signIn(pair, annA); assert.equal(ann.back.location, '/?in=1');
  const bob = await signIn(pair, bobA), del = await signIn(pair, delA);

  /* Three separate stories, side by side: each has its own teachers and classes. */
  const oneTeacher = async () => {
  /* ---------- signing in ---------- */
  is(await client(base).post('/api/t/me'), 401, 'no sign-in');
  is(await ann.get('/api/t/me'), 404, 'reading is POST only, so no old service worker can keep it');
  is(await ann.post('/api/t/me', {}, { origin:'https://bookbooth.robmakes.app' }), 403, 'another site posting');
  is(await dev.get('/api/accounts/return?code=x&state=y'), 302, 'a made-up return');
  const c1 = await mkClass(annA, '3/4A', ['Ava Mills', 'Ava Smith', 'Ben Tran']);
  is(await ann.post('/api/t/picker'), 200, 'the list is read');
  let s = await sync(ann, null);
  assert.deepEqual(s.classes.map(c => c.name), ['3/4A'], 'one class ticks itself');
  s = await sync(ann, c1);
  assert.deepEqual(s.class.students.map(k => k.first + ' ' + k.initial), ['Ava M', 'Ava S', 'Ben T']);
  for(const k of ['gender', 'pictures', 'year_level']) assert.ok(!JSON.stringify(s).includes(k), k);
  assert.equal((await sync(bob, c1)).shut, 'no-class', "someone else's class");
  is(await save(bob, c1, 'points', 0, pts({})), 404, "saving into someone else's class");
  ok('Teachers sign in through My apps and see only their own classes');

  /* ---------- saving, from two computers ---------- */
  const [ava, ava2, ben] = s.class.students.map(k => k.id);
  assert.equal(is(await save(ann, c1, 'points', 0, pts({ [ava]:3, [ben]:1, Ghost:9, constructor:4 })), 200, 'save').rev, 1);
  assert.equal(is(await save(ann, c1, 'points', 0, pts({ [ava]:3, [ben]:1 })), 200, 'the same again (a lost answer)').rev, 1);
  const home = await signIn(pair, annA);
  s = await sync(home, c1); assert.deepEqual(s.docs.points, { rev:1, data:pts({ [ava]:3, [ben]:1 }) }); assert.equal(s.docs.grid, undefined);
  assert.deepEqual((await sync(home, c1, { have:{ points:1 } })).docs, {}, 'nothing new, nothing sent');
  is(await save(home, c1, 'points', 1, pts({ [ava]:4 })), 200, 'second computer');
  const late = await save(ann, c1, 'points', 1, pts({ [ben]:7 }));
  assert.equal(late.status, 409); assert.equal(late.data.err, 'newer'); assert.deepEqual(late.data.data.students, { [ava]:4 });
  is(await save(ann, c1, 'behavior', 0, []), 400, 'the behaviour log is never taken');
  is(await save(ann, c1, 'grid', 0, { active:'b', boards:[{ id:'b', name:'x'.repeat(500), stages:Array.from({ length:4000 }, () => ({ emoji:'x', label:'y'.repeat(120) })) }] }), 413, 'too big');
  is(await save(ann, null, 'settings', 0, { theme:'ocean', sbKey:'SECRET', bkMode:'folder' }), 200, 'set-up');
  assert.deepEqual((await sync(home, null)).shared.settings.data, { theme:'ocean' });
  is(await save(ann, null, 'reminders', 0, []), 400, 'free typing stays on the computer');
  const csv = is(await ann.post('/api/t/export'), 200, 'export'); assert.ok(csv.includes('"3/4A","Points","Ava M","","4"'), csv);
  ok('Two computers stay in step, an old copy never wins quietly, and secrets and behaviour notes never arrive');

  /* ---------- students leaving and coming back ---------- */
  await db(d => d.prepare('DELETE FROM enrolments WHERE class_id = ? AND student_id = ?').run(c1, ava2));   // moved class
  s = await sync(ann, c1); assert.deepEqual(s.class.students.map(k => k.id), [ava, ben]); assert.deepEqual(s.class.left, [ava2]);
  ok('A student who leaves goes from the list, and what they had can wait for them');

  return { c1, ava };
  };
  const deletions = async () => {
  /* ---------- a deleted class or teacher, and an old computer that was offline ---------- */
  const dc = await mkClass(delA, 'Del 1', ['Kid Ay', 'Kid Bee', 'Kid Cee']), dc2 = await mkClass(delA, 'Del 2', ['Zed Zed']);
  const from = await mkClass(delA, 'Copy A', ['Same Kid']), into = await mkClass(delA, 'Copy B', ['Same Kid']);
  await tickAll(del);
  const kids = (await sync(del, dc)).class.students.map(k => k.id);
  await db(d => d.prepare('INSERT INTO enrolments (class_id, student_id, year) SELECT ?, student_id, year FROM enrolments WHERE student_id = ?').run(dc2, kids[1]));
  await sync(del, dc2);
  const kept = (await sync(del, from)).class.students[0].id, gone = (await sync(del, into)).class.students[0].id;
  const rounds = {}, everything = async (cls, ids) => {
    const first = ids[0], last = ids[ids.length - 1];
    is(await save(del, cls, 'points', 0, pts(Object.fromEntries(ids.map(i => [i, 5])))), 200, 'points');
    is(await save(del, cls, 'seating', 0, { seats:ids.map((student, i) => ({ id:i, x:i, y:i, student })), pairs:[[first, last]], apartPairs:[[first, last]], prefs:{ [first]:[last], [last]:[first] } }), 200, 'seating');
    is(await save(del, cls, 'jobassign', 0, { Tidy:last }), 200, 'jobs');
    is(await save(del, cls, 'grid', 0, { active:'b' + cls, boards:[{ id:'b' + cls, name:'B', stages:[{ emoji:'a', label:'one' }, { emoji:'b', label:'two' }], status:{ [last]:1 }, notes:{ [last + '\u00001']:'Moves across' } }] }), 200, 'board');
    const f = is(await del.post('/api/t/forms/save', { form:{ title:'Quiz', named:true, fields:[{ type:'short', label:'Word' }] } }), 200, 'form').id, round = is(await del.post('/api/t/forms/start', { id:f, class:cls }), 200, 'round').round;
    for(const student of ids) is(await client(base).post('/api/f/send', { link:round.link, student, sent:'sent-' + student, answers:{ q1:'hello' } }), 200, 'answer');
    rounds[cls] = round.id;
  };
  await everything(dc, kids); await everything(dc2, [kids[1]]); await everything(from, [kept]); await everything(into, [gone]);
  const teacherId = (await db(d => d.prepare("SELECT id FROM teachers WHERE email = ?").get(mail('del')))).id;
  // what an offline computer sends once it's back: everything it last knew, ids and all
  const stale = async (cls, ids) => { const now = await sync(del, cls); if(!now.class) return is(await save(del, cls, 'points', 4, pts({})), 404, 'stale save, class gone'); is(await save(del, cls, 'points', now.docs.points?.rev || 0, { ...now.docs.points?.data, students:{ ...now.docs.points?.data?.students, ...Object.fromEntries(ids.map(i => [i, 99])) } }), 200, 'stale save'); };
  let staleDone = 0;
  await deletionCheck({ accountsBase:pair.acc.base, teacher:delA, poke,
    holds:async (kind, id) => {
      if(kind === 'student' && [kids[2], gone].includes(id) && !(await holds(kind, id)) && (await del.post('/api/t/me')).status === 200){ await stale(id === gone ? into : dc, [id]); staleDone++; }
      return holds(kind, id);
    },
    ids:{ teacher:teacherId, student:kids[2], cls:dc, keep:kids[1], merge:{ from, into, gone, kept, moved:async () => {
      const f = is(await del.post('/api/t/forms/answers', { id:rounds[from] }), 200, 'the joined class’s form'); if(f.round.class !== into || f.answers[0]?.student !== kept) return false;
      const g = is(await del.post('/api/t/forms/answers', { id:rounds[into] }), 200, 'form'); if(g.answers.length !== 1 || g.answers[0].student !== kept) return false;
      const m = await sync(del, into), t = JSON.stringify(m.docs), k = m.docs;
      return !t.includes(gone) && k.points.data.students[kept] === 10 && k.points.data.class === 4 && k.grid.data.boards.length === 2 && k.grid.data.boards.every(b => b.status[kept] === 1 && b.notes[kept + '\u00001'] === 'Moves across') && k.jobassign.data.Tidy === kept;
    } } } });
  { const f = is(await dev.get('/api/dev/directory?what=forms'), 200, 'forms').value; assert.deepEqual([f.forms, f.rounds, f.answers, f.lost], [0, 0, 0, 0], 'nothing left of their forms'); }
  assert.ok(staleDone >= 1, 'the offline computer was tried');
  is(await del.post('/api/t/me'), 401, 'a deleted teacher is signed out');
  ok('kit/deletion-check.mjs passes, and a computer that was offline can’t bring anyone back');

  };
  const aSchool = async () => {
  /* ---------- a paid school, and one that stops paying ---------- */
  const school = is(await bossA.post('/api/dev/school', { name:'Banksia ' + run, apps:['classroomos'] }), 200, 'school').id;
  await db(d => d.prepare("INSERT INTO school_staff (school_id, teacher_id, role) SELECT ?, id, 'teacher' FROM teachers WHERE email = ?").run(school, mail('col')));
  const sc = await mkClass(bossA, '5/6B', ['Dev Park']);
  const boss = await signIn(pair, bossA), col = await signIn(pair, colA); await tickAll(boss); await tickAll(col);
  const dv = (await sync(boss, sc)).class.students[0].id;
  is(await save(boss, sc, 'points', 0, pts({ [dv]:6 })), 200, 'boss saves');
  let s = await sync(col, sc); assert.equal(s.class.students.length, 1); assert.equal(s.docs.points, undefined, 'a colleague has their own points and seating');
  await db(d => d.prepare("UPDATE schools SET plan = 'free' WHERE id = ?").run(school));
  is(await col.post('/api/t/picker'), 200, 'the list again'); assert.equal((await sync(col, sc)).shut, 'no-class');
  ok('On the School plan colleagues can open a class, but never see each other’s points or seating');

  };
  const [{ c1, ava }] = await Promise.all([oneTeacher(), deletions(), aSchool()]);

  /* ---------- the owner door, and old things going ---------- */
  const owner = async (...a) => is(await dev.post('/api/dev/owner', a), 200, 'owner ' + a[0]).value;
  const list = await owner('list', {}), mine = list.items.find(i => i.name.includes(mail('ann')));
  assert.ok(mine && mine.students === 2 && mine.activeWeek === 2, JSON.stringify(list)); assert.ok(!JSON.stringify(list).includes('Ava'));
  const ref = { kind:'local', id:mine.id };
  await owner('lock', ref, true); is(await ann.post('/api/t/me'), 401, 'paused'); await owner('lock', ref, false);
  const would = await owner('purge', ref, { dryRun:true }); let done = {}, r;
  do{ r = await owner('purge', ref, { budget:3 }); for(const [k, v] of Object.entries(r.counts)) done[k] = (done[k] || 0) + v; }while(!r.done);
  delete would.counts['Class lists']; delete done['Class lists'];
  assert.deepEqual(done, would.counts); assert.equal(await holds('class', c1), false); assert.equal(await holds('student', ava), false);
  is(await dev.get('/api/dev/directory?what=days&n=401'), 200, 'much later'); assert.equal(is(await dev.get('/api/dev/directory?what=docs'), 200, 'docs').value, 0);
  ok('The Owner Console sees counts only, can pause and purge, and a class nobody opens for 400 days is cleared');
  console.log('\nServer: all good.');
}catch(e){ console.error(e); console.error(pair.os.log().slice(-3000)); process.exitCode = 1; }
finally{ pair.stop(); }
setTimeout(() => process.exit(), 500);
