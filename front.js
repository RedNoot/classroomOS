/* The front page this app shows at its own address when nobody is signed in: words, pictures, buttons.
   Made by D:\robmakes-site\front\sync.mjs from the shared words. Change it there and run the script; never edit this copy.

   front({
     hide:     what to hide while it shows, e.g. '#bar, #main'
     student, teacher, open, extra:  what each button does: '/an/address', or a function, or { href | onclick, label, small, attrs }
     notice:   a message (text or an element) above the buttons
     dev:      an element under the buttons (local sign-in for tests)
     after:    an element at the end of the overview
   })
   closeFront() takes it away and brings the app back. Safe to call any time. */
const A = {
  "id": "classroomos",
  "name": "classroomOS",
  "line": "Timers, name picker, groups and a noise meter for the projector.",
  "tag": "For teachers",
  "about": "One page for your projector with the classroom tools you use all day: timers, name picker, groups, seating, points and a noise meter. No account needed. Names stay on your computer unless you sign in.",
  "cost": "Free. No account needed.",
  "look": "wall",
  "ground": "#EEF5FC",
  "wall": [
    "main.jpg",
    "co-timer.jpg",
    "co-spinner.jpg",
    "co-score.jpg"
  ],
  "shots": [
    [
      "co-timer.jpg",
      "A timer the whole room can read."
    ],
    [
      "co-spinner.jpg",
      "Spin to pick a name."
    ],
    [
      "co-score.jpg",
      "Tap a team to score."
    ]
  ],
  "base": "/front/",
  "privacy": "/privacy"
};

let shown = null;
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k != null && k !== false)); return n; };
const src = f => A.base + f;
const pic = (f, cls, lazy) => { const n = el('img', cls); n.alt = ''; if (lazy) n.loading = 'lazy'; n.src = src(f); return n; };
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const slide = n => n.scrollIntoView?.({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });

/* name: which button it is. Only the ones on the first screen carry data-fp (what tests look for); the same ones further down don't. */
function button(does, cls, label, small, name) {
  if (!does) return null;
  const d = typeof does === 'string' ? { href: does } : typeof does === 'function' ? { onclick: does } : does;
  const n = el(d.href ? 'a' : 'button', cls, d.label || label), s = d.small === undefined ? small : d.small;
  if (d.href) n.href = d.href; else n.type = 'button';
  if (s) n.append(el('small', '', s));
  if (d.onclick) n.addEventListener('click', d.onclick);
  if (name) { n.setAttribute('data-fp', name); for (const [k, v] of Object.entries(d.attrs || {})) n.setAttribute(k, v); }
  return n;
}
function buttons(o, first) {
  const id = n => first ? n : '', kids = !!o.student;
  return [
    button(o.student, 'fp-b fp-lead', ...(A.student || []), id('student')),
    button(o.open, 'fp-b fp-lead', 'Start now', 'No account needed', id('open')),
    button(o.teacher, kids || o.open ? 'fp-b' : 'fp-b fp-lead', kids ? 'Teacher sign in' : 'Sign in with My apps', '', id('teacher')),
  ];
}

export function front(o) {
  closeFront();
  const root = el('div', 'fp fp-' + A.look), html = document.documentElement;
  const h1 = el('h1', '', A.name); h1.tabIndex = -1;
  const line = el('p', 'fp-pr', A.line), who = el('span', 'fp-who', A.tag);
  const see = el('button', 'fp-see', 'Find out more'); see.type = 'button'; see.setAttribute('data-fp', 'see');
  const slot = el('div', 'fp-note'); slot.setAttribute('role', 'status'); slot.hidden = true;
  const notice = what => { slot.replaceChildren(...(what ? [what] : [])); slot.hidden = !what; };
  const act = el('div', 'fp-act', ...buttons(o, true), button(o.extra, 'fp-x', A.extra, '', 'extra'), see);
  const icon = pic(A.look === 'quiet' ? 'icon-moving.svg' : 'icon.svg', 'fp-ic');
  const txt = A.look === 'quiet' ? el('div', 'fp-txt', icon, h1, line, who, slot, act, o.dev && el('div', 'fp-dev', o.dev))
    : el('div', 'fp-txt', el('div', 'fp-row', icon, h1), line, who, slot, act, o.dev && el('div', 'fp-dev', o.dev));
  const first = el('section', 'fp-first');
  if (A.look === 'wall') {
    const wall = el('div', 'fp-w', ...[0, 1, 2].map(k => el('div', '', ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => pic(A.wall[(i + k) % A.wall.length])))));
    const art = el('div', 'fp-art', wall); art.setAttribute('aria-hidden', 'true'); first.append(art);
  }
  first.append(txt);

  const h2 = el('h2', '', `What ${A.name} does`); h2.tabIndex = -1;
  const film = el('video', 'fp-film');
  Object.assign(film, { muted: true, loop: true, playsInline: true, controls: true, preload: 'none' });
  film.setAttribute('playsinline', ''); film.setAttribute('muted', ''); film.setAttribute('aria-label', `A short film of ${A.name}, with no sound`);
  const pics = el('div', 'fp-pics', ...A.shots.map(([f, says]) => el('figure', '', pic(f, '', true), el('figcaption', '', says))));
  const up = el('button', 'fp-x', 'Back to the top'); up.type = 'button';
  const story = el('section', 'fp-story', h2, el('p', 'fp-ab', A.about), film, pics, el('p', 'fp-cost', A.cost), el('div', 'fp-act', ...buttons(o, false), up), o.after && el('div', 'fp-more', o.after));
  see.addEventListener('click', () => { slide(story); h2.focus({ preventScroll: true }); });
  up.addEventListener('click', () => { slide(root); h1.focus({ preventScroll: true }); });

  // The film's picture loads as you get near it, and it plays (silently) the first time it's on screen.
  const ready = () => { film.poster = src('film.jpg'); film.src = src('film.mp4'); };
  let near, seen;
  if (typeof IntersectionObserver === 'function') {
    near = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { near.disconnect(); ready(); } }, { rootMargin: '600px' }); near.observe(film);
    seen = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { seen.disconnect(); if (!calm()) film.play()?.catch(() => {}); } }, { threshold: .6 }); seen.observe(film);
  } else ready();

  const privacy = el('a', 'fp-x', 'Privacy'); privacy.href = A.privacy;
  const pill = el('a', '', pic('pill.svg')); pill.href = 'https://robmakes.app'; pill.target = '_blank'; pill.rel = 'noopener'; pill.firstChild.alt = 'Made by RedNut';
  root.append(el('main', '', first, story), el('footer', 'fp-foot', privacy, pill));
  notice(o.notice);

  const hidden = o.hide ? [...document.querySelectorAll(o.hide)] : [];
  hidden.forEach(n => n.setAttribute('data-fp-hid', ''));
  html.classList.add('fp-on');
  const bar = document.querySelector('meta[name="theme-color"]'), was = bar?.content;
  if (bar) bar.content = A.ground;
  document.body.append(root);
  globalThis.scrollTo?.(0, 0);

  const me = shown = () => {
    if (shown !== me) return;
    shown = null; near?.disconnect(); seen?.disconnect(); film.pause?.(); root.remove();
    hidden.forEach(n => n.removeAttribute('data-fp-hid')); html.classList.remove('fp-on'); if (bar) bar.content = was;
  };
  return { close: me, notice, slot, act, root };
}
export function closeFront() { shown?.(); }
