/* Classroom OS: the only code that knows where a student hides inside the saved tools.

   The tools keep students by NAME (points, seats, jobs, task boards, behaviour log). For a class from My apps the saved
   copy, here and on the server, keeps them by My apps' ID instead. So a rename needs no changes at all, two Avas never
   swap points, and a deleted student can be found and removed everywhere.

   Pure: no page, no storage. Loaded by index.html as a normal script, and imported by the Worker and the tests for
   globalThis.ClassData. Add a tool that remembers a student and it must be added to mapStudents() AND merge(). */
(function(){
'use strict';
const SEP = '\u0000';                       // between the student and the step number in a task board's notes
const CLASS_KEYS = ['points', 'seating', 'jobassign', 'grid', 'behavior'];   // one of each per class
const SERVER_KEYS = ['points', 'seating', 'jobassign', 'grid'];              // the behaviour log stays on the computer
/* One of each per teacher: the timetable, the look and the tool set-up. No student data belongs in these. Reminders, the
   cork board, spinner, notes and scoreboard are free typing (a name could be in them), so they stay on the computer. */
const SHARED_KEYS = ['settings', 'schedule', 'subjects', 'sched_tpl', 'terms', 'weekplan', 'jobs', 'activities'];
/* Belong to this computer, or are secret: never sent. */
const LOCAL_SETTINGS = ['sbUrl', 'sbKey', 'formPage', 'gridPage', 'bkMode', 'bkLast', 'browserNotify', 'soundVolume'];

const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
const arr = v => Array.isArray(v) ? v : [];
const num = v => Number.isFinite(v) ? v : 0;
const str = (v, max) => String(v ?? '').slice(0, max);
const own = Object.prototype.hasOwnProperty;
const has = (o, k) => own.call(o, k);
const bare = () => Object.create(null);     // so a student or job called "constructor" is only a name

function pairs(list, fn){
  const seen = new Set(), out = [];
  for(const p of arr(list)){
    if(!Array.isArray(p) || p.length !== 2) continue;
    const a = fn(p[0]), b = fn(p[1]);
    if(!a || !b || a === b) continue;
    const k = [a, b].sort().join(SEP);
    if(!seen.has(k)){ seen.add(k); out.push([a, b]); }
  }
  return out;
}

/* Rebuilds one saved tool with every student put through fn(student) → the new name or id, or null to leave them out.
   Two students turning into one (a joined copy) are added together. Only known fields are kept.
   keyFn / keyOut are for seating preferences, whose keys are lower-case names. */
function mapStudents(key, v, fn, keyFn = fn, keyOut = x => x){
  const f = s => (typeof s === 'string' && s) ? (fn(s) || null) : null;
  if(key === 'points'){
    const o = obj(v), students = bare();
    for(const [k, n] of Object.entries(obj(o.students))){ const to = f(k); if(to) students[to] = num(students[to]) + num(n); }
    const goal = Number.isInteger(o.goal) && o.goal >= 1 && o.goal <= 1000 ? { goal:o.goal } : {};   // only there once a teacher has set one
    return { mode:o.mode === 'student' ? 'student' : str(o.mode || 'class', 20), class:num(o.class), students:{ ...students }, ...goal };
  }
  if(key === 'seating'){
    const o = obj(v), sat = new Set(), prefs = bare();
    const seats = arr(o.seats).filter(s => s && typeof s === 'object').map(s => {
      let who = f(s.student) || '';
      if(who && sat.has(who)) who = '';
      if(who) sat.add(who);
      return { id:s.id, x:num(s.x), y:num(s.y), student:who };
    });
    for(const [k, picks] of Object.entries(obj(o.prefs))){
      const to = keyFn(k); if(!to) continue;
      const seen = new Set([to]), mine = arr(picks).map(p => { const n = f(p); if(!n || seen.has(n)) return ''; seen.add(n); return n; });
      if(mine.some(Boolean) && !prefs[keyOut(to)]) prefs[keyOut(to)] = mine;
    }
    return { seats, pairs:pairs(o.pairs, f), apartPairs:pairs(o.apartPairs, f), prefs:{ ...prefs } };
  }
  if(key === 'jobassign'){
    const out = bare();
    for(const [job, who] of Object.entries(obj(v))) out[job] = f(who) || '';
    return { ...out };
  }
  if(key === 'grid'){
    if(!v || typeof v !== 'object') return null;
    return { active:v.active, boards:arr(v.boards).filter(b => b && typeof b === 'object' && b.id).map(b => {
      const status = bare(), notes = bare();
      for(const [k, n] of Object.entries(obj(b.status))){ const to = f(k); if(to) status[to] = Math.max(num(status[to]), num(n)); }
      for(const [k, text] of Object.entries(obj(b.notes))){
        const i = k.lastIndexOf(SEP), to = i > 0 && f(k.slice(0, i));
        if(!to || typeof text !== 'string') continue;
        const at = to + k.slice(i);
        notes[at] = notes[at] && notes[at] !== text ? notes[at] + ' / ' + text : text;
      }
      return { id:str(b.id, 60), name:str(b.name || 'Board', 80), stages:arr(b.stages).filter(s => s && typeof s === 'object').map(s => ({ emoji:str(s.emoji, 16), label:str(s.label, 120) })), status:{ ...status }, notes:{ ...notes } };
    }) };
  }
  if(key === 'behavior') return arr(v).filter(x => x && typeof x === 'object').map(x => ({ ...x, name:f(x.name) })).filter(x => x.name);
  throw new Error('Not a class tool: ' + key);
}

/* base, plus what `extra` holds for its students. Used to keep the place of a student who has left (they may come back),
   and when two copies of a class are joined. Where both have something, base wins, but points add up. */
function merge(key, base, extra){
  const id = x => x, b = mapStudents(key, base, id), e = mapStudents(key, extra, id);
  if(key === 'points'){
    for(const [k, n] of Object.entries(e.students)) b.students[k] = num(has(b.students, k) ? b.students[k] : 0) + n;
    return { ...e, ...b, class:b.class + e.class };
  }
  if(key === 'seating'){
    const sat = new Set(b.seats.map(s => s.student).filter(Boolean));
    for(const s of e.seats) if(s.student && !sat.has(s.student)){
      const same = b.seats.find(x => x.id === s.id);
      if(same && !same.student){ same.student = s.student; sat.add(s.student); }
    }
    return { seats:b.seats.length ? b.seats : e.seats, pairs:pairs([...b.pairs, ...e.pairs], id), apartPairs:pairs([...b.apartPairs, ...e.apartPairs], id), prefs:{ ...e.prefs, ...b.prefs } };
  }
  if(key === 'jobassign'){ const out = { ...e, ...b }; for(const j of Object.keys(e)) if(!out[j]) out[j] = e[j]; return out; }
  if(key === 'grid'){
    if(!b || !e) return b || e;
    const boards = b.boards.map(x => { const o = e.boards.find(y => y.id === x.id); return o ? { ...x, status:{ ...o.status, ...x.status }, notes:{ ...o.notes, ...x.notes } } : x; });
    return { active:b.active, boards };
  }
  return [...b, ...e.filter(x => !b.some(y => y.id === x.id))];
}
/* For joining two copies of a class: like merge, and the other copy's task boards come too. */
function joinCopies(key, base, extra){
  const out = merge(key, base, extra);
  if(key === 'grid' && out && extra?.boards) for(const x of mapStudents(key, extra, s => s).boards) if(!out.boards.some(y => y.id === x.id)) out.boards.push(x);
  return out;
}
/* Only what is held for students who have left: `left` is a Set of ids. */
function onlyFor(key, v, left){
  const o = mapStudents(key, v, id => left.has(id) ? id : null);
  if(key === 'points'){ o.class = 0; delete o.goal; }
  if(key === 'jobassign') for(const j of Object.keys(o)) if(!o[j]) delete o[j];
  return o;
}

/* ---------- names on the screen ----------
   First name only. If first names match, their initial too, and then more letters of it until they differ (My apps keeps
   as many letters as it takes to tell two students apart). students: [{ id, first, initial }] → Map(id → name). */
function displayNames(students){
  const low = s => s.toLocaleLowerCase('en-AU'), byFirst = new Map(), out = new Map(), used = new Set();
  const list = students.map(s => ({ id:String(s.id), first:String(s.first || 'Student').trim(), initial:String(s.initial || '').trim() })).sort((a, b) => a.id < b.id ? -1 : 1);
  for(const s of list){ const k = low(s.first); byFirst.set(k, [...(byFirst.get(k) || []), s]); }
  for(const s of list){
    const others = byFirst.get(low(s.first)).filter(o => o !== s);
    let name = s.first;
    if(others.length && s.initial){
      let n = 1;
      while(n < s.initial.length && others.some(o => low(o.initial).startsWith(low(s.initial.slice(0, n))))) n++;
      name = s.first + ' ' + s.initial.slice(0, n).trim();
    }
    let final = name;
    for(let i = 2; used.has(low(final)); i++) final = name + ' ' + i;
    used.add(low(final)); out.set(s.id, final);
  }
  return out;
}
/* names: Map(id → name on the screen) */
function toNames(key, v, names){ return mapStudents(key, v, id => names.get(id), undefined, n => n.toLowerCase()); }
function toIds(key, v, names){
  const exact = new Map(), lower = new Map();
  for(const [id, n] of names){ exact.set(n, id); lower.set(n.toLowerCase(), id); }
  const find = n => exact.get(n) || lower.get(String(n).toLowerCase());
  return mapStudents(key, v, find, find);
}

/* ---------- "is this the same child?" ----------
   A first guess for a typed list: only where exactly one student fits and nobody else typed fits them. → { typed: id or '' } */
function guessMatches(typed, students){
  const norm = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N} '-]/gu, '').replace(/\s+/g, ' ').trim();
  const fits = (t, s) => {
    const n = norm(t), first = norm(s.first), ini = norm(s.initial || '');
    if(n === first) return true;
    if(!n.startsWith(first + ' ')) return false;
    const rest = n.slice(first.length + 1).split(' ').pop();
    return !ini || rest.startsWith(ini) || ini.startsWith(rest);
  };
  const out = bare(), all = typed.map(t => ({ t, ids:students.filter(s => fits(t, s)).map(s => s.id) }));
  for(const a of all) out[a.t] = a.ids.length === 1 && all.filter(o => o.ids.includes(a.ids[0])).length === 1 ? a.ids[0] : '';
  return { ...out };
}

const sendable = s => { const o = { ...obj(s) }; for(const k of LOCAL_SETTINGS) delete o[k]; return o; };

globalThis.ClassData = { CLASS_KEYS, SERVER_KEYS, SHARED_KEYS, LOCAL_SETTINGS, mapStudents, merge, joinCopies, onlyFor, displayNames, toNames, toIds, guessMatches, sendable };
})();
