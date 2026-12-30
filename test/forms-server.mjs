/* Forms on the server, with no browser: who can open a link, what they can send, when a link stops, and when answers go. */
import assert from 'node:assert/strict';
import { startPair, ports, client, acctTeacher, signIn, inAccountsDb } from './local.mjs';

const own = ports({ port:8847, accountsPort:8848 }), run = Date.now().toString(36), t0 = Date.now(), pair = await startPair(own), base = pair.os.base;
const ok = m => console.log(`  ✓ ${m} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), dev = client(base), kid = client(base);
const is = (r, status, what) => { assert.equal(r.status, status, `${what}: ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`); return r.data; };
const no = (r, status, code, what) => { assert.equal(is(r, status, what).err, code, what); };
const F = (t, what, b = {}) => t.post('/api/t/forms/' + what, b), scan = link => kid.post('/api/f/open', { link });
let made = 0; const send = (link, answers, x = {}) => kid.post('/api/f/send', { link, answers, sent:'sent-' + String(++made).padStart(6, '0'), ...x });
const mkClass = async (a, name, names) => { const { id } = is(await a.post('/api/classes', { name, app:'classroomos' }), 201, 'class'); assert.ok((await a.post(`/api/classes/${id}/students`, { names:names.join('\n') })).status < 300); return id; };
const Q = [{ type:'yesno', label:'Finished?' }, { type:'choice', label:'Which?', options:['Red', 'Blue'] }, { type:'checkbox', label:'Any?', options:['a', 'b', 'c'] }, { type:'scale', label:'How sure?', max:4 }, { type:'short', label:'One word' }, { type:'long', label:'Tell me more' }];
const form = (x = {}) => ({ title:'Exit ticket', fields:Q, named:false, ...x });
const teacher = async (n, classes) => { const a = await acctTeacher(pair, `${n}.${run}@example.com`, n), ids = []; for(const [name, names] of classes) ids.push(await mkClass(a, name, names)); const t = await signIn(pair, a);
  const p = is(await t.post('/api/t/picker'), 200, 'picker'); is(await t.post('/api/t/picks', { ids:p.classes.map(c => c.id) }), 200, 'picks'); const kids = []; for(const id of ids) kids.push(is(await t.post('/api/t/sync', { class:id, names:'try' }), 200, 'sync').class.students.map(s => s.id)); return { a, t, ids, kids }; };
const make = async (t, x) => is(await F(t, 'save', { form:form(x) }), 200, 'save').id, start = async (t, id, cls, x = {}) => is(await F(t, 'start', { id, class:cls, ...x }), 200, 'start').round;
const answers = async (t, id, seen) => is(await F(t, 'answers', { id, seen }), 200, 'answers');

try{
  const names28 = Array.from({ length:28 }, (_, i) => `${'BDFGKLMNPRSTVZ'[i % 14]}${i < 14 ? 'a' : 'o'}nny T`);
  // dan is paused and then removed part-way through, so only the 'shutting' story uses them
  const [ann, bob, cat, dan] = await Promise.all([teacher('ann', [['3A', ['Ava M', 'Ava S', 'Ben T']], ['3B', ['Zoe P']]]), teacher('bob', [['4A', ['Dev P']]]), teacher('cat', [['5A', names28], ['5B', names28], ['5C', names28]]), teacher('dan', [['6A', ['Eli R']]])]);

  const making = async () => {
    is(await F(client(base), 'list'), 401, 'not signed in');
    assert.equal((await fetch(base + '/answer')).headers.get('vary'), '*', 'an older offline helper must not keep the student page');
    for(const bad of [{ title:'' }, { fields:[] }, { fields:[{ type:'odd', label:'x' }] }, { fields:[{ type:'choice', label:'x', options:[] }] }, { fields:Array(31).fill(Q[0]) }, { fields:[{ type:'short', label:' ' }] }]) no(await F(ann.t, 'save', { form:form(bad) }), 400, 'bad-form', JSON.stringify(bad).slice(0, 60));
    const id = await make(ann.t), list = is(await F(ann.t, 'list'), 200, 'list').forms;
    assert.deepEqual(list.find(f => f.id === id).fields.map(q => q.id), ['q1', 'q2', 'q3', 'q4', 'q5', 'q6']);
    assert.ok(!is(await F(bob.t, 'list'), 200, 'list').forms.some(f => f.id === id));
    no(await F(bob.t, 'save', { id, form:form() }), 404, 'no-form', 'someone else changing it'); no(await F(bob.t, 'start', { id }), 404, 'no-form', 'someone else showing it');
    no(await F(ann.t, 'start', { id, class:bob.ids[0] }), 404, 'no-class', 'someone else’s class');
    no(await F(ann.t, 'list', { as:bob.a.id || 'someone' }), 401, 'signed-out', 'another teacher signed in since');
    ok('Only a signed-in teacher makes forms, and only for their own classes');
  };
  const noNames = async () => {
    const id = await make(ann.t), r = await start(ann.t, id, ann.ids[0]), o = is(await scan(r.link), 200, 'open');
    assert.equal(o.names, undefined); assert.ok(!/Ava|Ben|3A|ann/i.test(JSON.stringify(o)), 'nothing about the class or teacher');
    const full = { q1:'Yes', q2:'Red', q3:['c', 'a'], q4:'4', q5:'great', q6:'line one\nline two' };
    is(await send(r.link, full), 200, 'send'); is(await send(r.link, { q1:'No' }, { student:ann.kids[0][0] }), 200, 'send');
    const got = await answers(ann.t, r.id); assert.equal(got.answers.length, 2); assert.deepEqual(got.answers.find(a => a.answers.q1 === 'Yes').answers, { ...full, q3:['a', 'c'] }); assert.ok(got.answers.every(a => a.student === null), 'no names means none, even when one is sent');
    assert.equal((await answers(ann.t, r.id, got.mark)).answers, undefined, 'nothing new, nothing sent');
    is(await send(r.link, { q1:'No' }, { sent:'the-same-one' }), 200, 'send'); is(await send(r.link, { q1:'No' }, { sent:'the-same-one' }), 200, 'the same again'); assert.equal((await answers(ann.t, r.id, got.mark)).answers.length, 3);
    for(const [bad, code] of [[{}, 'empty'], [{ q1:'Maybe' }, 'bad-answer'], [{ q2:'Green' }, 'bad-answer'], [{ q3:'a' }, 'bad-answer'], [{ q3:['z'] }, 'bad-answer'], [{ q4:'5' }, 'bad-answer'], [{ q9:'x' }, 'bad-answer'], [{ q5:{ a:1 } }, 'bad-answer'], [{ q5:'x'.repeat(201) }, 'too-long'], [{ q6:'x'.repeat(1001) }, 'too-long'], [[], 'bad-answer']]) no(await send(r.link, bad), 400, code, JSON.stringify(bad).slice(0, 50));
    no(await F(bob.t, 'answers', { id:r.id }), 404, 'no-round', 'someone else’s answers'); no(await F(bob.t, 'link', { id:r.id, open:true }), 404, 'no-round', 'someone else’s link');
    no(await scan('made-up-link-that-is-long-enough'), 404, 'shut', 'a made-up link'); no(await scan(''), 404, 'shut', 'no link'); assert.equal((await kid.get('/api/f/open')).status, 404);
    is(await kid.post('/api/f/open', { link:r.link }, { origin:'https://example.com' }), 403, 'another site');
    // changing the form afterwards leaves this round as it was, and the next showing is a new round
    is(await F(ann.t, 'save', { id, form:form({ fields:[Q[0]] }) }), 200, 'change'); assert.equal((await answers(ann.t, r.id)).round.fields.length, 6);
    const r2 = await start(ann.t, id, ann.ids[0]); assert.notEqual(r2.id, r.id); no(await scan(r.link), 404, 'shut', 'the old code'); assert.equal((await start(ann.t, id, ann.ids[0])).id, r2.id, 'shown again, the same round');
    const other = await start(ann.t, id, ann.ids[1]); assert.notEqual(other.id, r2.id); is(await scan(r2.link), 200, 'another class doesn’t shut it');
    // a new code, and stopping
    const r3 = is(await F(ann.t, 'link', { id:r2.id, open:true }), 200, 'new code').round; assert.notEqual(r3.link, r2.link); no(await scan(r2.link), 404, 'shut', 'the replaced code'); no(await send(r2.link, { q1:'Yes' }), 404, 'shut', 'the replaced code'); is(await send(r3.link, { q1:'Yes' }), 200, 'the new code');
    assert.equal(is(await F(ann.t, 'link', { id:r2.id }), 200, 'stop').round.link, null); no(await send(r3.link, { q1:'Yes' }), 404, 'shut', 'stopped');
    is(await F(ann.t, 'forget', { id:r.id }), 200, 'delete'); no(await F(ann.t, 'answers', { id:r.id }), 404, 'no-round', 'deleted');
    ok('No names: nothing says who answered, wrong answers are refused, and an old code stops at once');
  };
  const named = async () => {
    const id = await make(ann.t, { named:true, title:'Names please' }); no(await F(ann.t, 'start', { id }), 409, 'needs-class', 'names need a class');
    const r = await start(ann.t, id, ann.ids[0]), [ava, , ben] = ann.kids[0], o = is(await scan(r.link), 200, 'open'); assert.deepEqual(o.names.map(n => n.name).sort(), ['Ava M', 'Ava S', 'Ben']); assert.ok(r.until - Date.now() < 86400e3 + 5000);
    is(await send(r.link, { q5:'mine' }, { student:ava, sent:'ava-first-go' }), 200, 'Ava'); is(await send(r.link, { q5:'mine' }, { student:ava, sent:'ava-first-go' }), 200, 'the same again'); no(await send(r.link, { q5:'not mine' }, { student:ava }), 409, 'answered', 'twice');
    no(await send(r.link, { q5:'x' }), 404, 'no-student', 'nobody'); no(await send(r.link, { q5:'x' }, { student:bob.kids[0][0] }), 404, 'no-student', 'another class’s student'); no(await send(r.link, { q5:'x' }, { student:ann.kids[1][0] }), 404, 'no-student', 'their other class');
    assert.ok(!JSON.stringify(is(await scan(r.link), 200, 'open')).includes('mine'), 'students never see answers');
    is(await F(ann.t, 'drop', { id:r.id, answer:ava }), 200, 'let them go again'); is(await send(r.link, { q5:'better' }, { student:ava }), 200, 'again'); is(await send(r.link, { q5:'ok' }, { student:ben }), 200, 'Ben');
    const csv = is(await ann.t.post('/api/t/export'), 200, 'export'); assert.ok(csv.includes('"3A","Form: Names please","Ava M","One word","better"'), csv.slice(0, 600));
    await inAccountsDb(own.accountsPort, d => d.prepare('DELETE FROM enrolments WHERE class_id = ? AND student_id = ?').run(ann.ids[0], ben)); is(await ann.t.post('/api/t/sync', { class:ann.ids[0], names:'try' }), 200, 'sync'); no(await send(r.link, { q5:'x' }, { student:ben }), 404, 'no-student', 'left the class');
    ok('Tap your name: one answer each, only this class, and the teacher can let someone go again');
  };
  const shutting = async () => {
    const id = await make(dan.t), r = await start(dan.t, id, dan.ids[0]), loose = await start(dan.t, id, null); is(await scan(r.link), 200, 'open'); is(await scan(loose.link), 200, 'no class open');
    is(await dan.t.post('/api/t/picks', { ids:['nothing'] }), 200, 'untick'); no(await scan(r.link), 404, 'shut', 'unticked class'); is(await scan(loose.link), 200, 'still open'); is(await dan.t.post('/api/t/picks', { ids:dan.ids }), 200, 'tick'); is(await scan(r.link), 200, 'back');
    const owner = async (...a) => is(await dev.post('/api/dev/owner', a), 200, 'owner').value, me = (await owner('list', {})).items.find(i => i.name.includes('dan.' + run)), ref = { kind:'local', id:me.id };
    await owner('lock', ref, true); no(await scan(r.link), 404, 'shut', 'paused'); no(await scan(loose.link), 404, 'shut', 'paused'); await owner('lock', ref, false); is(await scan(r.link), 200, 'back');
    const stats = await owner('stats'); assert.ok(stats.extra['Forms shown this week'] >= 2); is(await send(r.link, { q5:'private words' }), 200, 'send'); assert.ok(!JSON.stringify([await owner('stats'), await owner('usage', ref)]).includes('private'));
    const would = await owner('purge', ref, { dryRun:true }); assert.equal(would.counts['Form answers'], 1); let x; do x = await owner('purge', ref, { budget:3 }); while(!x.done); no(await scan(r.link), 404, 'shut', 'purged'); no(await scan(loose.link), 404, 'shut', 'purged');
    ok('A link stops when its class is unticked or the school is paused or removed');
  };
  const rush = async () => {
    const id = await make(cat.t, { named:true }), rounds = await Promise.all(cat.ids.map(c => start(cat.t, id, c))), at = Date.now();
    const all = await Promise.all(rounds.flatMap((r, i) => cat.kids[i].map(async s => { const a = await scan(r.link), b = await send(r.link, { q1:'Yes', q6:'A sentence or two about today.' }, { student:s }); return a.status + ' ' + b.status; })));
    assert.deepEqual([...new Set(all)], ['200 200']); for(const r of rounds) assert.equal((await answers(cat.t, r.id)).answers.length, 28);
    ok(`Three classes of 28 all at once from one address: 84 answers, none refused, ${Date.now() - at} ms`);
  };
  await Promise.all([making(), noNames(), named(), shutting(), rush()]);

  const n = async () => is(await dev.get('/api/dev/directory?what=forms'), 200, 'counts').value, before = await n(); assert.equal(before.lost, 0); assert.ok(before.answers > 84);
  is(await dev.get('/api/dev/directory?what=days&n=29'), 200, 'day 29'); assert.equal((await n()).answers, before.answers);
  is(await dev.get('/api/dev/directory?what=days&n=31'), 200, 'day 31'); const after = await n(); assert.deepEqual([after.answers, after.rounds, after.lost], [0, 0, 0]); assert.equal(after.forms, before.forms);
  ok('After 30 days the answers are gone and the questions are still there');
  console.log('\nForms: all good.');
}catch(e){ console.error(e); console.error(pair.os.log().slice(-3000)); process.exitCode = 1; }
finally{ pair.stop(); }
setTimeout(() => process.exit(), 500);
