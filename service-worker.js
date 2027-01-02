/* Classroom OS service worker: lets the app open with no internet once it has been opened online.
 *
 * - The page itself is fetched fresh whenever the network answers (network first), so a deploy shows up on the
 *   next reload; the cached copy is only for when the school's internet is down.
 * - The PDF reader comes from a CDN with its version number in the address, so it is kept once fetched (cache first).
 * - A new service worker waits until the teacher taps "Reload to update" (the page posts SKIP_WAITING); it never
 *   takes over mid-lesson, and clients.claim() is left out on purpose: the page reloads when a worker takes control.
 * - AppReporter (relay.robmakes.app) and anything else is never touched.
 * - The server's answers (/api/) are never kept here: they can hold student names. The privacy page and the student's
 *   page for a form (/answer) aren't either, or they would be stored as the app's own page.
 * The front page's pictures and film (/front/) aren't kept either: only a new computer shows them, and it is online.
 * Teacher data lives in localStorage / IndexedDB, which this never touches.
 * npm run deploy stamps VERSION with <commits>-<sha>, which also makes the browser see a new worker.
 */
const VERSION = '0-dev';
const CACHE = 'classroomos-' + VERSION;
// one .js and one .css per tool, in tools/
const TOOLS = ['schedule', 'slides', 'timer', 'noise', 'task', 'spinner', 'names', 'groups', 'queue', 'jobs', 'points', 'behavior', 'pomodoro', 'countdown', 'activity', 'reminders', 'grid', 'forms', 'dice', 'scoreboard', 'settle', 'cork', 'seating', 'settings'];
const CORE = ['./', './theme.css', './look.js', './base.css', './fonts/bricolage.woff2', './fonts/opendyslexic-400.woff2', './fonts/opendyslexic-700.woff2', ...TOOLS.flatMap(t => [`./tools/${t}.js`, `./tools/${t}.css`]), './class-data.js', './qrcode.js', './my-apps.js', './my-apps.css', './missing.js', './missing.css', './front.js', './front.css', './rednut-pill.svg', './app-reporter.js', './manifest.json', './icon.svg', './icon-192.png', './apple-touch-icon-180.png', './favicon.ico'];
const CDN = 'https://cdnjs.cloudflare.com/';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('classroomos-') && k !== CACHE).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/privacy') || url.pathname.startsWith('/answer') || url.pathname.startsWith('/front/')) return;
    event.respondWith(fresh(req, req.mode === 'navigate' ? './' : req));
  } else if (req.url.startsWith(CDN)) {
    event.respondWith(kept(req));
  }
});

// Network first: store what the network gives, fall back to the stored copy when offline.
async function fresh(req, key) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(key, res.clone()).catch(() => {});
    return res;
  } catch (e) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw e;
  }
}

// Cache first, for addresses whose content never changes.
async function kept(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone()).catch(() => {});
  return res;
}
