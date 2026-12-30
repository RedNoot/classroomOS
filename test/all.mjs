/* Every test, side by side: each has its own apps on its own ports, so nothing is shared but the built site.
   Forms waits for server: three pairs of apps at once swamps the computer. */
import { spawn } from 'node:child_process';
import { build } from '../scripts/build.mjs';
build('0-test');
const run = (name, args) => new Promise(done => {
  const p = spawn(process.execPath, args, { env:{ ...process.env, PAIR:'', NO_BUILD:'1' } }); let out = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => { console.log(`\n== ${name}: ${code ? 'FAILED' : 'passed'}\n` + (code ? out.slice(-6000) : out.split('\n').filter(l => /✓|pass \d|fail \d/.test(l)).join('\n'))); done(code); });
});
const codes = await Promise.all([run('unit', ['--test', 'test/class-data.test.mjs', 'test/groups.test.mjs', 'test/files.test.mjs']).then(async c => await run('offline', ['test/offline.mjs']) || c), run('server', ['test/server.mjs']).then(async c => await run('forms', ['test/forms-server.mjs']) || c), run('browser', ['test/browser.mjs'])]);
process.exit(codes.some(Boolean) ? 1 : 0);
