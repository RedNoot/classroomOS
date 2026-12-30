/* Every file the page uses must be copied by the build AND kept for offline by the service worker. A tool's file that
   was forgotten in either place would only show up as a broken tool on a teacher's screen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../scripts/build.mjs';

if (!process.env.NO_BUILD) build('0-test');
const D = '.deploy/', html = fs.readFileSync(D + 'index.html', 'utf8'), clean = s => s.replace(/^\.\//, '');
const sw = fs.readFileSync(D + 'service-worker.js', 'utf8');
const CORE = new Set(new Function(sw.slice(sw.indexOf('const TOOLS'), sw.indexOf('const CDN')) + ';return CORE')().map(clean));
const linked = [...html.matchAll(/<(?:link|script)[^>]+(?:href|src)="([^":]+)"/g)].map(m => clean(m[1]));

test('every file the page asks for is in the build and kept for offline', () => {
  assert.ok(linked.length > 40);
  for (const f of linked) { assert.ok(fs.existsSync(D + f), f + ' is not in the build'); assert.ok(CORE.has(f), f + ' is not in the service worker'); }
  for (const f of linked.filter(f => f.endsWith('.css'))) for (const [, u] of fs.readFileSync(D + f, 'utf8').matchAll(/url\(["']?(?!data:|#|https?:)([^"')]+)/g)) {
    const p = clean(new URL(u, 'http://x/' + f).pathname.slice(1)); assert.ok(fs.existsSync(D + p), `${p} (from ${f}) is not in the build`); if (!p.startsWith('front/')) assert.ok(CORE.has(p), p + ' is not in the service worker'); }   // front/ is only for a new computer, which is online
  for (const f of CORE) if (f) assert.ok(fs.existsSync(D + f), f + ' is kept for offline but not in the build');
});
test('each tool has one script and one style file, loaded before the page starts', () => {
  const js = fs.readdirSync('tools').filter(f => f.endsWith('.js')), css = fs.readdirSync('tools').filter(f => f.endsWith('.css'));
  assert.deepEqual(js.map(f => f.slice(0, -3)), css.map(f => f.slice(0, -4)));
  for (const f of [...js, ...css]) assert.ok(linked.includes('tools/' + f), f + ' is never loaded');
  assert.ok(html.lastIndexOf('src="./tools/') < html.indexOf('\nboot().catch'));
});
test('nothing is fetched from a font website', () => {
  for (const f of linked) if (/\.(css|js)$/.test(f)) assert.ok(!/fonts\.(googleapis|gstatic)/.test(fs.readFileSync(D + f, 'utf8')), f);
  assert.ok(!/fonts\.(googleapis|gstatic)/.test(html));
});
