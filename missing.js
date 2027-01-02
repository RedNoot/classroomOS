/* "Why isn't my class here?" The one message every school app shows when a teacher's class is missing from its class
   list. Rob's pick C + E (2027-01-02): a little picture of which app the class is in, then straight to making one.
   Copied from D:\robmakes-site\missing by missing/sync.mjs. Don't edit it in the app.

   missing(answer, opts) returns an element to put under the class list, or null when nothing needs saying.
   answer: what Accounts' GET /api/app/classes said, passed on by the app's server:
     classes    the list this app shows
     elsewhere  [{ name, app: { id, name } | null, why: 'free' | 'owner-only' }] (an older Accounts doesn't send it)
     appOff     their paid school has this app switched off
     canMake    false = only the school's super admin makes classes
   opts: accountsUrl; onMake (starts "make a class" for this app); btn and btn2 (the app's own button classes),
     btnStyle and btn2Style (for an app that styles its buttons inline: { background: '…', padding: '10px 22px' });
     makeReport and passReport (data-report names); base (where the icons are served).
   Class names are shown here, so the app must add elsewhere's names to what its crash reports blank out. */
const ME = {"id":"classroomos","name":"classroomOS"};
const ICONS = {"wordshake":"wordshake.svg","factlings":"factlings.svg","bookbooth":"bookbooth.svg","taskgrid":"taskgrid.svg","classroomos":"classroomos.svg","round-robins":"round-robins.svg","roundrobins":"round-robins.svg","sepep":"sepep.svg","carnival":"carnival.svg","pe-mat":"pe-mat.svg","pemat":"pe-mat.svg"};

const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k != null)); return n; };
const list = a => (a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const an = name => (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name;

/** The words, and which buttons go with them: { title, text, make, passes, myApps, show } (show = the class to draw). */
export function missingWords({ classes = [], elsewhere, appOff, canMake } = {}) {
  const make = canMake !== false, away = Array.isArray(elsewhere) ? elsewhere : [], has = classes.length > 0;
  if (appOff) return { title: `Your school has ${ME.name} turned off.`, text: 'A super admin at your school can turn it on in My apps.', myApps: true };
  const free = away.filter(c => c.why === 'free'), others = away.filter(c => c.why !== 'free'), set = free.length ? free : others;
  if (set.length) {
    const one = set.length === 1, c = set[0], it = one ? 'it' : 'them', names = list(set.map(x => x.name));
    if (free.length) return {
      title: !one ? `${names} are in other apps.` : c.app ? `${c.name} is ${an(c.app.name)} class.` : `${c.name} doesn't open in ${ME.name} yet.`,
      text: `On the Free plan, a class opens in one app. ${make ? `Make ${one ? 'it' : 'one'} here too, or get a pass` : 'Get a pass'} to open ${it} everywhere.`,
      make, passes: true, show: c, count: away.length,
    };
    return {
      title: !one ? `${names} are classes someone shared with you.` : c.app ? `${c.name} is ${an(c.app.name)} class someone shared with you.` : `${c.name} is a class someone shared with you.`,
      text: `A School plan would open ${it} in ${ME.name} too.${make ? ' Or make your own class here.' : ''}`,
      make, show: c, count: away.length,
    };
  }
  if (has) return null;
  if (!make) return { title: 'No classes here yet.', text: "Your school's super admin makes the classes. Ask them to add yours, and it will show up here." };
  return { title: `You don't have any ${elsewhere ? '' : ME.name + ' '}classes yet.`, first: true, make,
    text: `Make your first one. It takes about a minute.${elsewhere ? '' : ' A class you made in another app may only open there.'}` };
}

function picture(c, base) {
  const app = (id, name, off) => el('span', 'mc-app' + (off ? ' mc-off' : ''), ICONS[id] ? Object.assign(new Image(44, 44), { src: base + ICONS[id], alt: '' }) : null, el('span', '', name));
  const svg = `<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M100 0V20H50V40" /><path class="mc-dash" d="M104 20H150V40" /></svg>`;
  const lines = el('span', 'mc-lines'); lines.innerHTML = svg;     // fixed text: no names go through innerHTML
  const pic = el('div', 'mc-pic', el('b', 'mc-class', c.name), lines, el('span', 'mc-apps', app(c.app.id, c.app.name), app(ME.id, ME.name, true)));
  pic.setAttribute('role', 'img');
  pic.dataset.report = 'missing-picture';   // crash reports log this for a tap, not the label below with the class's name
  pic.setAttribute('aria-label', `${c.name} is joined to ${c.app.name}, and not to ${ME.name}`);
  return pic;
}

export function missing(answer, { accountsUrl, onMake, btn = '', btn2 = '', btnStyle, btn2Style, makeReport = 'missing-make-class', passReport = 'missing-see-passes', base = '/app-icons/' } = {}) {
  const w = missingWords(answer);
  if (!w) return null;
  const buttons = el('div', 'mc-btns');
  if (w.make && onMake) {
    const b = el('button', btn, w.first ? 'Make my first class' : 'Make a class here');
    b.type = 'button'; Object.assign(b.style, btnStyle); b.dataset.report = makeReport; b.addEventListener('click', onMake); buttons.append(b);
  }
  if ((w.passes || w.myApps) && accountsUrl) {
    const a = el('a', btn2, w.passes ? 'See the passes' : 'Open My apps');
    Object.assign(a.style, btn2Style); a.href = accountsUrl + (w.passes ? '/#support' : '/'); a.target = '_blank'; a.rel = 'noopener'; a.dataset.report = w.passes ? passReport : 'missing-open-my-apps'; buttons.append(a);
  }
  const inside = [w.show?.app ? picture(w.show, base) : null, el('p', 'mc-title', el('b', '', w.title)), el('p', '', w.text), buttons.childNodes.length ? buttons : null];
  if (!answer.classes?.length) return el('div', 'mc', ...inside);
  const n = w.count;      // the list has classes in it, so this stays folded up underneath
  return el('details', 'mc', el('summary', '', w.myApps ? 'Missing a class?' : `Missing a class? ${n === 1 ? '1 is in another app' : n + ' are in other apps'}`), ...inside);
}
