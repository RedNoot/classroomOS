/* Makes a playable copy of the real app for Rob to try before a deploy: node scripts/playable.mjs [folder]
   It opens in the sample class with 28 pretend students, part-way through a pretend Tuesday, and saves nothing.
   Left out: crash reports, dev notes, the service worker, the weather and signing in (it talks to no server).
   Publish the folder as it is. The app's own files are copied untouched; only index.html gets the changes below. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2] || path.join(root, '.deploy-play'));
const at = f => path.join(root, f);
fs.rmSync(out, { recursive:true, force:true }); fs.mkdirSync(out, { recursive:true });
for(const f of ['class-data.js', 'my-apps.js', 'my-apps.css', 'front.css', 'theme.css', 'look.js', 'base.css', 'icon.svg']) fs.copyFileSync(at(f), path.join(out, f));
for(const d of ['tools', 'fonts']) fs.cpSync(at(d), path.join(out, d), { recursive:true, filter:f => !f.endsWith('.txt') });

let html = fs.readFileSync(at('index.html'), 'utf8');
const swap = (from, to, what) => { const n = html.split(from).length - 1; if(n !== 1) throw new Error(`${what}: expected one match in index.html, found ${n}`); html = html.replace(from, () => to); };
const cut = (re, what) => { const n = (html.match(re) || []).length; if(!n) throw new Error(`${what}: not found in index.html`); html = html.replace(re, ''); };
cut(/<script[^>]*app-reporter\.js[^>]*><\/script>\n?/g, 'AppReporter');
cut(/<script[^>]*devnotes\.js[^>]*><\/script>\n?/g, 'DevNotes');
cut(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n?|<link rel="icon"[^>]*favicon[^>]*>\n?/g, 'install icons');

/* Runs before anything of the app's. */
const before = () => {
  // A pretend Tuesday, two minutes before Reading turns into Lunch.
  const Real = Date, t = new Real(); t.setDate(t.getDate() + (2 - t.getDay())); t.setHours(12, 28, 0, 0);
  const shift = t.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a){ a.length ? super(...a) : super(Real.now() + shift); } static now(){ return Real.now() + shift; } };
  // Pop-up questions don't work inside a published page: say what was asked, and carry on as if the answer was yes.
  const say = m => { try{ toast({ emoji:'💬', title:String(m).split('\n')[0] }); }catch(e){} };
  window.alert = say; window.confirm = m => { say(m); return true; }; window.prompt = (m, d = '') => { say(m); return d; };
  // No server, no weather.
  const real = window.fetch; window.fetch = (u, o) => /^(data|blob):/.test(String(u?.url || u)) ? real(u, o) : Promise.reject(new TypeError('Failed to fetch'));
  try{ Object.defineProperty(navigator, 'serviceWorker', { value:{ register:() => new Promise(() => {}), addEventListener(){}, controller:null } }); }catch(e){}
  // The microphone is blocked here too, so Noise listens to a pretend class: quiet, then chatty, then too loud, and round again.
  const listen = async () => {
    const ac = new (window.AudioContext || window.webkitAudioContext)(), buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), gain = ac.createGain(), to = ac.createMediaStreamDestination(); src.buffer = buf; src.loop = true; src.connect(gain).connect(to); src.start();
    const began = performance.now(), beat = setInterval(() => { const s = (performance.now() - began) / 1000 % 24, base = s < 8 ? .015 : s < 16 ? .12 : .5; gain.gain.value = base * (.7 + Math.random() * .6); }, 180);
    const track = to.stream.getAudioTracks()[0], stop = track.stop.bind(track); track.stop = () => { clearInterval(beat); stop(); ac.close(); };
    return to.stream;
  };
  try{ Object.defineProperty(navigator, 'mediaDevices', { value:{ getUserMedia:listen } }); }catch(e){}
  // Signing in, and links to the app's own pages, only work in the real thing.
  addEventListener('click', e => { const a = e.target.closest?.('#cls-chip, a[href^="/"]'); if(a){ e.preventDefault(); e.stopImmediatePropagation(); toast({ emoji:'👋', title:'That part only works in the real app' }); } }, true);
};

/* Runs once the app has started. */
const after = async () => {
  for(let i = 0; i < 200 && !globalThis.__bootDone; i++) await new Promise(r => setTimeout(r, 50));
  // The page this sits in may write its own light or dark mark over the app's colours.
  new MutationObserver(() => { if(!THEMES[document.documentElement.dataset.theme] && document.documentElement.dataset.theme !== SETTINGS.theme) applyTheme(); }).observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] });
  const more = ['Persephone-Rose', 'Uma', 'Vihaan', 'Willow', 'Xander', 'Yusuf', 'Mackenzie', 'Bartholomew']; while(DEMO_STUDENTS.length < 28) DEMO_STUDENTS.push(more.shift());
  const sample = demoData; demoData = () => {
    const d = sample(), days = d.schedule.days; days[0] = days[6] = days[2].map(x => ({ ...x }));
    const sat = new Set(d.seating.seats.map(s => s.student)), spare = d.students.filter(n => !sat.has(n)), last = Math.max(...d.seating.seats.map(s => s.y)), id = Math.max(...d.seating.seats.map(s => s.id));
    spare.forEach((student, i) => d.seating.seats.push({ id:id + 1 + i, x:26 + (i % 5) * 118, y:last + 88 * (1 + Math.floor(i / 5)), student }));
    return d;
  };
  await startDemo(); endTour(); document.getElementById('demo-bar')?.remove(); document.body.classList.remove('has-demo-bar');
  Object.values(openWindows).forEach(w => w.querySelector('.win-btn.close')?.click());
  if(innerWidth > 700) openApp('timer'); openApp('names'); autoSnap(); window.__playReady = true;
};
// Straight to the board: no front page or first-run questions, and nothing kept from an earlier visit.
swap('async function openFront(){', 'async function openFront(){ return;', 'the front page');
swap("localStorage.removeItem(k); LS_OK=true;", "localStorage.removeItem(k); LS_OK=false;", 'where things are saved');
const tag = f => `<script>(${f})();</script>\n`;
swap('<title>Classroom OS</title>', '<title>Classroom OS: try the new look</title>\n<meta name="claude:search" content="A working copy of Classroom OS, a classroom screen for teachers, with a pretend class of 28. Open tools such as the name picker, timer, seating plan and noise meter in a colourful cut-paper look. Nothing is saved.">\n' + tag(before), 'title');
if(!html.trimEnd().endsWith('</script>') && !html.includes('</body>')) throw new Error('The end of index.html has changed');
html = html.includes('</body>') ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, () => tag(after) + '</body>') : html.trimEnd() + '\n' + tag(after);
fs.writeFileSync(path.join(out, 'index.html'), html);
const files = fs.readdirSync(out, { recursive:true, withFileTypes:true }).filter(f => f.isFile());
console.log(`${files.length} files in ${out}`);
