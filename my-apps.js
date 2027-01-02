/* Classroom OS: signing in with My apps, the class menu, and keeping a teacher's computers in step. Optional: signed out,
   nothing here runs and nothing is sent anywhere.

   Loaded before the main script. Store (index.html) asks owns()/get()/put() for every saved thing; the rest starts from
   boot(). How things are kept on this computer (all under cos_, beside the typed class, which is never touched):
     account                 who is signed in, their classes, and which is open (classId null = the typed class)
     @<teacher>:<class>:roster     names, from My apps
     @<teacher>:<class>:<tool>     { rev, dirty, n, data } with students as ids, never names (class-data.js)
     @<teacher>:<tool>             the same for the timetable, look and set-up
     @<teacher>:<class>:windows    which tools were open when they last left that class, and where (no names)
   Everything works from these copies. The server is told a moment later, and again until it answers. */
'use strict';
const MyApps = (() => {
  const { CLASS_KEYS, SERVER_KEYS, SHARED_KEYS, LOCAL_SETTINGS, mapStudents, merge, onlyFor, displayNames, toNames, toIds, guessMatches, sendable } = ClassData;
  const PRE = 'cos_', $ = (s, r = document) => r.querySelector(s);
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const student = () => new URLSearchParams(location.search).get('grid') === 'student';   // the front-of-room iPad: no sign-in, no sending
  const possible = () => /^https?:$/.test(location.protocol) && !window.storage;

  /* ---------- this computer's copies ---------- */
  const held = new Map();   // only what the browser refused to save (full, or a private window)
  const read = k => { if(held.has(k)) return JSON.parse(held.get(k)); try{ const v = localStorage.getItem(PRE + k); return v === null ? undefined : JSON.parse(v); }catch(x){ return undefined; } };
  const write = (k, v) => { const t = JSON.stringify(v); try{ localStorage.setItem(PRE + k, t); held.delete(k); }catch(x){ held.set(k, t); } };
  const drop = k => { held.delete(k); try{ localStorage.removeItem(PRE + k); }catch(x){ /* nothing there */ } };
  const all = start => { const out = [...held.keys()]; try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k.startsWith(PRE)) out.push(k.slice(PRE.length)); } }catch(x){ /* none */ } return [...new Set(out)].filter(k => k.startsWith(start)); };

  let A = read('account') || null;
  const keep = () => write('account', A);
  const cls = () => A && A.classId || null;
  const at = (key, c = cls()) => '@' + A.t + ':' + (c ? c + ':' : '') + key;
  /* The names as they are on the screen now. Another tab may have saved a newer list; what's typed here still means these. */
  let shown = { c:null, names:new Map() };
  const namesFor = c => shown.c === c ? shown.names : displayNames(roster(c).students);
  const roster = c => read(at('roster', c)) || { name:'', students:[], left:[] };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const print = v => { let h = 5381; const t = JSON.stringify(v); for(let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return t.length + '.' + h; };

  /* ---------- what Store asks ---------- */
  const owns = key => !!A && (SHARED_KEYS.includes(key) || (!!cls() && (key === 'students' || CLASS_KEYS.includes(key))));
  function get(key){
    if(SHARED_KEYS.includes(key)){ const d = read(at(key, null)); return !d || d.data == null ? undefined : key === 'settings' ? { ...d.data, ...d.local } : d.data; }
    const r = roster(cls());
    if(key === 'students') shown = { c:cls(), names:displayNames(r.students) };
    const names = namesFor(cls());
    if(key === 'students') return r.students.map(s => names.get(s.id));
    const d = read(at(key));
    return !d || d.data == null ? undefined : toNames(key, d.data, names);
  }
  /* The class and its names are looked up now, so switching class a moment later can't put this in the wrong one. */
  function put(key, val){
    if(key === 'students') return;   // the list belongs to My apps
    const shared = SHARED_KEYS.includes(key), k = at(key, shared ? null : cls()), d = read(k) || { rev:0, dirty:false, n:0, data:null };
    let data, local;
    if(shared){ data = key === 'settings' ? sendable(val) : val; if(key === 'settings') local = Object.fromEntries(LOCAL_SETTINGS.filter(x => x in val).map(x => [x, val[x]])); }
    else{ const r = roster(cls()); data = toIds(key, val, namesFor(cls())); if(d.data) data = merge(key, data, onlyFor(key, d.data, new Set(r.left))); }   // a child who left keeps their place
    data = JSON.parse(JSON.stringify(data));
    const moved = !same(data, d.data);
    if(!moved && (!local || same(local, d.local))) return;
    write(k, { ...d, data, ...(local ? { local } : {}), ...(moved ? { n:d.n + 1, dirty:key !== 'behavior' } : {}) });
    if(moved && key !== 'behavior') soon();
  }
  const firstBoard = () => { if(!cls()) return 'b1'; return 'b1-' + print(A.t + cls()).replace('.', ''); };   // two classes must not share one iPad link

  /* ---------- talking to the server ---------- */
  const WORDS = {
    offline:'No connection. Check the wifi and try again.', 'slow-down':'That was a lot at once. Wait a minute and try again.',
    'my-apps-down':'My apps isn’t answering. Try again in a minute.', 'no-class':'That class isn’t on your list any more.',
    'pick-one':'Tick at least one class.', 'account-removing':'This My apps account is being removed.', 'school-removing':'This school is being removed.',
    changed:'Something changed just now. Try again.', 'signed-out':'Sign in again first, from the class menu.', 'accounts-again':'Sign in again first, from the class menu.',
    'needs-class':'“Tap your name” needs a class from My apps. Pick one from the class menu first.', 'no-form':'That form has been deleted.', 'no-round':'Those answers have gone.',
    'bad-form':'Something in this form isn’t right. Check each question has words and choices.', 'too-many-forms':'You have as many forms as fit. Delete some you’ve finished with.', 'too-many-rounds':'You have as many sets of answers as fit. Delete some first.', full:'That’s as many answers as fit.',
  };
  class ApiError extends Error { constructor(code, data = {}){ super(code); this.code = code; this.data = data; this.words = WORDS[code] || 'That didn’t work. Try again.'; } }
  async function call(path, body = {}, opts = {}){
    let r, data;
    try{ r = await fetch('/api' + path, { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(body), signal:AbortSignal.timeout?.(20e3), ...opts }); if(opts.raw && r.ok) return r; data = await r.json(); }
    catch(x){ throw new ApiError('offline'); }
    if(!r.ok || data?.err) throw new ApiError(data?.err || 'failed', data);
    return data;
  }
  const again = x => x.code === 'signed-out' || x.code === 'accounts-again';
  const toSignIn = (more = '') => { flushNow(); location.href = '/api/accounts/start' + more; };

  let state = 'ok', timer = null, wait = 2000, busy = null, off = new Set();   // off: classes the server won't take saves for just now
  const say = s => { if(state !== s){ state = s; paint(); } };
  /* Everything of this teacher's still to send: [{ k, c, key }] */
  function unsent(){
    if(!A) return [];
    const start = '@' + A.t + ':';
    return all(start).map(k => { const p = k.slice(start.length).split(':'); return p.length === 2 ? { k, c:p[0], key:p[1] } : { k, c:null, key:p[0] }; })
      .filter(x => (x.c ? SERVER_KEYS : SHARED_KEYS).includes(x.key) && read(x.k)?.dirty);
  }
  const demo = () => { try{ return demoMode; }catch(x){ return false; } };
  function soon(ms = 1500){ if(student()) return; clearTimeout(timer); timer = setTimeout(() => flush(), ms); paint(); }
  function flush(){ return busy ||= send().finally(() => { busy = null; }); }
  async function send(){
    if(!A || student()) return;
    clearTimeout(timer);
    const who = A.t, clash = [];
    for(let go = 0; go < 4; go++){
      const list = unsent().filter(x => !off.has(x.c) && !clash.some(y => y.k === x.k));
      if(!list.length) break;
      say('saving');
      for(const x of list){
        const d = read(x.k); if(!d) continue;
        write(x.k, { ...d, sent:print(d.data) });
        const done = rev => { const now = read(x.k); if(now) write(x.k, { ...now, rev, dirty:now.n !== d.n }); };
        try{ done((await call('/t/save', { as:who, class:x.c, key:x.key, rev:d.rev, data:d.data })).rev); }
        catch(err){
          if(!A || A.t !== who) return;
          if(err.code === 'newer'){
            // our own last save, whose answer never arrived; or only the look of things, where the latest wins
            if((d.sent && d.sent === print(err.data.data)) || x.key === 'settings') { const now = read(x.k); write(x.k, { ...now, rev:err.data.rev }); }
            else clash.push({ ...x, rev:err.data.rev, data:err.data.data });
          }
          else if(err.code === 'no-class') off.add(x.c);
          else if(err.code === 'too-big'){ off.add(x.c); pushNote({ emoji:'⚠️', title:'Too big to send', msg:'This class’s ' + LABEL[x.key] + ' is saved on this computer, but is too big for your other computers.' }); }
          else if(again(err)){ say('again'); return; }
          else{ say('offline'); wait = Math.min(wait * 2, 120e3); timer = setTimeout(() => flush(), wait); return; }
        }
      }
    }
    wait = 2000; say('ok'); paint();
    if(clash.length) askClash(clash);
  }
  /* Leaving the page: send without waiting. It's sent again next time if this didn't get there. */
  function flushNow(){
    if(!A || student() || demo()) return;
    for(const x of unsent()){
      const d = read(x.k), body = JSON.stringify({ as:A.t, class:x.c, key:x.key, rev:d.rev, data:d.data });
      if(body.length > 60000) continue;
      write(x.k, { ...d, sent:print(d.data) });
      try{ fetch('/api/t/save', { method:'POST', keepalive:true, headers:{ 'content-type':'application/json' }, body }).catch(() => {}); }catch(x2){ /* next time */ }
    }
  }

  /* ---------- catching up with the server ---------- */
  let lastSync = 0;
  const knownClasses = () => [...new Set(all('@').map(k => k.split(':')).filter(p => p.length === 3).map(p => p[1]))];
  /* names: 'try' (only if it needs nothing from the teacher) or 'now' (they asked). Returns the server's answer. */
  async function sync(c = cls(), names = 'try'){
    const who = A.t, revs = (keys, cc) => Object.fromEntries(keys.map(k => [k, read(at(k, cc))?.rev || 0]));
    const have = c ? revs(SERVER_KEYS, c) : {}, shared = revs(SHARED_KEYS, null), known = knownClasses();
    const r = await call('/t/sync', { class:c, have, shared, known, names });
    if(!A || A.t !== who) return r;
    if(r.me.id !== who){ location.replace('/?in=1'); return r; }   // someone else has signed in on this computer
    lastSync = Date.now(); off.clear(); if(state !== 'saving') state = 'ok';
    const moved = new Set();
    Object.assign(A, about(r.me), { classes:r.classes }); keep();
    for(const id of r.gone) forgetClass(id, true);
    if(c && r.shut) forgetClass(c, r.shut === 'class-gone');
    if(c && r.class) takeRoster(c, r.class, moved);
    const take = (docs, sentRevs, cc) => { for(const [key, d] of Object.entries(docs)){
      const k = at(key, cc), mine = read(k);
      if(mine && (mine.dirty || mine.rev !== sentRevs[key])) continue;   // changed here meanwhile: sending it sorts that out
      if(!d.rev){ if(mine) write(k, { ...mine, rev:0, dirty:mine.data != null }); continue; }   // the server's copy was cleared: send ours
      write(k, { ...mine, rev:d.rev, dirty:false, n:(mine?.n || 0) + 1, data:d.data }); if(!mine || !same(mine.data, d.data)) moved.add(key);
    } };
    take(r.shared, shared, null);
    if(c && r.class) take(r.docs, have, c);
    if(c && c === cls() && !r.class){ await open(null); note(r.shut === 'class-gone' ? 'That class has been deleted in My apps.' : 'That class isn’t on your list any more.'); }
    else if(moved.size && (c === cls() || [...moved].some(k => SHARED_KEYS.includes(k)))) await show([...moved]);
    if(unsent().length) soon();
    paint();
    return r;
  }
  const about = me => ({ email:me.email, name:me.name, school:me.school?.name || null, canMake:me.canMake, myApps:me.myApps });
  function takeRoster(c, now, moved){
    const was = read(at('roster', c)), next = { name:now.name, yours:now.yours, students:now.students, left:now.left };
    if(!same(was, next)){ write(at('roster', c), next); moved.add('students'); }
    // a deleted child goes from every copy here too, behaviour notes included
    const ok = new Set([...now.students.map(s => s.id), ...now.left]);
    for(const key of CLASS_KEYS){
      const k = at(key, c), d = read(k); if(!d || d.data == null) continue;
      const data = mapStudents(key, d.data, id => ok.has(id) ? id : null);
      if(!same(data, d.data)){ write(k, { ...d, data }); moved.add(key); }
    }
    const forms = read('fl_forms');   // code-mode forms list the class too
    if(Array.isArray(forms) && forms.some(f => f.cls === c && (f.roster || []).some(s => s.sid && !ok.has(s.sid)))){
      const names = new Set();
      for(const f of forms) if(f.cls === c) f.roster = f.roster.filter(s => { if(!s.sid || ok.has(s.sid)) return true; names.add(f.id + '|' + s.name); return false; });
      write('fl_forms', forms); write('fl_resp', (read('fl_resp') || []).filter(x => !names.has(x.form_id + '|' + x.name)));
    }
  }
  /* everything: the class is deleted. Otherwise it's only off their list: names go, unsent work and behaviour notes wait. */
  function forgetClass(c, everything){
    for(const k of all(at('', c))){ const key = k.split(':').pop(); if(everything || (key !== 'behavior' && !read(k)?.dirty)) drop(k); }
    if(everything){
      const forms = read('fl_forms'), gone = new Set((forms || []).filter(f => f.cls === c).map(f => f.id));
      if(gone.size){ write('fl_forms', forms.filter(f => !gone.has(f.id))); write('fl_resp', (read('fl_resp') || []).filter(x => !gone.has(x.form_id))); }
    }
  }
  /* Behaviour notes for My apps classes, for the backup file: read them, or put them back. */
  function behaviour(put){
    if(!put) return Object.fromEntries(all('@').filter(k => k.endsWith(':behavior')).map(k => [k, read(k)]));
    for(const [k, v] of Object.entries(put)) if(/^@[^:]+:[^:]+:behavior$/.test(k)) write(k, v);
  }
  /* "Reset everything" */
  async function beforeWipe(){ if(!A) return true; await flush(); return !unsent().length || ask('Some changes haven’t been sent yet', 'Resetting now loses them, because this computer can’t reach the server.', 'Reset anyway', 'Cancel'); }
  async function wipe(){ if(A){ write('bye', true); try{ await call('/logout'); drop('bye'); }catch(x){ /* start() tries again */ } } for(const k of all('@')) drop(k); A = null; drop('account'); drop('match'); }
  /* Names off this computer. What hasn't been sent (ids only) and behaviour notes wait for them to come back. */
  function forgetTeacher(){
    if(!A) return;
    for(const k of all('@' + A.t + ':')) if(!k.endsWith(':behavior') && !read(k)?.dirty) drop(k);
    A = null; drop('account');
  }

  /* ---------- showing a class ---------- */
  const EVERY = ['names', 'groups', 'queue', 'points', 'behavior', 'grid', 'jobs', 'seating', 'settings'];
  let on = cls();   // the class the windows are showing
  async function show(keys, windows){
    if(demo()) return;   // they'll see it when they leave the sample
    await loadSaved();
    if(on !== cls()){ on = cls(); classChanged(); }   // only a real switch puts a form's QR away
    if(windows) showWindows(windows);
    applyTheme(); renderDock(); renderSchedule();
    const ids = keys ? new Set(keys.flatMap(k => HIST.map[k]?.apps || (k === 'settings' ? ['settings'] : []))) : null;
    refreshOpen(ids ? [...ids] : [...EVERY, 'activity']);
    HIST.init();   // undo must not bring back another class, or a child who has gone
    paint();
  }
  /* byHand: they picked it in the class menu, so the windows follow their tick there. Any other way in leaves them alone. */
  async function open(c, byHand){
    if(!A) return;
    if(demo()) await exitDemo();
    const was = cls(), cached = !c || !!read(at('roster', c));
    flush();   // the class they're leaving
    if(!cached){ paint('Opening…'); let r; try{ r = await sync(c); }catch(x){ paint(); if(again(x)) return toSignIn(); note(x.words); return; } if(!r.class){ paint(); note(WORDS['no-class']); return; } }
    if(!A) return;
    let windows;
    if(byHand){ write(at('windows', was), captureSession()); if(!keepsWindows()) windows = read(at('windows', c)) || []; }
    const cleared = windows && !windows.length && Object.keys(openWindows).length;
    A.classId = c; if(c) A.last = c; keep();
    await show(null, windows);
    if(cleared) note(`${c ? roster(c).name : 'Your typed class'} has no windows of its own yet. Open what you need, and they’ll be here next time.`);
    if(cached) sync().then(offer, x => { if(again(x)) say('again'); });
    else offer();
    if(was !== c) hideMenu();
  }

  /* ---------- signing in and out ---------- */
  /* First answer after signing in: r is a sync() answer. Their set-up comes from the server, or starts from this computer's. */
  async function arrive(r){
    if(A && A.t !== r.me.id) forgetTeacher();
    A = { t:r.me.id, classId:null, last:A?.last || null, ...about(r.me), classes:r.classes };
    const mine = read('settings') || {}, local = Object.fromEntries(LOCAL_SETTINGS.filter(k => k in mine).map(k => [k, mine[k]]));
    for(const key of SHARED_KEYS){
      const k = at(key, null), d = read(k), s = r.shared[key], raw = read(key);
      if(d?.dirty) continue;
      if(s?.rev) write(k, { rev:s.rev, dirty:false, n:1, data:s.data, ...(key === 'settings' ? { local:d?.local || local } : {}) });
      else if(!d && raw != null) write(k, { rev:0, dirty:true, n:1, data:key === 'settings' ? sendable(raw) : raw, ...(key === 'settings' ? { local } : {}) });
    }
    for(const id of r.gone) forgetClass(id, true);
    keep(); write('seen', true); say('ok'); $('#setup-nudge')?.remove();
  }
  async function landed(wanted){
    let r;
    try{ r = await call('/t/sync', { class:null, shared:{}, known:knownClasses() }); }
    catch(x){ note(again(x) ? 'The sign-in didn’t finish. Try again.' : x.words); return; }
    await arrive(r); await show();
    const ids = r.classes.map(c => c.id), first = ids.includes(wanted) ? wanted : ids.includes(A.last) ? A.last : ids[0];
    if(!ids.length || (!r.me.chosen && ids.length > 1 && !wanted)) return picker();
    await open(first);
    flush();
  }
  /* Called once, at the end of boot(). */
  async function start(){
    if(!possible() || student()){ return; }
    const q = new URLSearchParams(location.search), back = q.get('signin'), wanted = q.get('class'), arrived = q.has('in') || !!wanted;
    if(back || arrived){ for(const k of ['in', 'class', 'signin']) q.delete(k); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
    chip();
    if(read('bye')) try{ await call('/logout'); drop('bye'); }catch(x){ /* next time */ }   // signed out with no internet
    if(back) note({ paused:'Classroom OS is paused for your school. Ask your school’s My apps admin.', down:'My apps isn’t answering. Try again in a minute.' }[back] || 'The sign-in didn’t finish. Try again.');
    if(arrived) await landed(wanted);
    else if(A){ await flush(); if(state !== 'again') sync().then(offer, x => { if(again(x)) say('again'); else if(x.code === 'offline') say('offline'); }); }
    addEventListener('focus', catchUp);
    addEventListener('online', () => { wait = 2000; if(A) flush().then(catchUp); });
    document.addEventListener('visibilitychange', () => { if(document.hidden) flush(); else catchUp(); });
    addEventListener('pagehide', flushNow);
    addEventListener('storage', x => otherTab(x.key));
  }
  const catchUp = () => { if(A && !document.hidden && Date.now() - lastSync > 60e3){ lastSync = Date.now(); flush().then(() => { if(state !== 'again') return sync(); }).catch(x => { if(again(x)) say('again'); }); } };
  /* Another tab here (or the pretend iPad view) changed something. */
  let tabT = null; const tabKeys = new Set();
  function otherTab(key){
    if(key === PRE + 'account'){ const next = read('account') || null; if((next?.t || null) !== (A?.t || null)) location.reload(); return; }
    if(!A || !key?.startsWith(PRE + '@' + A.t + ':')) return;
    const p = key.slice(PRE.length).split(':'); if(p.at(-1) === 'windows') return;   // where another tab's windows were
    if(p.length === 3 && p[1] !== cls()) return;
    tabKeys.add(p.pop() === 'roster' ? 'students' : key.split(':').pop());
    clearTimeout(tabT); tabT = setTimeout(() => {
      const keys = [...tabKeys].filter(k => { tabKeys.delete(k); const m = HIST.map[k]; return !m || !same(m.get(), get(k)); });
      if(keys.length) show(keys); if(unsent().length) soon();
    }, 400);
  }
  async function signOut(){
    hideMenu(); paint('Signing out…');
    await flush();
    const left = unsent().length;
    if(left && !(await ask('Some changes haven’t been sent yet', `This computer can’t reach the server${state === 'again' ? ' without a fresh sign-in' : ''}, so your other computers don’t have the latest. If you sign out now, those changes wait on this computer (without any names) and are sent next time you sign in here.`, 'Sign out anyway', 'Stay signed in'))){ paint(); return; }
    write('bye', true);
    try{ await call('/logout'); drop('bye'); }catch(x){ /* start() tries again when there's internet */ }
    if(demo()) await exitDemo();
    forgetTeacher(); state = 'ok';
    await show();
    note('You’re signed out, and your class lists are off this computer.');
  }

  /* ---------- the look ---------- */
  const LABEL = { points:'points', seating:'seating', jobassign:'jobs', grid:'task boards', schedule:'timetable', subjects:'subject cards', sched_tpl:'day templates', terms:'term dates', weekplan:'week plans', jobs:'job list', activities:'morning activities', settings:'settings' };
  function modal(html, cls = ''){
    const ov = document.createElement('div'); ov.className = 'modal-overlay';
    ov.innerHTML = `<div class="modal ma-modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(ov); return ov;
  }
  /* true = yes. Closing it any other way is no. */
  const ask = (title, text, yes, no) => new Promise(res => {
    const ov = modal(`<div class="modal-head">${e(title)}</div><div class="modal-body"><p>${e(text)}</p></div><div class="modal-foot"><button class="btn ghost" data-no>${e(no)}</button><span class="ma-grow"></span><button class="btn primary" data-yes>${e(yes)}</button></div>`);
    const end = v => { ov.remove(); res(v); };
    $('[data-yes]', ov).onclick = () => end(true); $('[data-no]', ov).onclick = () => end(false);
  });
  function note(text){
    document.getElementById('ma-note')?.remove();
    const b = document.createElement('div'); b.id = 'ma-note'; b.className = 'ma-bar'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${e(text)}</span><button class="nudge-x" title="Close" aria-label="Close">✕</button>`;
    $('#bars').appendChild(b); const t = setTimeout(() => b.remove(), 9000);
    $('.nudge-x', b).onclick = () => { clearTimeout(t); b.remove(); };
  }
  /* The button in the top bar: "Sign in", or the class that's open. */
  function chip(){
    if($('#cls-chip') || !$('#topbar')) return;
    const b = document.createElement('button'); b.id = 'cls-chip'; b.type = 'button'; b.setAttribute('aria-haspopup', 'true');
    b.onclick = () => { $('#cls-menu') ? hideMenu() : menu(); };
    $('#topbar').appendChild(b); paint();
  }
  const SAY = { ok:'✓ Saved', saving:'Saving…', offline:'Not connected. Saved on this computer, and sent when you’re back online.', again:'Sign in again to keep your computers in step.' };
  function paint(busyWith){
    const b = $('#cls-chip'); if(!b) return;
    const waiting = A && unsent().length, s = state === 'ok' && waiting ? 'saving' : state;
    b.className = A ? 'on ' + s : ''; b.title = A ? SAY[s] : 'Use your classes from My apps';
    b.innerHTML = busyWith ? e(busyWith) : A ? `<span class="ma-name">${e(cls() ? roster(cls()).name : 'Typed class')}</span><i aria-hidden="true"></i>${I('down')}` : 'Sign in';
    deskGreeting();
    const m = $('#cls-menu [data-state]'); if(m) m.textContent = SAY[s];
    const bar = $('#ma-again');
    if(state === 'again' && A && !bar){
      const x = document.createElement('div'); x.id = 'ma-again'; x.className = 'ma-bar';
      x.innerHTML = '<span>Sign in again to keep your computers in step. Everything is still saving on this one.</span><button class="btn sm primary">Sign in</button><button class="nudge-x" title="Later" aria-label="Later">✕</button>';
      $('#bars').appendChild(x); $('.btn', x).onclick = () => toSignIn(); $('.nudge-x', x).onclick = () => { x.hidden = true; };
    }else if(state !== 'again') bar?.remove();
  }
  const typed = () => (read('students') || []).length;
  const keepsWindows = () => SETTINGS.keepWindows !== false;
  const windowsHint = () => keepsWindows() ? 'The same windows stay open and show the new class.' : 'Each class opens the windows it had last time.';
  function hideMenu(){ $('#cls-menu')?.remove(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc27, true); }
  const outside = x => { if(!x.target.closest('#cls-menu,#cls-chip')) hideMenu(); };
  const esc27 = x => { if(x.key === 'Escape'){ x.stopPropagation(); hideMenu(); $('#cls-chip')?.focus(); } };
  function menu(){
    openTray(true);
    const m = document.createElement('div'); m.id = 'cls-menu';
    const foot = '<div class="ma-foot"><a href="/privacy" target="_blank" rel="noopener">Privacy</a><a class="ma-pill" href="https://robmakes.app" target="_blank" rel="noopener" aria-label="Made by RedNut"><img src="./rednut-pill.svg" alt="made by rednut"></a></div>';
    const item = (act, label, extra = '') => `<button class="ma-item" data-act="${act}" ${extra}>${label}</button>`;
    m.innerHTML = !A
      ? `<p><b>Use your classes from My apps</b></p><p class="hint">Sign in once and your class lists are here, the same as in the other robmakes apps. Points, seating, jobs and forms follow you to your other computers. Behaviour notes stay on this one.</p>
         <button class="btn primary ma-wide" data-act="in">Sign in with My apps</button><p class="hint">Rather not? Typed names keep working, only on this computer.</p>${foot}`
      : `<div class="ma-list">${A.classes.map(c => item('open', `<span class="ma-tick">${c.id === cls() ? I('tick') : ''}</span><span class="ma-name">${e(c.name)}</span>`, `data-id="${e(c.id)}" ${c.id === cls() ? 'aria-current="true"' : ''}`)).join('')}
         ${typed() || !cls() ? item('typed', `<span class="ma-tick">${cls() ? '' : I('tick')}</span><span class="ma-name">Typed class <small>this computer only</small></span>`) : ''}</div>
         ${A.classes.length + (typed() || !cls() ? 1 : 0) > 1 ? `<label class="ma-keep"><input type="checkbox" data-keep ${keepsWindows() ? 'checked' : ''}><span>Keep my windows open when I switch class<small data-keep-hint>${windowsHint()}</small></span></label>` : ''}
         ${state === 'again' ? item('in', 'Sign in again') : ''}<div class="ma-sec">${A.canMake ? item('new', I('plus')+'Make a new class') : ''}${cls() ? item('names', I('again')+'Check for name changes') : ''}${cls() && typed() ? item('bring', I('names')+'Bring over my typed class…') : ''}${item('manage', I('groups')+'Manage classes…')}</div>
         <div class="ma-sec"><p class="hint"><b>${e(A.name)}</b>${A.school ? ' · ' + e(A.school) : ''}<br><span data-state></span></p>
         ${item('copy', I('backup')+'Save a copy of everything')}${item('apps', I('quarters')+'All my apps')}${item('out', I('back')+'Sign out')}</div>${foot}`;
    document.body.appendChild(m);
    const r = $('#cls-chip').getBoundingClientRect(), w = m.offsetWidth;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    if(r.top > innerHeight / 2){ m.style.bottom = innerHeight - r.top + 17 + 'px'; m.style.maxHeight = r.top - 27 + 'px'; }   // the shelf is at the bottom, except on a phone
    else{ m.style.top = r.bottom + 8 + 'px'; m.style.maxHeight = innerHeight - r.bottom - 20 + 'px'; }
    const tick = $('[data-keep]', m); if(tick) tick.onchange = () => { SETTINGS.keepWindows = tick.checked; saveSettings(); $('[data-keep-hint]', m).textContent = windowsHint(); };
    m.onclick = async x => {
      const b = x.target.closest('[data-act]'); if(!b) return;
      const act = b.dataset.act; hideMenu();
      if(act === 'in') toSignIn();
      if(act === 'open' && b.dataset.id !== cls()) open(b.dataset.id, true);
      if(act === 'typed' && cls()) open(null, true);
      if(act === 'new') toSignIn('?new=class');
      if(act === 'names') checkNames();
      if(act === 'bring') bring();
      if(act === 'manage') picker();
      if(act === 'copy') copy();
      if(act === 'apps') window.open(A.myApps, '_blank', 'noopener');
      if(act === 'out') signOut();
    };
    paint(); document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', esc27, true);
  }
  async function checkNames(){
    paint('Checking…');
    try{ await flush(); const was = JSON.stringify(roster(cls())); const r = await sync(cls(), 'now'); if(r.class) note(JSON.stringify(roster(cls())) === was ? 'The class list is up to date.' : 'Class list updated.'); }
    catch(x){ if(again(x)) return toSignIn(); note(x.words); }
    paint();
  }
  async function copy(){
    try{ await flush(); const r = await call('/t/export', {}, { raw:true }), a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'classroom-os-copy.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); note('Saved to your Downloads. Behaviour notes aren’t in it: they’re only on this computer.'); }
    catch(x){ if(again(x)) return say('again'); note(x.words); }
  }
  /* Where the typed editors used to be, for a class from My apps. */
  function editStudents(){
    const ov = modal(`<div class="modal-head">${e(roster(cls()).name)}: class list</div><div class="modal-body"><p>This class comes from My apps, so its names are changed there, once, for every app.</p><p class="hint">When you’ve made a change, come back and tap <b>Check for name changes</b>.</p><label class="tool-toggle"><input type="checkbox" data-az ${SETTINGS.studentSort === 'az' ? 'checked' : ''}> Show class lists A to Z</label></div>
      <div class="modal-foot"><button class="btn ghost" data-x>Close</button><span class="ma-grow"></span><button class="btn" data-check>Check for name changes</button><button class="btn primary" data-go>Open My apps</button></div>`);
    $('[data-az]', ov).onchange = x => { SETTINGS.studentSort = x.target.checked ? 'az' : 'custom'; saveSettings(); refreshOpen(EVERY); };
    $('[data-x]', ov).onclick = () => ov.remove(); $('[data-check]', ov).onclick = () => { ov.remove(); checkNames(); }; $('[data-go]', ov).onclick = () => window.open(A.myApps, '_blank', 'noopener');
  }

  /* ---------- "Which classes do you teach?" ---------- */
  const COLOURS = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e84393'];
  const year = l => !l.length ? 'No year level' : l.map((n, i) => n ? (i ? n : 'Grade ' + n) : 'Prep').join('/');
  const order = l => l.length ? l[0] * 20 + l.length : 999;
  let away = [];   // names of classes that only open in another app: shown in the picker, never in a report
  async function picker(){
    let p, why2; paint('Opening…');
    try{ [p, why2] = await Promise.all([call('/t/picker'), import('./missing.js').catch(() => null)]); }catch(x){ paint(); if(again(x)) return toSignIn(); note(x.words); return; }
    paint(); away = (p.elsewhere || []).map(c => c.name);
    const on = new Set(p.classes.filter(c => c.picked).map(c => c.id)), big = p.classes.length >= 8; let mine = false, q = '';
    const why = !p.school ? 'Your classes from My apps.' : p.school.plan !== 'school' ? `Your Classroom OS classes. Sharing with other teachers at ${p.school.name} comes with the School plan.`
      : `Every class at ${p.school.name}. ${p.canMake ? 'You’re a super admin, so you can make classes too.' : 'Your super admin makes the classes; you tick yours.'}`;
    const ov = modal(`<div class="modal-head">Which classes do you teach?${p.canMake && p.classes.length ? '<button class="btn sm ma-right" data-new>＋ New class</button>' : ''}</div>
      <div class="modal-body">${big ? '<div class="ma-find"><input class="field" type="search" data-q placeholder="Find a class or teacher" aria-label="Find a class or teacher"><button class="btn sm" data-mine aria-pressed="false">Just mine</button><button class="btn sm" data-clear>Clear</button></div>' : ''}
      <p class="hint" data-why>${e(p.classes.length ? why : p.canMake ? 'No classes here yet. Make your first one: it takes a minute.' + (p.school?.plan === 'school' ? '' : ' On the free plan a class belongs to the app it was made in, so classes from your other apps aren’t listed.') : 'No classes yet. Your school’s super admin makes them in My apps.')}</p><div data-list></div><div data-away></div></div>
      <div class="modal-foot"><b data-n></b><span class="ma-err" role="alert" data-err></span><span class="ma-grow"></span><button class="btn ghost" data-x>${p.classes.length ? 'Cancel' : 'Not now'}</button>${p.classes.length ? '<button class="btn primary" data-done>Done</button>' : p.canMake ? '<button class="btn primary" data-new>＋ Make a class</button>' : ''}</div>`, 'ma-picker');
    $('[data-x]', ov).onclick = () => { ov.remove(); if(!cls() && A.classes.length && !typed()) open(A.classes[0].id); };
    /* "Why isn't my class here?": the message every app shares. With nothing to list it takes the place of the words and the button here. */
    const box = why2?.missing(p, { accountsUrl:A.myApps, onMake:() => toSignIn('?new=class'), btn:'btn primary', btn2:'btn', base:'./app-icons/' });
    if(box){ $('[data-away]', ov).append(box); if(!p.classes.length){ $('[data-why]', ov).remove(); $('.modal-foot [data-new]', ov)?.remove(); } }
    $('[data-new]', ov)?.addEventListener('click', () => toSignIn('?new=class'));
    if(!p.classes.length) return;
    const count = () => { $('[data-n]', ov).textContent = on.size + ' ticked'; $('[data-done]', ov).disabled = !on.size; };
    const draw = () => {
      const groups = new Map();
      p.classes.filter(c => (!mine || c.yours) && `${c.name} ${c.owner || ''} ${year(c.levels)}`.toLowerCase().includes(q))
        .sort((a, b) => order(a.levels) - order(b.levels) || b.yours - a.yours || a.name.localeCompare(b.name, undefined, { numeric:true }))
        .forEach(c => { const g = year(c.levels); if(!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
      $('[data-list]', ov).innerHTML = [...groups].map(([g, l]) => `<h3>${e(g)}</h3><div class="ma-opts">${l.map(c => `<button class="ma-opt" data-id="${e(c.id)}" aria-pressed="${on.has(c.id)}" style="--c:${COLOURS[(c.levels[0] ?? 6) % 7]}"><i aria-hidden="true">✓</i><span><b>${e(c.name)}</b>${c.yours && p.school ? '<em>Yours</em>' : ''}${c.isNew && !on.has(c.id) ? '<em class="new">New</em>' : ''}<small>${c.students} student${c.students === 1 ? '' : 's'}${c.owner && !c.yours ? ' · ' + e(c.owner) : ''}</small></span></button>`).join('')}</div>`).join('') || '<p class="hint">No class matches that.</p>';
      count();
    };
    $('[data-list]', ov).onclick = x => { const b = x.target.closest('[data-id]'); if(!b) return; const id = b.dataset.id, now = !on.has(id); now ? on.add(id) : on.delete(id); b.setAttribute('aria-pressed', now); $('.new', b)?.remove(); count(); };
    $('[data-q]', ov)?.addEventListener('input', x => { q = x.target.value.trim().toLowerCase(); draw(); });
    $('[data-mine]', ov)?.addEventListener('click', x => { mine = !mine; x.target.textContent = mine ? 'Show all' : 'Just mine'; x.target.setAttribute('aria-pressed', mine); draw(); });
    $('[data-clear]', ov)?.addEventListener('click', () => { on.clear(); draw(); });
    $('[data-done]', ov).onclick = async x => {
      x.target.disabled = true;
      try{ await flush(); A.classes = (await call('/t/picks', { ids:[...on] })).classes; keep(); ov.remove(); }
      catch(err){ if(again(err)) return toSignIn(); $('[data-err]', ov).textContent = err.words; x.target.disabled = false; return; }
      const ids = A.classes.map(c => c.id);
      if(!cls() || !ids.includes(cls())) await open(ids.includes(A.last) ? A.last : ids[0]); else paint();
    };
    draw();
  }

  /* ---------- the class they'd already typed ---------- */
  const lists = () => { const c = cls(); return { names:[...new Set((read('students') || []).map(String))], kids:roster(c).students, shown:displayNames(roster(c).students) }; };
  function offer(){
    if(!cls() || demo() || $('.modal-overlay') || read('match')?.done) return;
    const c = cls(), { names, kids } = lists();
    if(!names.length || !kids.length || (A.notThis || []).includes(c) || CLASS_KEYS.some(k => read(at(k, c))?.data != null)) return;
    const some = names.slice(0, 3).join(', '), ov = modal(`<div class="modal-head">Is this the class you’d already typed in?</div><div class="modal-body"><p>This computer has a typed class of ${names.length}: ${e(some)}${names.length > 3 ? '…' : ''}</p><p>If it’s <b>${e(roster(c).name)}</b>, its points, seating, jobs, task boards and behaviour notes can come across.</p></div>
      <div class="modal-foot"><button class="btn ghost" data-never>Don’t ask again</button><span class="ma-grow"></span><button class="btn" data-no>No, a different class</button><button class="btn primary" data-yes>Yes, bring it over</button></div>`);
    $('[data-never]', ov).onclick = () => { write('match', { done:true }); ov.remove(); };
    $('[data-no]', ov).onclick = () => { A.notThis = [...(A.notThis || []), c]; keep(); ov.remove(); };
    $('[data-yes]', ov).onclick = () => { ov.remove(); bring(); };
  }
  function bring(){
    const c = cls(), { names, kids, shown } = lists(), guess = guessMatches(names, kids), pick = { ...guess };
    const ov = modal(`<div class="modal-head">Match the names</div><div class="modal-body"><p class="hint">Check each one is the same child. Anyone left as “Not in this class” stays only in your typed class, which isn’t changed.</p><div class="ma-match">${names.map((n, i) => `<label><span>${e(n)}</span><select class="field" data-i="${i}"><option value="">Not in this class</option>${kids.map(k => `<option value="${e(k.id)}">${e(k.first + (k.initial ? ' ' + k.initial : ''))}</option>`).join('')}</select></label>`).join('')}</div></div>
      <div class="modal-foot"><b data-n></b><span class="ma-grow"></span><button class="btn ghost" data-x>Cancel</button><button class="btn primary" data-go>Bring it over</button></div>`, 'ma-picker');
    const boxes = [...ov.querySelectorAll('select')];
    const draw = () => {
      const used = new Set(Object.values(pick).filter(Boolean));
      boxes.forEach(b => { const mine = pick[names[b.dataset.i]]; b.value = mine; b.closest('label').classList.toggle('none', !mine); [...b.options].forEach(o => { o.disabled = !!o.value && o.value !== mine && used.has(o.value); }); });
      $('[data-n]', ov).textContent = `${used.size} of ${names.length} matched`; $('[data-go]', ov).disabled = !used.size;
    };
    boxes.forEach(b => { b.onchange = () => { pick[names[b.dataset.i]] = b.value; draw(); }; }); draw();
    $('[data-x]', ov).onclick = () => ov.remove();
    $('[data-go]', ov).onclick = async () => {
      if(cls() !== c) return ov.remove();
      const has = CLASS_KEYS.some(k => read(at(k, c))?.data != null);
      if(has && !(await ask('Replace what’s in ' + roster(c).name + '?', 'This class already has its own points, seating, jobs or behaviour notes. Bringing over the typed class replaces them, and can’t be undone.', 'Replace them', 'Cancel'))) return;
      const low = new Map(names.map(n => [n.toLowerCase(), pick[n]])), find = n => pick[n] || low.get(String(n).toLowerCase()) || null;
      for(const key of CLASS_KEYS){
        const raw = read(key); if(raw == null) continue;
        const k = at(key, c), d = read(k) || { rev:0, n:0 }, data = mapStudents(key, raw, find);
        write(k, { ...d, data, n:d.n + 1, dirty:key !== 'behavior' });
      }
      write('match', { done:true }); ov.remove(); await show(); soon(200);
      note(`Done. ${roster(c).name} has your points, seating and jobs.`);
    };
  }

  /* ---------- the same thing changed on two computers ---------- */
  let asking = false;
  async function askClash(clash){
    if(asking) return; asking = true;
    const where = [...new Set(clash.map(x => x.c ? A.classes.find(c => c.id === x.c)?.name || 'a class' : 'your set-up'))].join(' and '), what = [...new Set(clash.map(x => LABEL[x.key]))].join(', ');
    const mine = await ask('Changed on two computers', `The ${what} for ${where} changed on another computer as well as this one, and only one can be kept.`, 'Keep what’s on this screen', 'Use the other computer’s');
    asking = false; if(!A) return;
    for(const x of clash){ const d = read(x.k); if(!d) continue; write(x.k, mine ? { ...d, rev:x.rev, dirty:true } : { ...d, rev:x.rev, dirty:false, n:d.n + 1, data:x.data }); }
    if(!mine) await show(clash.filter(x => !x.c || x.c === cls()).map(x => x.key));
    soon(100);
  }

  /* Every name this page knows, for taking out of problem reports. */
  function hidden(){
    if(!A) return [];
    const out = [A.name, A.email, A.school, ...A.classes.map(c => c.name), ...away];
    for(const k of all('@' + A.t + ':').filter(k => k.endsWith(':roster'))){ const r = read(k); out.push(r.name, ...r.students.flatMap(s => [s.first + ' ' + s.initial, s.first]), ...displayNames(r.students).values()); }
    return out.filter(Boolean);
  }
  /* Forms live only on the server (worker/forms.js): nothing about them is kept here. */
  async function forms(what, body){
    try{ return await call('/t/forms/' + what, { ...body, as:A?.t }); }
    catch(x){ if(again(x)) say('again'); throw x; }
  }

  return { owns, get, put, start, possible, inClass:() => !!cls(), signedIn:() => !!A, className:() => cls() ? roster(cls()).name : '', editStudents, checkNames, signIn:() => toSignIn(), signOut, forgetTeacher, hidden, behaviour, beforeWipe, wipe, classId:cls, names:() => cls() ? new Map(displayNames(roster(cls()).students)) : new Map(), forms, firstBoard, menu };
})();
