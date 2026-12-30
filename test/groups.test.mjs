import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// the dealer is plain code inside the tool's file: everything between its first line and the next comment
const s = fs.readFileSync(new URL('../tools/groups.js', import.meta.url), 'utf8'), at = s.indexOf('function groupStudents');
const deal = new Function(s.slice(at, s.indexOf('/* Lists of names read')) + '; return groupStudents;')();

test('groups: even sizes every time, friends together, and keep-apart pairs apart', () => {
  for(const [total, n] of [[25, 7], [28, 7], [24, 12]]) for(let i = 0; i < 300; i++){
    const students = Array.from({ length:total }, (_, i) => 'S' + (i + 1)), r = deal({ students, mode:'num', n, kept:[['S1', 'S2'], ['S5', 'S6'], ['S8', 'S9']], apart:[['S3', 'S4']] }), sizes = r.groups.map(g => g.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, sizes.join()); assert.equal(r.splitViol + r.apartViol, 0); assert.deepEqual(r.groups.flat().sort(), [...students].sort());
  }
});
