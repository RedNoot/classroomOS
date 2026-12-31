import test from 'node:test';
import assert from 'node:assert/strict';
import '../class-data.js';
const C = globalThis.ClassData;
const kids = [{ id:'s1', first:'Ava', initial:'M' }, { id:'s2', first:'Ava', initial:'S' }, { id:'s3', first:'Ben', initial:'T' }];
const names = C.displayNames(kids);
const full = {
  points:{ mode:'student', class:4, students:{ 'Ava M':3, 'Ava S':5, Ben:1 } },
  seating:{ seats:[{ id:1, x:1, y:2, student:'Ava M' }, { id:2, x:3, y:4, student:'Ben' }, { id:3, x:5, y:6, student:'' }], pairs:[['Ava M', 'Ben']], apartPairs:[['Ava M', 'Ava S']], prefs:{ 'ava m':['', 'Ben', 'Ava S'] } },
  jobassign:{ 'Line monitor':'Ben', constructor:'Ava S', Tidy:'' },
  grid:{ active:'b1', boards:[{ id:'b1', name:'Writing', stages:[{ emoji:'x', label:'Plan' }], status:{ 'Ava M':2, Ben:0 }, notes:{ 'Ava M\u00002':'good', 'Ben\u00000':'start' } }] },
  behavior:[{ id:1, name:'Ava S', type:'pos', note:'kind', time:'9' }],
};
test('names: first only, then initial, then more letters', () => {
  assert.deepEqual([...names.values()], ['Ava M', 'Ava S', 'Ben']);
  const n = l => [...C.displayNames(l.map(([first, initial], i) => ({ id:'k' + i, first, initial }))).values()];
  assert.deepEqual(n([['Ava', 'Mar'], ['Ava', 'Mil'], ['Ben', 'T']]), ['Ava Ma', 'Ava Mi', 'Ben']);
  assert.deepEqual(n([['Ava', 'M'], ['Ava', 'Mi']]), ['Ava M', 'Ava Mi']);
  assert.deepEqual(n([['Ava', ''], ['ava', 'M']]), ['Ava', 'ava M']);
  assert.deepEqual(n([['Ava', ''], ['Ava', '']]), ['Ava', 'Ava 2']);
  assert.equal(new Set(n([['Ava M', ''], ['Ava', 'M'], ['Ava', 'S']])).size, 3);
});
for(const k of C.CLASS_KEYS) test('there and back: ' + k, () => {
  const ids = C.toIds(k, full[k], names);
  assert.ok(!/Ava|Ben|ava m/.test(JSON.stringify(ids)), 'no names in the saved copy');
  assert.deepEqual(C.toNames(k, ids, names), full[k]);
});
test('one Ava leaves and the other becomes plain "Ava": everything follows the right child', () => {
  const now = C.displayNames(kids.filter(k => k.id !== 's2'));
  assert.equal(now.get('s1'), 'Ava');
  assert.deepEqual(C.toNames('points', C.toIds('points', full.points, names), now).students, { Ava:3, Ben:1 });
  const s = C.toNames('seating', C.toIds('seating', full.seating, names), now);
  assert.equal(s.seats[0].student, 'Ava'); assert.deepEqual(s.apartPairs, []); assert.deepEqual(s.prefs, { ava:['', 'Ben', ''] });
  assert.deepEqual(C.toNames('grid', C.toIds('grid', full.grid, names), now).boards[0].notes, { 'Ava\u00002':'good', 'Ben\u00000':'start' });
});
test('a student who left keeps their place and gets it back', () => {
  const was = C.toIds('seating', full.seating, names), left = new Set(['s1']);
  const seen = C.toNames('seating', was, new Map([['s2', 'Ava'], ['s3', 'Ben']]));
  assert.equal(seen.seats[0].student, '');
  const saved = C.merge('seating', C.toIds('seating', seen, new Map([['s2', 'Ava'], ['s3', 'Ben']])), C.onlyFor('seating', was, left));
  assert.equal(saved.seats[0].student, 's1');
  const p = C.toIds('points', full.points, names), kept = C.merge('points', { mode:'class', class:9, students:{ s3:2 } }, C.onlyFor('points', p, left));
  assert.deepEqual(kept, { mode:'class', class:9, students:{ s3:2, s1:3 } });
  assert.deepEqual(C.merge('jobassign', { a:'s3' }, C.onlyFor('jobassign', { a:'s1', b:'s1' }, left)), { a:'s3', b:'s1' });
});
test('the points target: kept there and back, only a sensible number, and it stays with the class', () => {
  const own = { ...full.points, goal:50 }, ids = C.toIds('points', own, names);
  assert.deepEqual(C.toNames('points', ids, names), own);
  assert.ok(!('goal' in C.toIds('points', full.points, names)), 'saved before there was one: nothing added');
  for(const goal of [0, -5, 1001, 2.5, '50', NaN, null, {}]) assert.ok(!('goal' in C.mapStudents('points', { goal }, x => x)), String(goal));
  assert.ok(!('goal' in C.onlyFor('points', ids, new Set(['s1']))), 'it is not a leaver’s');
  assert.equal(C.merge('points', { goal:30 }, { goal:50 }).goal, 30); assert.equal(C.merge('points', {}, { goal:50 }).goal, 50);
});
test('joining two copies of one child adds them up', () => {
  const j = (k, v) => C.mapStudents(k, C.toIds(k, v, names), id => id === 's2' ? 's1' : id);
  assert.deepEqual(j('points', full.points).students, { s1:8, s3:1 });
  assert.deepEqual(j('seating', full.seating).apartPairs, []);
  assert.deepEqual(j('seating', full.seating).prefs, { s1:['', 's3', ''] });
});
test('deleting leaves no trace', () => {
  for(const k of C.CLASS_KEYS) assert.ok(!JSON.stringify(C.mapStudents(k, C.toIds(k, full[k], names), id => id === 's1' ? null : id)).includes('s1'), k);
});
test('rubbish in, defaults out', () => {
  for(const v of [null, undefined, 'x', 5, [], [null], {}]) for(const k of C.CLASS_KEYS) C.mapStudents(k, v, x => x);
});
test('typed names: only sure matches', () => {
  const g = C.guessMatches(['Ava', 'Ava Smith', 'Ben', 'Zoe'], kids);
  assert.deepEqual(g, { Ava:'', 'Ava Smith':'', Ben:'s3', Zoe:'' });
  assert.deepEqual(C.guessMatches(['Ava M', 'ava s', 'BEN'], kids), { 'Ava M':'s1', 'ava s':'s2', BEN:'s3' });
});
test('secret and this-computer settings are never sent', () => {
  assert.deepEqual(C.sendable({ theme:'x', sbUrl:'u', sbKey:'k', formPage:'f', bkMode:'folder', bkLast:1 }), { theme:'x' });
});
