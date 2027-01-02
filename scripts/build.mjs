/* Copies the site into .deploy/ with its version stamped (AppReporter's data-version and the service worker's VERSION,
   so teachers get the "Reload to update" bar). Used by scripts/deploy.mjs and the tests. */
import fs from 'node:fs';

const FILES = ['index.html', 'class-data.js', 'my-apps.js', 'my-apps.css', 'missing.js', 'missing.css', 'front.js', 'front.css', 'theme.css', 'look.js', 'base.css', 'privacy.html', 'answer.html', 'answer.js', 'answer.css', 'qrcode.js', 'rednut-pill.svg', 'app-reporter.js', 'service-worker.js', 'manifest.json', '_headers',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon-180.png', 'favicon.ico'];

export function build(version){
  fs.rmSync('.deploy', { recursive: true, force: true });
  fs.mkdirSync('.deploy');
  for (const f of FILES) fs.copyFileSync(f, '.deploy/' + f);
  for (const dir of ['tools', 'fonts', 'app-icons']) if (fs.existsSync(dir)) fs.cpSync(dir, '.deploy/' + dir, { recursive: true });   // one .js and .css per tool
  fs.cpSync('front', '.deploy/front', { recursive: true });   // the front page's pictures and film
  const stamp = (file, from, to) => {
    const p = '.deploy/' + file, s = fs.readFileSync(p, 'utf8');
    if (!s.includes(from)) throw new Error(`Can't stamp ${file}: "${from}" not found.`);
    fs.writeFileSync(p, s.replace(from, to));
  };
  stamp('index.html', 'id="app-reporter" data-version="0-dev"', `id="app-reporter" data-version="${version}"`);
  stamp('answer.html', 'data-version="0-dev"', `data-version="${version}"`);
  stamp('service-worker.js', "const VERSION = '0-dev';", `const VERSION = '${version}';`);
}
