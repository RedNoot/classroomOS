/* npm run deploy: publish Classroom OS to https://classroomos.robmakes.app (Cloudflare, static files only).
   Copies the site into .deploy/ with the live version stamped as <commits>-<sha> (AppReporter's data-version and
   the service worker's VERSION, so teachers get the "Reload to update" bar), then runs wrangler deploy.
   Refuses uncommitted changes. Only when Rob asks: a class may be using it on the projector. */
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const sh = cmd => execSync(cmd, { encoding: 'utf8' }).trim();
if (sh('git status --porcelain')) { console.error('Commit first: the live version is named after a commit.'); process.exit(1); }
const version = sh('git rev-list --count HEAD') + '-' + sh('git rev-parse --short=7 HEAD');

const FILES = ['index.html', 'app-reporter.js', 'service-worker.js', 'manifest.json', '_headers',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon-180.png', 'favicon.ico'];
fs.rmSync('.deploy', { recursive: true, force: true });
fs.mkdirSync('.deploy');
for (const f of FILES) fs.copyFileSync(f, '.deploy/' + f);

const stamp = (file, from, to) => {
  const p = '.deploy/' + file, s = fs.readFileSync(p, 'utf8');
  if (!s.includes(from)) { console.error(`Can't stamp ${file}: "${from}" not found.`); process.exit(1); }
  fs.writeFileSync(p, s.replace(from, to));
};
stamp('index.html', 'id="app-reporter" data-version="0-dev"', `id="app-reporter" data-version="${version}"`);
stamp('service-worker.js', "const VERSION = '0-dev';", `const VERSION = '${version}';`);

execSync('npx wrangler deploy', { stdio: 'inherit' });
console.log('\nLive as version ' + version + ' at https://classroomos.robmakes.app');
