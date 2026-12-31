/* ============================================================
   SUBJECT LIBRARY — the "velcro cards"
   ============================================================ */
/* opts.draggable=false: just a label. opts.onTap: also a button (dragging doesn't work by finger everywhere). */
function makeSubjChip(subj, opts){
  opts=opts||{};
  const el=document.createElement('div'); el.className='subj-chip'; el.dataset.sid=subj.id;
  el.style.setProperty('--sc', subj.color||'var(--soft)');
  const nLinks=(subj.links||[]).filter(l=>l&&l.url).length;
  el.innerHTML=`<span class="subj-emoji">${esc(subj.emoji||'📌')}</span><span class="subj-name">${esc(subj.name)}</span>`
    + (nLinks?`<span class="subj-links" title="${nLinks} link${nLinks>1?'s':''} come${nLinks>1?'':'s'} with this subject">${I('link')}${nLinks}</span>`:'');
  if(opts.onTap) tapChip(el,()=>opts.onTap(subj));
  if(opts.draggable!==false) el.draggable=true;
  if(opts.draggable!==false){
    el.addEventListener('dragstart',e=>{ e.dataTransfer.setData('text/subject', subj.id);
      e.dataTransfer.effectAllowed='copy'; el.classList.add('dragging'); });
    el.addEventListener('dragend',()=>el.classList.remove('dragging'));
  }
  return el;
}
function tapChip(el, fn){ el.tabIndex=0; el.setAttribute('role','button'); el.onclick=fn; el.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); fn(); } }; }
/* every card, and "Empty it" at the end; onTap gets the subject, or '__clear' */
function subjChips(onTap){
  const clear=document.createElement('div'); clear.className='subj-chip subj-clear'; clear.draggable=true; clear.innerHTML=`${I('x')}<span class="subj-name">Empty it</span>`;
  clear.addEventListener('dragstart',e=>{ e.dataTransfer.setData('text/subject','__clear'); e.dataTransfer.effectAllowed='copy'; });
  tapChip(clear,()=>onTap('__clear'));
  return [...SUBJECTS.map(s=>makeSubjChip(s,{onTap})), clear];
}
/* wire any element as a drop target for a subject card */
function makeSubjDrop(el, onDrop){
  el.addEventListener('dragover',e=>{ if(![...e.dataTransfer.types].includes('text/subject'))return;
    e.preventDefault(); e.dataTransfer.dropEffect='copy'; el.classList.add('subj-over'); });
  el.addEventListener('dragleave',()=>el.classList.remove('subj-over'));
  el.addEventListener('drop',e=>{ const id=e.dataTransfer.getData('text/subject'); if(!id)return;
    e.preventDefault(); e.stopPropagation(); el.classList.remove('subj-over');
    if(id==='__clear'){ onDrop('__clear'); return; }
    const s=subjById(id); if(s) onDrop(s); });
}
/* The colour a session is drawn in: its subject card's, or the card with the same name. */
function sessColor(s){
  const n=(s.label||'').trim().toLowerCase();
  return (subjById(s.subjId)||SUBJECTS.find(x=>n&&(x.name||'').toLowerCase()===n)||{}).color||'';
}
/* A dialog of this tool: its own colour, a close button, Esc and a tap outside close it. `close` may refuse by returning false. */
function schedDialog(cls, icon, title, inner, onClose){
  const ov=document.createElement('div'); ov.className='modal-overlay tt-over'; ov.dataset.c=''; ov.style.setProperty('--c','var(--schedule)');
  ov.innerHTML=`<div class="modal tt ${cls}" role="dialog" aria-label="${title}" tabindex="-1">
    <div class="modal-head">${tile(icon,';--c:var(--schedule)')}<h2>${title}</h2><span class="tt-headgap"></span><button class="x" data-close title="Close" aria-label="Close"></button></div>${inner}</div>`;
  const back=document.activeElement;
  const close=()=>{ if(onClose&&onClose()===false) return; done(); };
  const done=()=>{ document.removeEventListener('keydown',key,true); closeEmojiPop(); ov.remove(); if(back?.isConnected) back.focus({preventScroll:true}); };
  const key=e=>{
    if([...document.querySelectorAll('.modal-overlay')].at(-1)!==ov) return;
    if(e.key==='Escape'){ e.stopPropagation(); e.preventDefault(); if(_emojiPop) closeEmojiPop(); else close(); }
    else if(ov.onUndo&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)){ e.stopPropagation(); e.preventDefault(); ov.onUndo(); }
  };
  document.addEventListener('keydown',key,true);
  ov.addEventListener('pointerdown',e=>{ if(e.target===ov) close(); });
  document.body.appendChild(ov);
  ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
  ov.done=done; ov.querySelector('.modal').focus({preventScroll:true});
  return ov;
}
function openSubjectsEditor(onDone){
  if(!document.querySelector('.tt-plan')) pinSchedule(true);   // the day list stays out, so a card can be dragged straight onto today
  const save=()=>Store.set('subjects', SUBJECTS);
  const ov=schedDialog('tt-subj','cards','Subject cards',`
    <div class="modal-body"><p class="tt-lead">A card is a subject’s picture, name and links. Put one on a session and they come with it.</p><div class="subj-grid" data-list></div></div>
    <div class="modal-foot"><button class="btn" data-add>${I('plus')}New card</button><span class="tt-gap"></span><button class="btn primary" data-close>Done</button></div>`,
    ()=>{ SUBJECTS.forEach(s=>{ if(!(s.name||'').trim()) s.name='Untitled'; }); save(); renderSchedule(); if(!cardTrayOpen) pinSchedule(false); if(onDone) onDone(); });
  const list=ov.querySelector('[data-list]'); let editing=null;
  function render(){
    list.innerHTML=SUBJECTS.length?'':`<div class="empty">${I('cards')}<b>No cards yet</b><p>Make one for each subject you teach, then use them all year.</p></div>`;
    SUBJECTS.forEach((s,i)=>{
      if(editing!==s.id){ list.append(makeSubjChip(s,{onTap:()=>{ editing=s.id; save(); render(); list.querySelector('[data-nm]').focus(); }})); return; }
      const box=document.createElement('div'); box.className='subj-edit'; box.style.setProperty('--sc',s.color||'var(--soft)');
      box.innerHTML=`<div class="tt-what"><input class="field" data-em value="${esc(s.emoji||'')}" maxlength="3"><input class="field" data-nm value="${esc(s.name||'')}" placeholder="Subject name" aria-label="Subject name">
          <input type="color" data-col value="${esc(s.color||'#6b7f8c')}" title="Card colour" aria-label="Card colour"></div>
        <div data-links></div>
        <div class="row"><button class="btn sm" data-addlink>${I('link')}Add a link</button><span class="tt-gap"></span><button class="btn sm danger ghost" data-del>${I('trash')}Delete card</button><button class="btn sm on" data-ok>Done</button></div>`;
      const $=q=>box.querySelector(q);
      $('[data-em]').oninput=e=>s.emoji=e.target.value; upgradeEmojiInput($('[data-em]'));
      $('[data-nm]').oninput=e=>s.name=e.target.value; $('[data-nm]').onkeydown=e=>{ if(e.key==='Enter') $('[data-ok]').click(); };
      $('[data-col]').oninput=e=>{ s.color=e.target.value; box.style.setProperty('--sc',s.color); };
      const links=()=>linkRows($('[data-links]'), s.links||[], fn=>{ fn(s.links||(s.links=[])); }, links); links();
      $('[data-addlink]').onclick=()=>{ (s.links||(s.links=[])).push({label:'',url:''}); links(); $('[data-links] .tt-link:last-child input').focus(); };
      $('[data-ok]').onclick=()=>{ if(!(s.name||'').trim()) s.name='Untitled'; editing=null; save(); render(); };
      $('[data-del]').onclick=()=>{ SUBJECTS.splice(i,1); editing=null; save(); render(); flash('Card deleted'); };
      list.append(box);
    });
  }
  ov.querySelector('[data-add]').onclick=()=>{
    const s={id:newSubjId(), emoji:'📌', name:'', color:SUBJ_COLORS[SUBJECTS.length%SUBJ_COLORS.length], links:[]};
    SUBJECTS.push(s); editing=s.id; save(); render();
    const inp=list.querySelector('[data-nm]'); inp.focus(); inp.scrollIntoView({block:'center'});
  };
  render();
}
/* Rows for "a button name and where it goes". edit(fn) runs fn on the list to change; redraw() is called when a row goes. */
function linkRows(box, links, edit, redraw){
  box.innerHTML=links.map((l,j)=>`<div class="tt-link"><input class="field sm" data-l placeholder="Button name" aria-label="Button name" value="${esc(l.label||'')}"><input class="field sm" data-u inputmode="url" placeholder="Paste the link" aria-label="Link" value="${esc(l.url||'')}"><button class="btn sm ghost" data-open title="Open it" aria-label="Open it">${I('link')}</button><button class="x" title="Remove link" aria-label="Remove link"></button></div>`).join('');
  [...box.children].forEach((r,j)=>{ const u=r.querySelector('[data-u]');
    r.querySelector('[data-l]').oninput=e=>edit(l=>l[j].label=e.target.value); u.oninput=()=>edit(l=>l[j].url=u.value);
    r.querySelector('[data-open]').onclick=()=>{ const v=u.value.trim(); if(v) window.open(/^https?:\/\//i.test(v)?v:'https://'+v,'_blank','noopener'); };
    r.querySelector('.x').onclick=()=>{ edit(l=>l.splice(j,1)); redraw(); }; });
}

/* ============================================================
   SAVED DAYS (sched_tpl): {id, name, slots:[card id or null], list:[whole sessions]}
   Before 2027 only `slots` was kept. A null slot there may have been a session with a typed name, so it means "leave this
   one alone". `slots` is still written, so a computer on the older version can open a day saved here; if it saves over
   one, the two no longer match and the slots are the newer. */
function tplFromDay(list){ return (list||[]).map(s=>s.subjId||null); }
function savedDay(t){
  const whole=Array.isArray(t.list)&&JSON.stringify(tplFromDay(t.list))===JSON.stringify(t.slots);
  return {name:t.name, whole, list:whole?t.list:t.slots.map(id=>{ const c=id&&subjById(id); if(!c) return null; const s={subjId:null,links:[]}; applySubjectToSession(s,c); return s; })};
}
/* What `to` becomes with `from` on it. how: 'all' is the whole day. 'subj' is the name, picture and the card's links: times
   stay, and a lesson note goes where the subject changed. Changes neither list. */
function mixDay(from, to, how){
  const copy=x=>JSON.parse(JSON.stringify(x));
  if(how==='all'||!to.length) return copy(from.filter(s=>s&&s.start));
  return to.map((t,i)=>{ const s=from[i]; t=copy(t);
    if(!s||!(s.label||s.emoji)||(s.label===t.label&&(s.subjId||null)===(t.subjId||null))) return t;
    const same=s.label===t.label, own=(t.links||[]).filter(l=>!l._fromSubj);
    return {...t, label:s.label||'', emoji:s.emoji||'', subjId:s.subjId||null, links:copy((s.links||[]).filter(l=>l._fromSubj)).concat(own), detail:same?t.detail:''}; });
}

/* ============================================================
   TERM DATES — the one-time setup that lets the app work out
   "today is Term 3, Week 2" on its own.
   Defaults to 4 terms x 10 weeks (the AU norm), but every date is editable, so
   a 9-week term, a 3-term year or a northern-hemisphere calendar all work.
   ============================================================ */
function defaultTerms(){
  return [1,2,3,4].map(n=>({n, start:'', end:''}));
}
/* Given a start date, the end of a `weeks`-long term = Friday of the last week. */
function suggestEnd(start, weeks){
  const s=ymdToDate(start); if(!s) return '';
  const m=mondayOf(s);
  const end=new Date(m.getTime() + ((weeks||10)-1)*7*MS_DAY + 4*MS_DAY);  // +4 = Friday
  return dateToYmd(end);
}
function openTermDates(onSaved){
  const terms = (Array.isArray(TERMS)&&TERMS.length ? JSON.parse(JSON.stringify(TERMS)) : defaultTerms())
    .map((t,i)=>({n:t.n||i+1, start:t.start||'', end:t.end||''}));
  const ov=schedDialog('tt-terms','schedule','Term dates',`
    <div class="modal-body"><p class="tt-lead">Put these in once a year. Then you can plan any week ahead, and it shows up on the day. Holidays are the gaps between terms.</p>
      <div class="term-rows" data-rows></div><button class="btn sm" data-add>${I('plus')}Add a term</button><div data-warn role="status"></div></div>
    <div class="modal-foot"><button class="btn danger ghost" data-clear>Clear all</button><span class="tt-gap"></span><button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save dates</button></div>`);
  const rowsEl=ov.querySelector('[data-rows]'), warnEl=ov.querySelector('[data-warn]');
  const whole=v=>/^(19|20)\d\d-/.test(v);         // a year that's only half typed is 0002, 0020…
  function check(){
    [...rowsEl.children].forEach((r,i)=>{ const t=terms[i], w=termWeeks(t); r.querySelector('.tr-wk').textContent=w?`${w} week${w>1?'s':''}`:''; r.classList.toggle('bad',whole(t.start)&&whole(t.end)&&!w); });
    const msgs=[];
    terms.forEach(t=>{ if(whole(t.start)&&whole(t.end)&&!termWeeks(t)) msgs.push(`Term ${t.n}'s last day is before its first day.`); });
    const ok=terms.filter(t=>termWeeks(t)>0).sort((a,b)=>ymdToDate(a.start)-ymdToDate(b.start));
    for(let i=1;i<ok.length;i++) if(ymdToDate(ok[i].start) <= ymdToDate(ok[i-1].end)) msgs.push(`Term ${ok[i].n} starts before Term ${ok[i-1].n} finishes.`);
    warnEl.innerHTML=msgs.length?`<div class="wc-warn">${msgs.map(esc).join('<br>')}</div>`:'';
    ov.querySelector('[data-save]').disabled=msgs.length>0;
  }
  function draw(){
    rowsEl.innerHTML=terms.map(t=>`<div class="term-row"><b>Term ${t.n}</b><label><span>First day</span><input class="field sm" type="date" data-s value="${esc(t.start)}"></label><label><span>Last day</span><input class="field sm" type="date" data-e value="${esc(t.end)}"></label><span class="tr-wk"></span><button class="x" title="Remove term" aria-label="Remove term ${t.n}"></button></div>`).join('');
    [...rowsEl.children].forEach((r,i)=>{ const t=terms[i], s=r.querySelector('[data-s]'), e=r.querySelector('[data-e]');
      s.oninput=()=>{ t.start=s.value; check(); }; e.oninput=()=>{ t.end=e.value; check(); };
      s.onblur=()=>{ if(whole(t.start)&&!t.end){ t.end=e.value=suggestEnd(t.start,10); check(); } };   // ten weeks, unless they say otherwise
      r.querySelector('.x').onclick=()=>{ terms.splice(i,1); terms.forEach((x,j)=>x.n=j+1); draw(); }; });
    check();
  }
  ov.querySelector('[data-add]').onclick=()=>{ terms.push({n:terms.length+1,start:'',end:''}); draw(); };
  ov.querySelector('[data-clear]').onclick=()=>{
    if(!confirm('Clear all term dates?\n\nWeeks you have already planned are kept, but your usual timetable shows every week until you put dates in again.')) return;
    TERMS=[]; Store.set('terms',TERMS); ov.done(); renderSchedule(); if(onSaved)onSaved();
  };
  ov.querySelector('[data-save]').onclick=()=>{
    TERMS = terms.filter(t=>whole(t.start)&&termWeeks(t)>0).map(t=>({n:t.n, start:t.start, end:t.end}));
    Store.set('terms', TERMS); ov.done(); renderSchedule(); if(onSaved)onSaved();
  };
  draw();
}

/* ---- WEEK PLANNER: collapsed subjects ----
   Lunch, recess, the morning routine: fixed, resource-free, and they eat the
   vertical space a teacher needs for the lessons that actually change. Collapsing
   is keyed by LABEL, not by session, so folding "Lunch" folds it on all five days
   at once. Pure so the fold logic is testable without a DOM.
   An empty label can never be folded — otherwise a blank new session would vanish
   with no way to click it back. */
function weekCollapseKey(label){ return String(label==null?'':label).trim().toLowerCase(); }
function weekIsCollapsed(label, list){
  const k=weekCollapseKey(label);
  return !!k && Array.isArray(list) && list.indexOf(k)>=0;
}
function weekToggleCollapse(label, list){
  const k=weekCollapseKey(label);
  const cur=Array.isArray(list)?list.filter(x=>typeof x==='string'):[];
  if(!k) return cur;                                  // never fold an untitled session
  const out=cur.filter(x=>x!==k);
  if(out.length===cur.length) out.push(k);            // wasn't folded -> fold it
  return out;
}
function weekCollapsedList(){
  const v=SETTINGS.weekCollapsed;
  return Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
}

/* ============================================================
   THE TIMETABLE EDITOR
   Opens on today, at the session on now, because the usual reason to open it is one wrong time on a busy morning.
   Two layers, both edited on a copy and only kept on Save:
     base  the usual timetable (SCHEDULE.days): a change here is for every week.
     plan  weeks planned differently (WEEKPLAN): a change here is for that week only.
   editKey says which one an edit lands in: null is the usual timetable.
   ============================================================ */
const hm2min=t=>{ const [h,m]=String(t||'').split(':'); return (+h||0)*60+(+m||0); };
const min2hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const sayMins=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60:'');
function openScheduleEditor(onSaved){
  const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], FULL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], ORDER=[1,2,3,4,5,6,0];
  const byStart=(a,b)=>(a.start||'').localeCompare(b.start||'');
  let base=JSON.parse(JSON.stringify(SCHEDULE.days||{})), plan=JSON.parse(JSON.stringify(WEEKPLAN||{})), saved=JSON.parse(JSON.stringify(SCHED_TPL));
  [base,...Object.values(plan)].forEach(w=>{ if(w&&typeof w==='object') Object.values(w).forEach(l=>{ if(Array.isArray(l)) l.sort(byStart); }); });
  const nowTW=termWeekFor(new Date());
  let editTerm=nowTW?.term||null, editWeek=nowTW?.week||null, editKey=nowTW?.key||null;
  let editDay=new Date().getDay(), view='day', openAt=-1, held=null, push=false;

  /* --- reading and writing a day --- */
  const baseOf=d=>base[d]||[];
  const isOverridden=(d,key=editKey)=>!!(key&&plan[key]&&Array.isArray(plan[key][d]));
  const readDay=(d,key=editKey)=>isOverridden(d,key)?plan[key][d]:baseOf(d);
  /* Call this before every change, and find the session in what it gives back: the first change to a day in a chosen week
     copies that day off the usual timetable, so a session looked up earlier may belong to every week. */
  function writeDay(d,key=editKey){
    if(!key) return base[d]||(base[d]=[]);
    const w=plan[key]||(plan[key]={});
    if(!Array.isArray(w[d])) w[d]=JSON.parse(JSON.stringify(baseOf(d)));
    return w[d];
  }
  const daysChanged=key=>Object.keys(plan[key]||{}).length;
  function revertDay(d){ if(plan[editKey]){ delete plan[editKey][d]; if(!daysChanged(editKey)) delete plan[editKey]; } }

  /* --- undo, for this dialog only --- */
  const state=()=>JSON.stringify([base,plan,saved]);
  const first=state(); let hist=[], lastKind='';
  /* kind: typing in one box is one step. Leave it out for a step of its own. */
  function edit(fn, kind){ if(!kind||kind!==lastKind) hist.push(state()); lastKind=kind||''; fn(); paintFoot(); }
  const mutate=(d,i,fn,kind)=>edit(()=>{ const s=writeDay(d)[i]; if(!s.links) s.links=[]; fn(s); }, kind&&[kind,d,i,editKey].join());
  function undo(){ if(!hist.length) return; [base,plan,saved]=JSON.parse(hist.pop()); lastKind=''; openAt=-1; redraw(); say('Undone'); }

  const ov=schedDialog('tt-plan','schedule','The day',`
    <div class="tt-bar">
      <div class="tt-scope" data-scope><div class="seg tt-for" data-for></div>
        <select class="field sm" data-week aria-label="Which week"></select></div>
      <span class="tt-gap"></span><span class="tt-weektools" data-weektools></span>
      <button class="btn sm" data-cards title="Subject cards">${I('cards')}<span>Cards</span></button>
    </div>
    <div class="tt-days" data-tabs></div>
    <div class="tt-reuse" data-reuse><button class="btn sm" data-send>${I('copy')}<span></span></button><button class="btn sm" data-fill>${I('down')}<span></span></button></div><div class="tt-ribbon" data-ribbon></div>
    <div class="modal-body" data-body>
      <div class="tt-tray" data-tray hidden></div>
      <div data-banner></div>
      <div data-pane="day"><div class="tt-rows" data-rows></div>
        <div class="tt-under"><button class="btn" data-add>${I('plus')}Add a session</button><button class="tt-push" data-push role="switch"><span class="switch"></span>Move later sessions too</button></div></div>
      <div data-pane="week"></div>
      <div data-pane="setup" class="tt-setup"></div>
    </div>
    <div class="modal-foot"><button class="btn" data-undo title="Undo the last change here">${I('undo')}Undo</button><span class="tt-say" data-say role="status"></span>
      <button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save</button></div>`,
    ()=>state()===first||confirm('Close without saving?\n\nThe changes you made to the timetable will be lost.'));
  const $=q=>ov.querySelector(q), tabs=$('[data-tabs]'), rowsEl=$('[data-rows]'), weekPane=$('[data-pane=week]'), setPane=$('[data-pane=setup]'), weekSel=$('[data-week]'), tray=$('[data-tray]');
  ov.onUndo=undo;
  const views=document.createElement('div'); views.className='seg'; views.dataset.view=''; views.innerHTML='<button data-v="day">Day</button><button data-v="week">Week</button><button data-v="setup">Once a year</button>'; $('.tt-headgap').before(views);
  ov.addEventListener('dragstart',e=>e.stopPropagation());     // the day list behind stays put: a card dropped there would be lost on Save
  function say(t){ const s=$('[data-say]'); s.textContent=t; clearTimeout(say.t); say.t=setTimeout(()=>s.textContent='',5000); }
  function paintFoot(){ $('[data-undo]').disabled=!hist.length; }

  const isToday=d=>d===new Date().getDay()&&(!editKey||editKey===nowTW?.key);
  const dateOf=d=>editKey?dateOfWeekday(editTerm,editWeek,d):null;
  /* "Term 2, week 4" and "11–15 May": a week is always named by both, so nobody has to work out which one is meant */
  const weekName=(t,w)=>`Term ${t}, week ${w}`;
  function weekDates(t,w){ const a=dateOfWeekday(t,w,1), b=dateOfWeekday(t,w,5); if(!a) return '';
    const f=new Intl.DateTimeFormat([],{day:'numeric',month:'short'});   // a range over New Year would add both years, and there's no room
    return (f.formatRange&&a.getFullYear()===b.getFullYear()?f.formatRange(a,b):`${f.format(a)} – ${f.format(b)}`).replace(/\s+/g,' '); }
  const whichWeek=()=>`${weekName(editTerm,editWeek)} (${weekDates(editTerm,editWeek)})`;
  /* the week "one week only" means: the one chosen, else this week, else the start of the next term. Null with no term dates, or when they have all passed */
  function theWeek(){
    const ts=validTerms(); if(!ts.length) return null;
    const chosen=ts.find(t=>t.n===editTerm); if(chosen&&editWeek<=termWeeks(chosen)) return {term:editTerm,week:editWeek,key:weekKey(editTerm,editWeek)};
    const tw=termWeekFor(new Date()); if(tw) return tw;
    const t=ts.find(t=>ymdToDate(t.end)>=midnight(new Date())); return t?{term:t.n,week:1,key:weekKey(t.n,1)}:null;
  }
  const forBtns=(key,dead)=>{ const w=theWeek();
    return `<button data-f="week" class="${key?'on':''}" aria-pressed="${!!key}" ${!w&&dead?'disabled':''}><b>${w&&w.key===nowTW?.key?'This week only':'One week only'}</b><small>${w?`${weekName(w.term,w.week)}<i>,</i> <span>${esc(weekDates(w.term,w.week))}</span>`:`Needs ${termsReady()?'new':'your'} term dates`}</small></button><button data-f="all" class="${key?'':'on'}" aria-pressed="${!key}"><b>Every week</b><small>Your usual timetable</small></button>`; };

  /* ---------- which week, which day ---------- */
  function renderNav(){
    ov.querySelectorAll('[data-view] button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
    $('[data-for]').innerHTML=forBtns(editKey); ov.querySelectorAll('[data-for] button').forEach(b=>b.onclick=()=>setFor(b.dataset.f));
    $('.tt-bar').hidden=view==='setup'; weekSel.hidden=!editKey;
    weekSel.innerHTML=validTerms().map(t=>`<optgroup label="Term ${t.n}">`+Array.from({length:termWeeks(t)},(_,i)=>{ const w=i+1,key=weekKey(t.n,w);
      return `<option value="${t.n},${w}"${key===editKey?' selected':''}>Week ${w}: ${esc(weekDates(t.n,w))}${key===nowTW?.key?' (now)':''}${daysChanged(key)?' ●':''}</option>`; }).join('')+'</optgroup>').join('');
    $('[data-weektools]').hidden=view!=='week'; tabs.hidden=view!=='day'; $('[data-reuse]').hidden=view!=='day';
    $('[data-send] span').textContent=`Use ${FULL[editDay]} on other days`; $('[data-send]').disabled=!readDay(editDay).length; $('[data-fill] span').textContent=`Fill ${FULL[editDay]}`; $('[data-ribbon]').hidden=view!=='day'||!readDay(editDay).length; tray.hidden=view==='setup'||!held;
    tabs.innerHTML=ORDER.map(d=>{ const dt=dateOf(d), diff=isOverridden(d);
      return `<button data-d="${d}" class="${d===editDay?'on':''}${isToday(d)?' today':''}${diff?' diff':''}" aria-pressed="${d===editDay}" aria-label="${FULL[d]}${dt?' '+fmtDayDate(dt):''}${isToday(d)?', today':''}${diff?', planned differently':''}"><b>${DOW[d]}</b><span>${dt?dt.getDate():isToday(d)?'today':''}</span></button>`; }).join('');
    tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{ editDay=+b.dataset.d; openAt=-1; redraw(); toNow(); });
  }
  function renderBanner(){
    const el=$('[data-banner]'), n=editKey?daysChanged(editKey):0, one=view==='day'&&isOverridden(editDay); el.innerHTML='';
    if(view==='setup'||!(one||view==='week'&&n)) return;
    el.innerHTML=`<div class="tt-banner"><span>${one?`<b>${FULL[editDay]}</b> is planned just for ${esc(whichWeek())}.`:`<b>${n} day${n>1?'s':''}</b> planned just for ${esc(whichWeek())}.`}</span><button class="btn sm" data-revert>${I('undo')}${one?`Use the usual ${FULL[editDay]}`:'Use the usual week'}</button></div>`;
    el.querySelector('[data-revert]').onclick=()=>{ edit(()=>{ if(one) revertDay(editDay); else delete plan[editKey]; }); redraw(); say(one?`${FULL[editDay]} is back to usual`:'The week is back to usual'); };
  }
  function redraw(){
    if(openAt>=readDay(editDay).length) openAt=-1;
    renderNav(); renderBanner(); paintFoot();
    ov.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==view);
    if(view==='day') renderRows(); else if(view==='week') renderWeek(); else renderSetup();
  }
  const toNow=()=>{ const n=rowsEl.querySelector('.tt-row.now'); if(n) n.scrollIntoView({block:'center'}); else $('[data-body]').scrollTop=0; };

  /* ---------- one session ---------- */
  function placeCard(d,i,subj){
    mutate(d,i,s=>{ if(subj==='__clear'){ s.subjId=null; s.emoji=''; s.label=''; s.links=s.links.filter(l=>!l._fromSubj); } else applySubjectToSession(s,subj); });
    redraw();
  }
  /* nudge a start time; `after` moves everything later by the same amount */
  function shift(d,i,by,after){
    const l=readDay(d), last=after?l.length-1:i;
    for(let j=i;j<=last;j++){ const t=hm2min(l[j].start)+by; if(t<0||t>1439) return false; }
    edit(()=>{ const w=writeDay(d); for(let j=i;j<=last;j++) w[j].start=min2hm(hm2min(w[j].start)+by); }, ['nudge',d,i,editKey].join());
    return true;
  }
  function buildRow(d,i,open,after){
    const s=readDay(d)[i], row=document.createElement('div'); row.className='tt-row'+(open?' open':''); row.dataset.i=i;
    row.innerHTML=`<div class="tt-time"><button class="btn sm" data-by="-5" aria-label="5 minutes earlier">−5</button><input type="time" class="field" data-start aria-label="Starts at" value="${esc(s.start||'09:00')}"><button class="btn sm" data-by="5" aria-label="5 minutes later">+5</button></div>
      <div class="tt-what"><input class="field" data-emoji value="${esc(s.emoji||'')}" maxlength="3"><input class="field" data-label value="${esc(s.label||'')}" placeholder="What’s on?" aria-label="Session name"></div>
      <span class="tt-len"></span>
      <button class="btn sm ghost tt-more" data-more aria-expanded="${!!open}" title="Lesson, links and delete" aria-label="Lesson, links and delete">${I(open?'up':'down')}</button>
      <div class="tt-note" data-note></div>
      <div class="tt-panel" data-panel ${open?'':'hidden'}></div>`;
    const q=x=>row.querySelector(x), time=q('[data-start]');
    const note=()=>{ const s=readDay(d)[i], n=(s.links||[]).filter(l=>l&&l.url).length; q('[data-note]').innerHTML=open?'':`${s.detail?`<span>${esc(s.detail)}</span>`:''}${n?`<span class="tt-nl">${I('link')}${n} link${n>1?'s':''}</span>`:''}`; };
    q('[data-label]').oninput=e=>{ mutate(d,i,s=>s.label=e.target.value,'label'); paintRows(); };
    q('[data-emoji]').oninput=e=>{ mutate(d,i,s=>s.emoji=e.target.value); paintRows(); }; upgradeEmojiInput(q('[data-emoji]'));
    row.querySelectorAll('[data-by]').forEach(b=>b.onclick=()=>{ if(shift(d,i,+b.dataset.by,push)){ paintRows(); later(d,i,b.dataset.by); } });
    /* a time box is half typed for a while: nothing moves until you leave it, and an emptied one keeps its last time */
    let was='';
    time.onfocus=()=>{ was=readDay(d)[i].start; };
    time.oninput=()=>{ if(time.value){ mutate(d,i,s=>s.start=time.value,'time'); paintRows(); } };
    time.onkeydown=e=>{ if(e.key==='Enter') time.blur(); };
    time.onblur=()=>{ const l=readDay(d), by=hm2min(l[i]?.start)-hm2min(was); if(!l[i]) return; time.value=l[i].start; lastKind='';
      if(push&&by&&i+1<l.length&&l.slice(i+1).every(s=>{ const t=hm2min(s.start)+by; return t>=0&&t<1440; })){ const w=writeDay(d); for(let j=i+1;j<w.length;j++) w[j].start=min2hm(hm2min(w[j].start)+by); }
      paintRows(); settle(d,i); };
    q('[data-more]').onclick=()=>{ if(after) return after(); openAt=openAt===i?-1:i; renderRows(); if(openAt===i) rowsEl.children[i].scrollIntoView({block:'nearest'}); };
    makeSubjDrop(row,subj=>placeCard(d,i,subj));
    row.addEventListener('click',e=>{ if(held&&held!==true){ e.stopPropagation(); e.preventDefault(); placeCard(d,i,held); } },true);
    if(open){
      const p=q('[data-panel]'), fold=weekIsCollapsed(s.label,weekCollapsedList());
      p.innerHTML=`<label class="tt-det"><span>The lesson</span><textarea class="field" data-detail rows="2" placeholder="Such as: using capital letters">${esc(s.detail||'')}</textarea></label>
        <div class="tt-links"><span>Links to open from the day list</span><div data-links></div><button class="btn sm" data-addlink>${I('link')}Add a link</button></div>
        <div class="tt-acts">${weekCollapseKey(s.label)?`<button class="tt-push" data-fold role="switch" aria-checked="${fold}"><span class="switch${fold?' on':''}"></span>Thin line in the week view</button>`:''}<button class="btn sm danger ghost" data-del>${I('trash')}Delete session</button></div>`;
      const links=()=>{ linkRows(p.querySelector('[data-links]'),readDay(d)[i].links||[],fn=>mutate(d,i,s=>fn(s.links),'links'),links); }; links();
      p.querySelector('[data-detail]').oninput=e=>mutate(d,i,s=>s.detail=e.target.value,'detail');
      p.querySelector('[data-addlink]').onclick=()=>{ mutate(d,i,s=>s.links.push({label:'',url:''})); links(); p.querySelector('.tt-link:last-child input').focus(); };
      const f=p.querySelector('[data-fold]'); if(f) f.onclick=()=>{ SETTINGS.weekCollapsed=weekToggleCollapse(readDay(d)[i].label,weekCollapsedList()); saveSettings(); const on=weekIsCollapsed(readDay(d)[i].label,weekCollapsedList()); f.setAttribute('aria-checked',on); f.firstChild.classList.toggle('on',on); };
      p.querySelector('[data-del]').onclick=()=>{ const n=readDay(d)[i].label||'Session'; edit(()=>writeDay(d).splice(i,1)); openAt=-1; if(after) after(); redraw(); say(n+' deleted'); };
    }
    note(); return row;
  }

  /* Times can go out of order while you nudge or type. The rows change places once you've finished, and never between a
     press and its click, or the click would land on nothing. */
  let down=false, waiting=null;
  ov.addEventListener('pointerdown',()=>{ down=true; },true);
  const up=()=>{ if(!ov.isConnected) return window.removeEventListener('pointerup',up,true); down=false; if(waiting) setTimeout(()=>{ const w=waiting; waiting=null; if(w) settle(...w); },30); };
  window.addEventListener('pointerup',up,true); window.addEventListener('pointercancel',up,true);
  function later(d,i,by){ clearTimeout(later.t); later.t=setTimeout(()=>{ if(ov.isConnected&&d===editDay) settle(d,i,by); },1100); }
  function settle(d,i,by){
    if(down){ waiting=[d,i,by]; return; }
    const l=readDay(d); if(!l[i]||l.every((s,j)=>!j||byStart(l[j-1],s)<=0)) return;
    const w=writeDay(d), s=w[i], opened=w[openAt]; w.sort(byStart); if(opened) openAt=w.indexOf(opened);
    if(view!=='day') return;                                   // the week view sorts out its own when the panel closes
    renderRows(); const r=rowsEl.children[w.indexOf(s)]; r.scrollIntoView({block:'nearest'}); r.classList.add('moved'); if(by) r.querySelector(`[data-by="${by}"]`).focus({preventScroll:true});
  }

  /* ---------- a day ---------- */
  function renderRows(){
    const l=readDay(editDay); rowsEl.innerHTML='';
    if(!l.length){ rowsEl.innerHTML=`<div class="empty">${I('schedule')}<b>Nothing on ${FULL[editDay]}</b><p>${editDay%6?'Add the first session, or tap Fill to bring in another day.':'Enjoy the weekend. You can still add a session.'}</p></div>`; }
    l.forEach((s,i)=>rowsEl.append(buildRow(editDay,i,i===openAt)));
    $('[data-push]').hidden=l.length<2; paintRows();
  }
  /* what moves when a time does: lengths, the ribbon, and which session is on */
  function paintRows(){
    const scope=document.querySelector('.tt-one [data-one]'), d=scope?+scope.dataset.one:editDay, l=readDay(d), order=l.slice().sort(byStart), on=isToday(d)?order[activeIndex(order,hmNow())]:null;
    (scope||rowsEl).querySelectorAll('.tt-row').forEach(r=>{ const s=l[+r.dataset.i]; if(!s) return;
      const n=order[order.indexOf(s)+1], len=n?hm2min(n.start)-hm2min(s.start):0, time=r.querySelector('[data-start]');
      if(document.activeElement!==time) time.value=s.start;
      r.classList.toggle('now',s===on); r.classList.toggle('past',!!on&&order.indexOf(s)<order.indexOf(on)); r.style.setProperty('--sc',sessColor(s)||'var(--edge)');
      const el=r.querySelector('.tt-len'); el.textContent=(s===on?'Now, ':'')+(n?len?sayMins(len):'no time':'last'); el.classList.toggle('bad',!!n&&!len); });
    if(scope||view!=='day') return;
    const from=hm2min(order[0]?.start), to=order.length?Math.min(1440,hm2min(order.at(-1).start)+45):0, rib=$('[data-ribbon]');
    if(rib.children.length!==order.length+(on?1:0)){ rib.innerHTML=order.map(()=>'<button></button>').join('')+(on?'<i></i>':''); }
    order.forEach((s,j)=>{ const b=rib.children[j], end=order[j+1]?hm2min(order[j+1].start):to; b.style.cssText=`flex-grow:${Math.max(4,end-hm2min(s.start))};--sc:${esc(sessColor(s)||'var(--edge)')}`; b.classList.toggle('on',s===on);
      b.textContent=s.emoji||''; b.title=`${say12(s.start)} ${s.label||''}`; b.setAttribute('aria-label',b.title);
      b.onclick=()=>{ const r=rowsEl.children[l.indexOf(s)]; r.scrollIntoView({block:'center'}); r.querySelector('[data-label]').focus({preventScroll:true}); }; });
    if(on){ const n=new Date(), at=n.getHours()*60+n.getMinutes(); rib.lastChild.style.left=Math.min(100,(at-from)/(to-from)*100)+'%'; }
  }
  $('[data-add]').onclick=()=>{ addTo(editDay); redraw(); const r=rowsEl.lastElementChild; r.scrollIntoView({block:'center'}); r.classList.add('moved'); r.querySelector('[data-label]').focus({preventScroll:true}); };
  /* a new one goes on the end, as long as the one before it */
  function addTo(d){ edit(()=>{ const l=writeDay(d), a=l.at(-1), b=l.at(-2); l.push({emoji:'',label:'',detail:'',start:a?min2hm(Math.min(1439,hm2min(a.start)+Math.min(60,Math.max(10,b?hm2min(a.start)-hm2min(b.start):60)))):'09:00',links:[]}); }); return readDay(d).length-1; }
  $('[data-push]').onclick=e=>{ push=!push; e.currentTarget.setAttribute('aria-checked',push); e.currentTarget.firstChild.classList.toggle('on',push); };
  $('[data-push]').setAttribute('aria-checked','false');

  /* ---------- the week ---------- */
  function renderWeek(){
    const rows=SETTINGS.weekOrient==='rows', folded=weekCollapsedList(); weekPane.innerHTML='';
    const top=$('[data-weektools]');
    top.innerHTML=`${folded.length?`<button class="btn sm ghost" data-unfold>${I('down')}Show all</button>`:''}<div class="seg"><button data-o="cols" class="${rows?'':'on'}">Columns</button><button data-o="rows" class="${rows?'on':''}">Rows</button></div>`;
    top.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{ SETTINGS.weekOrient=b.dataset.o; saveSettings(); renderWeek(); });
    const un=top.querySelector('[data-unfold]'); if(un) un.onclick=()=>{ SETTINGS.weekCollapsed=[]; saveSettings(); renderWeek(); };
    const grid=document.createElement('div'); grid.className='tt-week'+(rows?' rows':'');
    ORDER.forEach(d=>{ const l=readDay(d), col=document.createElement('div'), dt=dateOf(d), act=isToday(d)?activeIndex(l,hmNow()):-1; col.className='tt-col'+(l.length?'':' none')+(isToday(d)?' today':'')+(isOverridden(d)?' diff':'');
      col.innerHTML=`<button class="tt-colhead" title="Open ${FULL[d]}"><b>${DOW[d]}</b>${dt?`<span>${esc(fmtDayDate(dt))}</span>`:''}</button><div class="tt-cells"></div>`;
      col.firstChild.onclick=()=>{ editDay=d; view='day'; openAt=-1; redraw(); toNow(); };
      const box=col.lastChild;
      l.forEach((s,i)=>{ const fold=weekIsCollapsed(s.label,folded), c=document.createElement('button'), n=(s.links||[]).filter(x=>x&&x.url).length; c.className='tt-cell'+(fold?' fold':'')+(i===act?' now':''); c.style.setProperty('--sc',sessColor(s)||'var(--edge)');
        c.innerHTML=`<span class="tt-ct">${esc(say12(s.start))}${!fold&&s.detail?I('pencil'):''}${!fold&&n?I('link'):''}</span><span class="tt-cn">${s.emoji?`<span class="e">${esc(s.emoji)}</span>`:''}${esc(s.label||'No name yet')}</span>`;
        c.title=[s.label,s.detail,fold?'Folded: tap to show it again':''].filter(Boolean).join('. ');
        makeSubjDrop(c,subj=>placeCard(d,i,subj));
        c.onclick=()=>{ if(held&&held!==true) return placeCard(d,i,held); if(fold){ SETTINGS.weekCollapsed=weekToggleCollapse(s.label,folded); saveSettings(); renderWeek(); } else openOne(d,i); };
        box.append(c); });
      const add=document.createElement('button'); add.className='tt-celladd'; add.title=add.ariaLabel='Add a session on '+FULL[d]; add.innerHTML=I('plus'); add.onclick=()=>openOne(d,addTo(d),true); box.append(add);
      grid.append(col); });
    weekPane.append(grid);
  }
  /* one session from the week, in a small dialog with the same controls as the day */
  function openOne(d,i,fresh){
    const one=schedDialog('tt-one','schedule',FULL[d],`<div class="modal-body" data-one="${d}"></div><div class="modal-foot"><span class="tt-gap"></span><button class="btn primary" data-close>Done</button></div>`,()=>{ if(isOverridden(d)||!editKey) readDay(d).sort(byStart); setTimeout(redraw); });
    const row=buildRow(d,i,true,()=>one.done()); one.querySelector('[data-one]').append(row); paintRows(); if(fresh) row.querySelector('[data-label]').focus();
  }

  /* ---------- using a day again: on other days, or from another day or a saved one ---------- */
  const strip=(l,was)=>`<div class="tt-strip">${l.map((s,i)=>{ const b=was&&was[i], ch=was&&JSON.stringify(b)!==JSON.stringify(s);
    return `<i class="${ch?'ch':''}" style="--sc:${esc(s&&sessColor(s)||'var(--line)')}" title="${esc(s?[s.start&&say12(s.start),s.label].filter(Boolean).join(' '):'')}">${esc(s?s.emoji||(s.label||'').slice(0,1):'')}</i>`; }).join('')}</div>`;
  function dayNames(a){ const o=ORDER.filter(d=>a.includes(d)); if(o.length===7) return 'every day'; if(o.join()==='1,2,3,4,5') return 'Monday to Friday'; const n=o.map(d=>FULL[d]); return n.length>1?n.slice(0,-1).join(', ')+' and '+n.at(-1):n[0]||''; }
  const WHAT={'':'Choose one.',all:'Times, names, lesson notes and links.',subj:'Names and pictures. Times stay as they are, and a lesson note goes if its subject changes.'};
  /* the part both dialogs share. f: {from:{name,whole,list}, to:[days], how, key} */
  function choices(f){
    const w=theWeek(), whole=f.from.whole;
    const kept=!f.key?f.to.flatMap(d=>Object.keys(plan).filter(k=>{ const m=/^t(\d+)w(\d+)$/.exec(k), end=m&&isOverridden(d,k)&&validTerms().some(t=>t.n===+m[1])&&dateOfWeekday(+m[1],+m[2],0); return end&&end>=midnight(new Date()); }).map(k=>{ const m=/^t(\d+)w(\d+)$/.exec(k); return `${FULL[d]} in ${weekName(m[1],m[2])} (${weekDates(+m[1],+m[2])})`; })):[];
    const short=f.how==='subj'?f.to.filter(d=>{ const n=readDay(d,f.key).length; return n&&n<f.from.list.length; }):[], empty=whole?[]:f.to.filter(d=>!readDay(d,f.key).length);
    const notes=[kept.length?`${kept.length>3?`${kept.length} days are`:kept.join(' and ')+(kept.length>1?' are':' is')} already planned separately, and won’t change.`:'', short.length?`${dayNames(short)} ${short.length>1?'have':'has'} fewer sessions, so the last ones are left off.`:'', empty.length?`${dayNames(empty)} ${empty.length>1?'have':'has'} no sessions yet. This one only holds subjects, so there’s nothing to put them on.`:''].filter(Boolean);
    return `<div class="tt-step"><b>Bring</b><div class="seg" data-how><button data-h="all" class="${f.how==='all'?'on':''}" aria-pressed="${f.how==='all'}" ${whole?'':'disabled'}>Everything</button><button data-h="subj" class="${f.how==='subj'?'on':''}" aria-pressed="${f.how==='subj'}">Just the subjects</button></div><p>${whole?WHAT[f.how]:'Saved the old way, so it only holds subjects. Times stay as they are.'}</p></div>
      <div class="tt-step"><b>For</b><div class="seg tt-for" data-for2>${forBtns(f.key,true)}</div></div>
      ${f.to.length&&f.how?`<div class="tt-pre"><p>How it will look. ${f.to.some(d=>{ const was=readDay(d,f.key), n=!whole&&!was.length?[]:mixDay(f.from.list,was,f.how); return JSON.stringify(n)!==JSON.stringify(was); })?'Outlined sessions change.':'It’s the same already.'}</p>${ORDER.filter(d=>f.to.includes(d)).map(d=>{ const was=readDay(d,f.key); return `<div><b>${DOW[d]}</b>${strip(!whole&&!was.length?[]:mixDay(f.from.list,was,f.how),was)}</div>`; }).join('')}</div>`:''}
      ${notes.map(n=>`<p class="tt-warn">${esc(n)}</p>`).join('')}`;
  }
  function wireChoices(box,f,again){
    box.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{ f.how=b.dataset.h; again(`[data-h=${f.how}]`); });
    box.querySelectorAll('[data-for2] button').forEach(b=>b.onclick=()=>{ f.key=b.dataset.f==='week'?theWeek().key:null; again(`[data-for2] [data-f=${b.dataset.f}]`); });
  }
  const ready=f=>f.from.list.length&&f.to.length&&f.how&&(f.from.whole||f.to.some(d=>readDay(d,f.key).length));
  function putDay(f){
    const w=theWeek(), from=JSON.parse(JSON.stringify(f.from.list)), to=f.from.whole?f.to:f.to.filter(d=>readDay(d,f.key).length);
    edit(()=>to.forEach(d=>{ const l=writeDay(d,f.key), n=mixDay(from,l,f.how); l.length=0; l.push(...n); })); openAt=-1;
    return `${f.from.name} copied to ${dayNames(to)}, ${f.key?`${weekName(w.term,w.week)} only`:'every week'}`;
  }
  /* redraws keep the keyboard where it was */
  const focusOn=(box,q)=>q&&box.querySelector(q)?.focus({preventScroll:true});
  function sendDay(){
    const d=editDay, f={from:{name:FULL[d],whole:true,list:JSON.parse(JSON.stringify(readDay(d)))},to:[],how:'',key:editKey};   // the day on screen: "For" only says where it goes
    const box=schedDialog('tt-send','copy',`Use ${FULL[d]} on other days`,`<div class="modal-body"></div><div class="modal-foot"><button class="btn" data-later>Save it for later</button><span class="tt-gap"></span><button class="btn primary" data-go></button></div>`), bodyEl=box.querySelector('.modal-body'), go=box.querySelector('[data-go]');
    function again(q){
      bodyEl.innerHTML=`<div class="tt-step"><b>Put it on</b><div class="tt-pick">${ORDER.map(x=>`<button data-to="${x}" class="${f.to.includes(x)?'on':''}" aria-pressed="${f.to.includes(x)}" aria-label="${FULL[x]}" ${x===d?'disabled':''}>${DOW[x]}</button>`).join('')}</div>${d%6?'<button class="btn sm" data-wd>Monday to Friday</button>':''}</div>`+choices(f);
      const wd=bodyEl.querySelector('[data-wd]'); if(wd) wd.onclick=()=>{ f.to=[1,2,3,4,5].filter(x=>x!==d); again('[data-wd]'); };
      bodyEl.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{ const x=+b.dataset.to; f.to=f.to.includes(x)?f.to.filter(y=>y!==x):[...f.to,x]; again(`[data-to="${x}"]`); });
      wireChoices(bodyEl,f,again); go.disabled=!ready(f); go.textContent=!f.to.length?'Choose the days':!f.how?'Choose what to bring':`Put it on ${dayNames(f.to)}`; focusOn(bodyEl,q);
    }
    go.onclick=()=>{ const t=putDay(f); box.done(); redraw(); say(t); };
    box.querySelector('[data-later]').onclick=()=>{ box.done(); keepDay(d); };
    again();
  }
  function fillDay(){
    const d=editDay, f={from:null,to:[d],how:'',key:editKey,src:''};
    const box=schedDialog('tt-send','down',`Fill ${FULL[d]}`,`<div class="modal-body"></div><div class="modal-foot"><span class="tt-gap"></span><button class="btn primary" data-go></button></div>`), bodyEl=box.querySelector('.modal-body'), go=box.querySelector('[data-go]');
    const row=(k,name,list,note)=>`<button data-src="${esc(k)}"><span>${esc(name)}${note?`<small>${note}</small>`:''}</span>${strip(list)}</button>`;
    function again(q){
      const t=saved.find(t=>t.id===f.src); f.from=!f.src?null:t?savedDay(t):{name:FULL[f.src],whole:true,list:readDay(+f.src,f.srcKey)};
      const week=ORDER.filter(x=>x!==d&&readDay(x,f.key).length);
      bodyEl.innerHTML=f.from?`<div class="tt-src on">${row(f.src,f.from.name,f.from.list)}</div><button class="btn sm tt-other" data-other>Choose a different day</button>`+choices(f)
        :(saved.length||week.length?'':`<div class="empty">${I('schedule')}<b>No days to use yet</b><p>Add sessions to one day first.</p></div>`)
        +(saved.length?`<h3 class="tt-h">Saved days</h3><div class="tt-src">${saved.map(t=>{ const s=savedDay(t); return row(t.id,t.name,s.list,s.whole?'':'Subjects only'); }).join('')}</div>`:'')
        +(week.length?`<h3 class="tt-h">Days in ${f.key?esc(weekName(theWeek().term,theWeek().week)):'your usual week'}</h3><div class="tt-src">${week.map(x=>row(x,FULL[x],readDay(x,f.key))).join('')}</div>`:'');
      bodyEl.querySelectorAll('.tt-src:not(.on) [data-src]').forEach(b=>b.onclick=()=>{ f.src=b.dataset.src; f.srcKey=f.key; const t=saved.find(t=>t.id===f.src); f.how=t&&!savedDay(t).whole?'subj':''; again('[data-other]'); bodyEl.scrollTop=0; });
      const o=bodyEl.querySelector('[data-other]'); if(o) o.onclick=()=>{ f.src=''; f.how=''; again('[data-src]'); };
      wireChoices(bodyEl,f,again); go.disabled=!f.from||!ready(f); go.textContent=!f.from?'Choose a day':!f.how?'Choose what to bring':`Fill ${FULL[d]}`; focusOn(bodyEl,q);
    }
    go.onclick=()=>{ const t=putDay(f), w=theWeek(); box.done(); editKey=f.key; if(f.key){ editTerm=w.term; editWeek=w.week; } redraw(); $('[data-body]').scrollTop=0; say(t); };
    again();
  }
  function keepDay(d){
    const list=JSON.parse(JSON.stringify(readDay(d)));
    const box=schedDialog('tt-send','plus',`Save ${FULL[d]} to use again`,`<div class="modal-body"><p class="tt-lead">It keeps the whole day. You choose what to bring each time you use it, from the Fill button on any day.</p><input class="field" data-name aria-label="Name" maxlength="60" placeholder="A name, such as Sports day">${strip(list)}</div><div class="modal-foot"><span class="tt-gap"></span><button class="btn primary" data-go>Save this day</button></div>`);
    const inp=box.querySelector('[data-name]'), go=box.querySelector('[data-go]'), name=()=>inp.value.trim()||FULL[d], same=()=>saved.find(t=>t.name.toLowerCase()===name().toLowerCase());
    inp.oninput=()=>{ go.textContent=same()?`Replace “${same().name}”`:'Save this day'; }; inp.oninput(); inp.onkeydown=e=>{ if(e.key==='Enter') go.click(); };
    go.onclick=()=>{ const n=name(), t=same(), day={slots:tplFromDay(list),list}; edit(()=>t?Object.assign(t,day):saved.push({id:'t'+Date.now().toString(36),name:n,...day})); box.done(); redraw(); say(`Saved “${t?t.name:n}”`); };
    inp.focus();
  }
  $('[data-send]').onclick=sendDay; $('[data-fill]').onclick=fillDay;

  /* ---------- once a year ---------- */
  function renderSetup(){
    const ts=validTerms();
    const card=(icon,title,text,btns)=>`<section>${tile(icon,';--c:var(--schedule)')}<h3>${title}</h3><p>${text}</p><div class="row">${btns}</div></section>`;
    setPane.innerHTML=card('schedule','Term dates',ts.length?ts.map(t=>`Term ${t.n}: ${esc(fmtDayDate(ymdToDate(t.start)))} to ${esc(fmtDayDate(ymdToDate(t.end)))}`).join('<br>'):'Add them once a year and you can plan any week ahead.',`<button class="btn" data-dates>${ts.length?'Change':'Add'} term dates</button>`)
      +card('cards','Subject cards','A picture, a name and links, ready to put on a session.',`<button class="btn" data-subjects>Change cards</button>`)
      +`<div class="tt-saved"><h3>Saved days</h3><p>${saved.length?'Use one from the <b>Fill</b> button on any day. Change its name or delete it here.':'None yet. On the Day tab, tap <b>Use … on other days</b>, then <b>Save it for later</b>.'}</p>${saved.map(t=>{ const s=savedDay(t); return `<div class="tt-tplrow"><input class="field" value="${esc(t.name)}" maxlength="60" aria-label="Name of this saved day"><span>${s.whole?'Whole day':'Subjects only'}</span>${strip(s.list)}<button class="btn sm danger ghost" title="Delete" aria-label="Delete ${esc(t.name)}">${I('trash')}</button></div>`; }).join('')}</div>`;
    const on=(q,fn)=>setPane.querySelector(q).onclick=fn;
    on('[data-dates]',()=>openTermDates(redraw)); on('[data-subjects]',()=>openSubjectsEditor(redraw));
    setPane.querySelectorAll('.tt-tplrow').forEach((r,i)=>{ const inp=r.querySelector('input');
      inp.onchange=()=>{ const n=inp.value.trim(); if(n&&n!==saved[i].name) edit(()=>{ saved[i].name=n; }); inp.value=saved[i].name; };
      r.querySelector('button').onclick=()=>{ const n=saved[i].name; edit(()=>saved.splice(i,1)); renderSetup(); say(`“${n}” deleted`); }; });
  }

  /* ---------- cards: drag one, or tap one and then tap the sessions it goes on ---------- */
  function renderTray(){
    tray.hidden=!held; $('[data-cards]').classList.toggle('on',!!held); ov.querySelector('.tt').classList.toggle('aim',!!held&&held!==true); if(!held) return;
    tray.innerHTML=`<p>${held===true?SUBJECTS.length?'Tap a card, then tap each session it goes on. Or drag it.':'No subject cards yet. Make some under Once a year.':`Now tap each session for <b>${esc(held==='__clear'?'emptying':held.name)}</b>. Tap the card again when you’re done.`}</p>`;
    tray.append(...subjChips(x=>{ held=held===x||held.id&&held.id===x.id?true:x; renderTray(); }));
    if(held!==true) [...tray.querySelectorAll('.subj-chip')].forEach(c=>{ const me=held==='__clear'?c.classList.contains('subj-clear'):c.dataset.sid===held.id; c.classList.toggle('held',me); c.setAttribute('aria-pressed',me); });
  }
  $('[data-cards]').onclick=()=>{ held=held?null:true; renderTray(); if(held) tray.scrollIntoView({block:'start'}); };

  ov.querySelectorAll('[data-view] button').forEach(b=>b.onclick=()=>{ view=b.dataset.v; held=null; renderTray(); redraw(); if(view==='day') toNow(); else $('[data-body]').scrollTop=0; });
  function setFor(x){
    const go=()=>{ const w=theWeek(); if(!w) return; editTerm=w.term; editWeek=w.week; editKey=w.key; };
    openAt=-1;
    if(x==='all') editKey=null; else if(!theWeek()) return openTermDates(()=>{ go(); redraw(); }); else go();
    redraw(); $(`[data-for] [data-f=${x}]`).focus({preventScroll:true});
  }
  weekSel.onchange=()=>{ [editTerm,editWeek]=weekSel.value.split(',').map(Number); editKey=weekKey(editTerm,editWeek); openAt=-1; redraw(); };
  $('[data-undo]').onclick=undo;

  const tidy=list=>(list||[]).filter(s=>s.start).map(s=>({...s,links:(s.links||[]).filter(l=>l&&l.url&&l.url.trim())})).sort(byStart);
  $('[data-save]').onclick=()=>{
    Object.keys(base).forEach(d=>{ base[d]=tidy(base[d]); });
    // a day that ended up the same as usual isn't a plan: dropping it keeps the "planned" dots honest
    Object.keys(plan).forEach(k=>{ const wk=plan[k]; if(!wk||typeof wk!=='object'){ delete plan[k]; return; }
      Object.keys(wk).forEach(d=>{ wk[d]=tidy(wk[d]); if(JSON.stringify(wk[d])===JSON.stringify(base[d]||[])) delete wk[d]; });
      if(!Object.keys(wk).length) delete plan[k]; });
    SCHEDULE.days=base; WEEKPLAN=plan; Store.set('schedule',SCHEDULE); Store.set('weekplan',WEEKPLAN);
    if(JSON.stringify(saved)!==JSON.stringify(SCHED_TPL)){ SCHED_TPL=saved; Store.set('sched_tpl',SCHED_TPL); }
    ov.done(); renderSchedule(); flash('Timetable saved'); if(onSaved) onSaved();
  };
  redraw(); toNow();
  const tick=setInterval(()=>{ if(!ov.isConnected) return clearInterval(tick); if(view==='day') paintRows(); },15000);
}

GUIDES.schedule = {
  what:'Your day on screen, moving along by itself.',
  how:[
    'The <b>day list</b> down the side shows what’s on now and what’s next. Tap the <b>pencil</b> under it to change the day.',
    'It opens on today, at the session on now. Tap <b>−5</b> or <b>+5</b> to move a start time, or type one. <b>Move later sessions too</b> shifts the rest of the day with it.',
    '<b>This week only</b> changes the one week it names. <b>Every week</b> changes your usual timetable. Weeks work once your term dates are in, under <b>Once a year</b>.',
    '<b>Use on other days</b> copies the day you’re looking at, or saves it for later. <b>Fill</b> brings in another day or a saved one. You choose everything, or just the subjects.',
    '<b>Cards</b> are your subjects. Tap one, then tap each session it goes on, or drag it.',
    '<b>Week</b> shows all seven days. Tap a session to change it. A session that never changes, such as lunch, can be a thin line.',
    'When the day list is tucked away, the clock says what’s on now. Tap the clock to bring the list back.'
  ],
  tip:'Running late? Turn on <b>Move later sessions too</b>, then tap <b>+5</b> on the session you’re up to.',
  coach:'This is <b>your day</b>. Tap the pencil under the day list to change a time. The cards button swaps a subject.'
};
