/* npm run deploy: publish Classroom OS to https://classroomos.robmakes.app. The live version is <commits>-<sha>.
   Refuses uncommitted changes. Only when Rob asks: a class may be using it on the projector. */
import { execSync } from 'node:child_process';
import { build } from './build.mjs';

const sh = cmd => execSync(cmd, { encoding: 'utf8' }).trim();
if (sh('git status --porcelain')) { console.error('Commit first: the live version is named after a commit.'); process.exit(1); }
const version = sh('git rev-list --count HEAD') + '-' + sh('git rev-parse --short=7 HEAD');

execSync('npm run test:unit', { stdio: 'inherit' });
build(version);
execSync(`npx wrangler deploy --var APP_VERSION:${version}`, { stdio: 'inherit' });
console.log('\nLive as version ' + version + ' at https://classroomos.robmakes.app');
