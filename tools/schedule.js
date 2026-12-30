/* ============================================================
   SUBJECT LIBRARY — the "velcro cards"
   ============================================================ */
function makeSubjChip(subj, opts){
  opts=opts||{};
  const el=document.createElement('div'); el.className='subj-chip'; el.dataset.sid=subj.id;
  el.style.setProperty('--sc', subj.color||'#6b7f8c');
  const nLinks=(subj.links||[]).filter(l=>l&&l.url).length;
  el.innerHTML=`<span class="subj-emoji">${subj.emoji||'📌'}</span><span class="subj-name">${esc(subj.name)}</span>`
    + (nLinks?`<span class="subj-links" title="${nLinks} resource link${nLinks>1?'s':''} travel with this subject">🔗${nLinks}</span>`:'');
  if(opts.draggable!==false) el.draggable=true;
  if(opts.draggable!==false){
    el.addEventListener('dragstart',e=>{ e.dataTransfer.setData('text/subject', subj.id);
      e.dataTransfer.effectAllowed='copy'; el.classList.add('dragging'); });
    el.addEventListener('dragend',()=>el.classList.remove('dragging'));
  }
  return el;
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
function openSubjectsEditor(onDone){
  pinSchedule(true);   // keep the rail expanded so cards can be dragged straight onto it
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.innerHTML=`<div class="modal wide" style="width:min(680px,95vw)">
    <div class="modal-head">🎴 Subjects
      <span class="hint" style="margin-left:8px;font-weight:600">Your reusable cards — drag these into any session.</span>
      <button class="x" data-close style="margin-left:auto">✕</button></div>
    <div class="modal-body">
      <div class="hint" style="margin-bottom:10px">Each card carries its emoji, name and any resource links. Drop it into a session and those come with it — the lesson detail stays yours to write each week.</div>
      <div class="subj-list" data-list></div>
      <button class="btn sm" data-add style="margin-top:10px">＋ New subject</button>
    </div>
    <div class="modal-foot"><span class="hint" style="flex:1">Changes save when you close.</span>
      <button class="btn primary" data-close>Done</button></div>
  </div>`;
  document.body.appendChild(ov);
  makeModalResizable(ov.querySelector('.modal'));
  const list=ov.querySelector('[data-list]');
  let editing=null;
  function render(){
    list.innerHTML='';
    if(!SUBJECTS.length){ list.innerHTML='<div class="hint" style="padding:14px 2px">No subjects yet — add your first card.</div>'; }
    SUBJECTS.forEach((s,i)=>{
      const row=document.createElement('div'); row.className='subj-row';
      if(editing===s.id){
        row.classList.add('editing');
        row.innerHTML=`<div class="subj-edit">
          <div class="row">
            <input class="field subj-in-emoji" value="${esc(s.emoji||'')}" placeholder="🙂" maxlength="3">
            <input class="field" data-nm value="${esc(s.name||'')}" placeholder="Subject name" style="flex:1">
            <input type="color" data-col value="${s.color||'#6b7f8c'}" title="Card colour" style="width:42px;height:36px;border:none;background:none;border-radius:8px">
          </div>
          <div class="subj-links-ed" data-links></div>
          <div class="row" style="margin-top:6px">
            <button class="btn sm primary" data-ok>Done</button>
            <button class="btn sm danger ghost" data-del style="margin-left:auto">Delete</button>
          </div></div>`;
        const em=row.querySelector('.subj-in-emoji'), nm=row.querySelector('[data-nm]'), col=row.querySelector('[data-col]');
        em.oninput=()=>s.emoji=em.value; nm.oninput=()=>s.name=nm.value; col.oninput=()=>s.color=col.value;
        upgradeEmojiInput(em);
        const le=row.querySelector('[data-links]');
        function renderLinks(){
          le.innerHTML='';
          (s.links||[]).forEach((lk,j)=>{
            const r=document.createElement('div'); r.className='row';
            r.innerHTML=`<input class="field" data-l placeholder="Link label" value="${esc(lk.label||'')}" style="flex:1">
              <input class="field" data-u placeholder="https://…" value="${esc(lk.url||'')}" style="flex:1.4">
              <button class="x">✕</button>`;
            r.querySelector('[data-l]').oninput=e=>lk.label=e.target.value;
            r.querySelector('[data-u]').oninput=e=>lk.url=e.target.value;
            r.querySelector('.x').onclick=()=>{ s.links.splice(j,1); renderLinks(); };
            le.appendChild(r);
          });
          const add=document.createElement('button'); add.className='res-add'; add.textContent='＋ resource link';
          add.onclick=()=>{ (s.links||(s.links=[])).push({label:'',url:''}); renderLinks(); };
          le.appendChild(add);
        }
        renderLinks();
        row.querySelector('[data-ok]').onclick=()=>{ if(!s.name.trim())s.name='Untitled'; editing=null; save(); render(); };
        row.querySelector('[data-del]').onclick=()=>{ SUBJECTS.splice(i,1); editing=null; save(); render(); };
      } else {
        const chip=makeSubjChip(s,{draggable:false});
        row.appendChild(chip);
        const sp=document.createElement('span'); sp.style.flex='1'; row.appendChild(sp);
        const ed=document.createElement('button'); ed.className='btn sm ghost'; ed.textContent='✎';
        ed.title='Edit'; ed.onclick=()=>{ editing=s.id; render(); };
        row.appendChild(ed);
      }
      list.appendChild(row);
    });
  }
  function save(){ Store.set('subjects', SUBJECTS); }
  ov.querySelector('[data-add]').onclick=()=>{
    const s={id:newSubjId(), emoji:'📌', name:'', color:SUBJ_COLORS[SUBJECTS.length%SUBJ_COLORS.length], links:[]};
    SUBJECTS.push(s); editing=s.id; save(); render();
    const inp=list.querySelector('.subj-row.editing [data-nm]'); if(inp) inp.focus();
  };
  const close=()=>{ SUBJECTS.forEach(s=>{ if(!s.name.trim()) s.name='Untitled'; }); save(); renderSchedule(); ov.remove();
    if(!cardTrayOpen) pinSchedule(false); if(onDone)onDone(); };
  ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
  ov.onclick=e=>{ if(e.target===ov) close(); };
  render();
}

/* ============================================================
   DAY TEMPLATES — "which subject in which slot"
   ============================================================ */
function tplFromDay(list){ return (list||[]).map(s=>s.subjId||null); }
/* Apply = replace which subject sits in each slot. Times are never touched.
   `clearDetail` wipes last week's lesson notes, since a template is a fresh week's frame. */
function applyTplToDay(list, slots, clearDetail){
  (list||[]).forEach((sess,i)=>{
    const sid=slots[i];
    if(sid===undefined) return;                    // template is shorter than the day — leave the rest
    applySubjectToSession(sess, sid?subjById(sid):null);
    if(!sid){ sess.emoji=''; sess.label=''; sess.links=(sess.links||[]).filter(l=>!l._fromSubj); }
    if(clearDetail) sess.detail='';
  });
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
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.innerHTML=`<div class="modal" style="width:min(600px,95vw)">
    <div class="modal-head">📆 Term dates<button class="x" data-close style="margin-left:auto">✕</button></div>
    <div class="modal-body">
      <div class="hint" style="margin-bottom:10px">Your school publishes these once a year. Enter them and Classroom OS
        works out which term and week it is on its own — so a week you plan in advance shows up on the board on the day.</div>
      <div class="wc-tip" style="margin-bottom:12px">💡 Enter a <b>start date</b> and the end fills in automatically as a 10-week term. Change it if yours is shorter or longer.</div>
      <div class="row" style="font-size:11px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">
        <span style="width:56px">Term</span><span style="flex:1">First day</span><span style="flex:1">Last day</span><span style="width:62px;text-align:right">Weeks</span><span style="width:28px"></span>
      </div>
      <div data-rows></div>
      <button class="btn sm" data-add style="margin-top:6px">＋ Add term</button>
      <div class="hint" style="margin-top:12px">Holidays are simply the gaps between terms — there's nothing to enter.
        During them, the board falls back to your usual timetable.</div>
      <div data-warn></div>
    </div>
    <div class="modal-foot">
      <button class="btn ghost" data-clear>Clear all</button>
      <span style="flex:1"></span>
      <button class="btn ghost" data-close>Cancel</button>
      <button class="btn primary" data-save>Save</button>
    </div></div>`;
  document.body.appendChild(ov);
  const rowsEl=ov.querySelector('[data-rows]'), warnEl=ov.querySelector('[data-warn]');
  function draw(){
    rowsEl.innerHTML='';
    terms.forEach((t,i)=>{
      const wks=termWeeks(t);
      const bad = (t.start&&t.end&&!wks);
      const r=document.createElement('div'); r.className='term-row'+(bad?' bad':'');
      r.innerHTML=`<div class="tr-n">Term ${t.n}</div>
        <input class="field sm" type="date" data-s value="${esc(t.start||'')}">
        <input class="field sm" type="date" data-e value="${esc(t.end||'')}">
        <div class="tr-wk">${wks?wks+' wk'+(wks>1?'s':''):(bad?'—':'')}</div>
        <button class="x" title="Remove term">✕</button>`;
      r.querySelector('[data-s]').onchange=e=>{
        t.start=e.target.value;
        if(t.start && !t.end) t.end=suggestEnd(t.start,10);   // the 10-week default, still editable
        draw();
      };
      r.querySelector('[data-e]').onchange=e=>{ t.end=e.target.value; draw(); };
      r.querySelector('.x').onclick=()=>{ terms.splice(i,1); terms.forEach((x,j)=>x.n=j+1); draw(); };
      rowsEl.appendChild(r);
    });
    // warn about the two mistakes that actually break things
    const msgs=[];
    terms.forEach(t=>{ if(t.start&&t.end&&!termWeeks(t)) msgs.push(`Term ${t.n}'s last day is before its first day.`); });
    const ok=terms.filter(t=>termWeeks(t)>0).sort((a,b)=>ymdToDate(a.start)-ymdToDate(b.start));
    for(let i=1;i<ok.length;i++){
      if(ymdToDate(ok[i].start) <= ymdToDate(ok[i-1].end))
        msgs.push(`Term ${ok[i].n} starts before Term ${ok[i-1].n} finishes.`);
    }
    warnEl.innerHTML = msgs.length
      ? `<div class="wc-warn" style="margin-top:12px">⚠️ ${msgs.map(esc).join('<br>')}</div>` : '';
    ov.querySelector('[data-save]').disabled = msgs.length>0;
  }
  ov.querySelector('[data-add]').onclick=()=>{ terms.push({n:terms.length+1,start:'',end:''}); draw(); };
  ov.querySelector('[data-clear]').onclick=()=>{
    if(!confirm('Clear all term dates?\n\nWeeks you have already planned are kept, but the board will go back to showing your usual timetable every week until you enter dates again.')) return;
    TERMS=[]; Store.set('terms',TERMS); ov.remove(); renderSchedule(); if(onSaved)onSaved();
  };
  ov.querySelector('[data-save]').onclick=()=>{
    TERMS = terms.filter(t=>termWeeks(t)>0).map(t=>({n:t.n, start:t.start, end:t.end}));
    Store.set('terms', TERMS);
    ov.remove(); renderSchedule(); if(onSaved)onSaved();
  };
  ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>ov.remove());
  ov.onclick=e=>{ if(e.target===ov) ov.remove(); };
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

function openScheduleEditor(onSaved){
  const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], ORDER=[1,2,3,4,5,6,0];
  /* THE TWO LAYERS, both edited on a scratch copy and only committed on Save:
       base  — the usual timetable (SCHEDULE.days). Changing it changes every week.
       plan  — per-week overrides (WEEKPLAN). Changing a day here changes that week only.
     `editKey` decides which one an edit lands in: null = the usual timetable. */
  const base=JSON.parse(JSON.stringify(SCHEDULE.days||{}));
  const plan=JSON.parse(JSON.stringify(WEEKPLAN||{}));
  const nowTW=termWeekFor(new Date());
  let editTerm = nowTW?nowTW.term:null;
  let editWeek = nowTW?nowTW.week:null;
  let editKey  = nowTW?nowTW.key:null;      // null => editing the usual timetable
  let editDay  = new Date().getDay();

  /* --- the resolver, against the scratch copies --- */
  const baseOf=d=>(base[d]||(base[d]=[]));
  function isOverridden(d, key){ const o=key&&plan[key]; return !!(o && Array.isArray(o[d])); }
  /* Read a day as the teacher sees it: their override if one exists, else the usual. */
  function readDay(d){
    if(editKey && isOverridden(d, editKey)) return plan[editKey][d];
    return baseOf(d);
  }
  /* COPY-ON-WRITE. Called before any mutation. While planning a specific week,
     the first edit to a day forks it off the usual timetable — from then on that
     day belongs to that week alone. Editing the usual timetable writes straight
     through, exactly as before. */
  function writeDay(d){
    if(!editKey) return baseOf(d);
    if(!plan[editKey]) plan[editKey]={};
    if(!Array.isArray(plan[editKey][d])) plan[editKey][d]=JSON.parse(JSON.stringify(baseOf(d)));
    return plan[editKey][d];
  }
  function revertDay(d){
    if(!editKey || !plan[editKey]) return;
    delete plan[editKey][d];
    if(!Object.keys(plan[editKey]).length) delete plan[editKey];
  }
  function revertWeek(){ if(editKey) delete plan[editKey]; }
  function weekDirty(key){ const o=plan[key]; return !!(o && Object.keys(o).length); }

  const overlay=document.createElement('div'); overlay.className='modal-overlay';
  overlay.innerHTML=`
    <div class="modal planner">
      <div class="modal-head">🗓️ Schedule
        <div class="seg" data-mode style="margin-left:auto">
          <button data-m="plan" class="on">📅 Plan</button><button data-m="setup">⚙️ Set up</button>
        </div>
      </div>
      <!-- PLAN: one bar. Term and Week are dropdowns (rarely / occasionally touched);
           the days are a row (touched constantly). -->
      <div class="sched-tools" data-planbar>
        <div class="nav-bar">
          <select class="field sm nav-term" data-term title="Which term"></select>
          <select class="field sm nav-week" data-week title="Which week"></select>
          <div class="nav-days" data-tabs></div>
          <span class="nav-when" data-when></span>
          <button class="btn sm nav-cards" data-cards title="Subject cards — click, then drag onto a session">🎴 Cards</button>
          <div class="seg sm" data-view><button data-v="day" class="on">Day</button><button data-v="week">Week</button></div>
        </div>
      </div>
      <div class="modal-body">
        <div data-plan>
          <div data-banner></div>
          <div class="subj-tray" data-tray hidden></div>
          <div data-day-view>
            <div data-rows></div>
            <button class="btn sm" data-add style="margin-top:6px">＋ Add session</button>
          </div>
          <div data-week-view style="display:none"></div>
        </div>
        <!-- SET UP: the once-a-term things, off the daily path entirely. -->
        <div data-setup style="display:none">
          <div class="setup-sec">
            <div class="setup-h">📆 Term dates</div>
            <div class="hint" data-terms-sum></div>
            <button class="btn sm" data-dates style="margin-top:8px">Edit term dates…</button>
          </div>
          <div class="setup-sec">
            <div class="setup-h">🎴 Subject cards</div>
            <div class="hint">The cards you drag onto a session — Reading, Maths, Art. Set up once, reuse all year.</div>
            <button class="btn sm" data-subjects style="margin-top:8px">Edit subjects…</button>
          </div>
          <div class="setup-sec">
            <div class="setup-h">💾 Day templates</div>
            <div class="hint">A saved pattern of which subject sits in which slot. Times are never overwritten.</div>
            <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
              <button class="btn sm" data-tpl-save>Save current day as template</button>
              <select class="field sm" data-tpl-pick style="max-width:200px"><option value="">Apply a template…</option></select>
            </div>
          </div>
          <div class="setup-sec">
            <div class="setup-h">📋 Copy a day</div>
            <div class="hint" data-copy-ctx></div>
            <div class="row" style="gap:6px;margin-top:8px">
              <button class="btn sm" data-copy-wd>Copy to all weekdays</button>
              <button class="btn sm" data-copy-all>Copy to every day</button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <span class="hint" style="flex:1">Each session runs until the next one starts.</span>
        <button class="btn ghost" data-cancel>Cancel</button>
        <button class="btn primary" data-save>Save</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const modalEl=overlay.querySelector('.modal');
  makeModalResizable(modalEl);
  const dayView=overlay.querySelector('[data-day-view]'), weekView=overlay.querySelector('[data-week-view]');
  const tabs=overlay.querySelector('[data-tabs]'), rowsEl=overlay.querySelector('[data-rows]');
  const bannerEl=overlay.querySelector('[data-banner]');
  const termSel=overlay.querySelector('[data-term]'), weekSel=overlay.querySelector('[data-week]');
  const whenEl=overlay.querySelector('[data-when]');
  const planPane=overlay.querySelector('[data-plan]'), setupPane=overlay.querySelector('[data-setup]');
  const planBar=overlay.querySelector('[data-planbar]');

  /* ---------- the nav bar: Term ▾  Week ▾  S M T W T F S ----------
     Control type follows frequency. Term is picked once a term, week now and
     then, the day constantly — so term and week collapse into dropdowns and the
     days stay one click away. */
  function renderNav(){
    // TERM — "Usual timetable" is just another option in the list, which is the
    // honest model: it IS the thing every week starts from.
    termSel.innerHTML='';
    const mkOpt=(v,label,sel)=>{ const o=document.createElement('option'); o.value=v; o.textContent=label; o.selected=sel; return o; };
    termSel.appendChild(mkOpt('base','📋 Usual timetable', editKey===null));
    validTerms().forEach(t=>termSel.appendChild(mkOpt(String(t.n), 'Term '+t.n, editKey!==null && editTerm===t.n)));
    if(!termsReady()) termSel.appendChild(mkOpt('__setup','＋ Add term dates…', false));

    // WEEK — only meaningful once a term is chosen
    const t = editKey!==null ? validTerms().find(x=>x.n===editTerm) : null;
    weekSel.innerHTML=''; weekSel.style.display = t ? '' : 'none';
    if(t){
      const n=termWeeks(t);
      for(let w=1; w<=n; w++){
        const key=weekKey(editTerm,w);
        const isNow = !!(nowTW && nowTW.term===editTerm && nowTW.week===w);
        // the dot is how a teacher spots which weeks they've already planned
        const mark = weekDirty(key) ? ' ●' : '';
        weekSel.appendChild(mkOpt(String(w), 'Week '+w+(isNow?' (now)':'')+mark, w===editWeek));
      }
    }

    // WHEN — the quiet context line: what this selection actually means
    if(editKey===null){
      whenEl.textContent='applies to every week';
      whenEl.className='nav-when';
    }else{
      const mon=mondayOfWeek(editTerm,editWeek);
      const changed=(plan[editKey]?Object.keys(plan[editKey]):[]).length;
      whenEl.innerHTML = (mon?'week of '+esc(fmtDayDate(mon)):'')
        + (changed?` · <span class="nav-diff">${changed} day${changed>1?'s':''} changed</span>
             <button class="linkbtn" data-reset title="Put this whole week back to your usual timetable">↺ reset</button>`:'');
      whenEl.className='nav-when';
      const rb=whenEl.querySelector('[data-reset]');
      if(rb) rb.onclick=()=>{
        if(!confirm(`Reset Term ${editTerm}, Week ${editWeek} back to your usual timetable?\n\nAnything planned just for this week will be removed.`)) return;
        revertWeek(); redraw();
      };
    }
    renderTabs();
  }
  termSel.onchange=()=>{
    const v=termSel.value;
    if(v==='__setup'){ openTermDates(()=>{ const tw=termWeekFor(new Date()); if(tw){editTerm=tw.term;editWeek=tw.week;editKey=tw.key;} redraw(); }); return; }
    if(v==='base'){ editKey=null; }
    else {
      editTerm=+v;
      const t=validTerms().find(x=>x.n===editTerm);
      editWeek=Math.min(Math.max(editWeek||1,1), t?termWeeks(t):1);
      editKey=weekKey(editTerm, editWeek);
    }
    redraw();
  };
  weekSel.onchange=()=>{ editWeek=+weekSel.value; editKey=weekKey(editTerm, editWeek); redraw(); };

  /* the "this day differs" banner */
  function renderBanner(){
    bannerEl.innerHTML='';
    if(!editKey || !isOverridden(editDay, editKey)) return;
    const b=document.createElement('div'); b.className='wk-banner';
    b.innerHTML=`<span style="flex:1">✱ <b>${DOW[editDay]}</b> is planned just for this week — edits here won't touch your usual timetable.</span>
      <button class="btn sm ghost" data-revert>↺ Use usual ${DOW[editDay]}</button>`;
    b.querySelector('[data-revert]').onclick=()=>{
      if(!confirm(`Put ${DOW[editDay]} back to your usual timetable?\n\nWhat you planned for this day, in this week only, will be removed.`)) return;
      revertDay(editDay); redraw();
    };
    bannerEl.appendChild(b);
  }
  /* Set up pane: keep its summaries honest about what's currently selected */
  function renderSetup(){
    const sum=overlay.querySelector('[data-terms-sum]');
    const ts=validTerms();
    sum.innerHTML = ts.length
      ? ts.map(t=>`Term ${t.n}: ${esc(fmtDayDate(ymdToDate(t.start)))} – ${esc(fmtDayDate(ymdToDate(t.end)))} <span class="muted">(${termWeeks(t)} wks)</span>`).join('<br>')
        + '<br><span class="muted">Holidays are the gaps between terms — nothing to enter.</span>'
      : 'Not set yet. Add them and Classroom OS works out which term and week it is on its own — so a week you plan ahead shows up on the board on the day.';
    const ctx=overlay.querySelector('[data-copy-ctx]');
    ctx.innerHTML = editKey
      ? `Copies <b>${DOW[editDay]}</b> across <b>Term ${editTerm} Week ${editWeek}</b> only.`
      : `Copies <b>${DOW[editDay]}</b> across your <b>usual timetable</b> — every week.`;
  }
  function redraw(){
    renderNav(); renderBanner(); renderRows(); renderSetup();
    if(weekView.style.display!=='none') renderWeek();
  }
  function setView(v){
    overlay.querySelectorAll('[data-view] button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
    const week=v==='week';
    dayView.style.display=week?'none':'block'; weekView.style.display=week?'block':'none';
    modalEl.classList.toggle('wide',week);
    if(week){ showTray(false); renderWeek(); }   // cells are drop targets in week view; no palette needed
    cardsBtn.style.display = week ? 'none' : '';
  }
  overlay.querySelectorAll('[data-view] button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
  function renderWeek(){
    const todayD=new Date().getDay();
    const orient = SETTINGS.weekOrient==='rows' ? 'rows' : 'cols';
    weekView.innerHTML='';
    const folded=weekCollapsedList();
    const hint=document.createElement('div'); hint.className='week-hint';
    hint.innerHTML=`<span style="flex:1">📝 detail · 🔗 links · ⌃ fold a subject away — tap a day to open its full editor.</span>
      ${folded.length?`<button class="wk-foldchip" data-unfold title="Bring every folded subject back">🗕 ${folded.length} folded — show all</button>`:''}
      <div class="seg wk-orient"><button data-o="cols"${orient==='cols'?' class="on"':''} title="Days across as columns">▥ Columns</button><button data-o="rows"${orient==='rows'?' class="on"':''} title="Days stacked as rows — sessions side by side">▤ Rows</button></div>`;
    weekView.appendChild(hint);
    hint.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{ SETTINGS.weekOrient=b.dataset.o; saveSettings(); renderWeek(); });
    const unfold=hint.querySelector('[data-unfold]');
    if(unfold) unfold.onclick=()=>{ SETTINGS.weekCollapsed=[]; saveSettings(); renderWeek(); };
    (orient==='rows'?renderWeekRows:renderWeekCols)(todayD);
  }
  function dayList(d){ return readDay(d).slice().sort((a,b)=>(a.start||'').localeCompare(b.start||'')); }
  function jumpDay(d){ editDay=d; setView('day'); renderBanner(); renderTabs(); renderRows(); }
  function addSession(d){ writeDay(d).push({emoji:'',label:'New session',detail:'',start:'09:00',links:[]}); renderWeek(); }
  /* Sun..Sat label, plus the real date when we're planning a specific week —
     "Wed 12 Aug" is what a teacher matches an excursion notice against. */
  function headLabel(d){
    const star = (editKey && isOverridden(d, editKey)) ? ' <span class="dt-star" title="Planned separately">✱</span>' : '';
    if(!editKey) return DOW[d]+star;
    const dt=dateOfWeekday(editTerm, editWeek, d);
    return DOW[d]+star+(dt?`<span class="dt-date">${esc(fmtDayDate(dt))}</span>`:'');
  }
  function isToday(d){
    if(!editKey) return d===new Date().getDay();
    return !!(nowTW && nowTW.term===editTerm && nowTW.week===editWeek && d===new Date().getDay());
  }
  function renderWeekCols(todayD){
    const grid=document.createElement('div'); grid.className='week-grid';
    ORDER.forEach(d=>{
      const col=document.createElement('div'); col.className='week-col';
      const head=document.createElement('div'); head.className='week-col-head'+(isToday(d)?' today':''); head.innerHTML=headLabel(d); head.title='Open '+DOW[d]+' in the day editor';
      head.onclick=()=>jumpDay(d);
      col.appendChild(head);
      const bodyEl=document.createElement('div'); bodyEl.className='week-body';
      dayList(d).forEach(s=> bodyEl.appendChild(buildWeekCell(d,s)));
      const add=document.createElement('button'); add.className='wc-addsession'; add.textContent='＋ session';
      add.onclick=()=>addSession(d);
      bodyEl.appendChild(add);
      col.appendChild(bodyEl); grid.appendChild(col);
    });
    weekView.appendChild(grid);
  }
  function renderWeekRows(todayD){
    const rows=document.createElement('div'); rows.className='week-rows';
    ORDER.forEach(d=>{
      const row=document.createElement('div'); row.className='week-drow';
      const head=document.createElement('div'); head.className='week-drow-head'+(isToday(d)?' today':''); head.innerHTML=headLabel(d); head.title='Open '+DOW[d]+' in the day editor';
      head.onclick=()=>jumpDay(d);
      row.appendChild(head);
      const bodyEl=document.createElement('div'); bodyEl.className='week-drow-body';
      dayList(d).forEach(s=> bodyEl.appendChild(buildWeekCell(d,s)));
      const add=document.createElement('button'); add.className='wc-addsession wc-addh'; add.textContent='＋'; add.title='Add session';
      add.onclick=()=>addSession(d);
      bodyEl.appendChild(add);
      row.appendChild(bodyEl); rows.appendChild(row);
    });
    weekView.appendChild(rows);
  }
  /* An edit to a cell must land in the layer being edited. `s` came from the READ
     layer, which may be the shared base timetable — mutating it directly would
     rewrite every week. So: fork the day, then re-find this session inside the
     fork (by identity where we can, by position otherwise) and edit THAT. */
  function forked(d, s){
    if(!editKey || isOverridden(d, editKey)) return s;     // already the right object
    const before = readDay(d);
    const idx = before.indexOf(s);
    const after = writeDay(d);                              // deep copy of `before`
    return (idx>=0 && after[idx]) ? after[idx] : (after.find(x=>x.start===s.start && x.label===s.label) || s);
  }
  function buildWeekCell(d, s){
    if(!s.links) s.links=[];
    // Folded subject: one thin line instead of a card. Click anywhere on it to unfold.
    if(weekIsCollapsed(s.label, weekCollapsedList())){
      const strip=document.createElement('div'); strip.className='wc-min';
      strip.title='Folded — click to show '+(s.label||'this session')+' again';
      strip.innerHTML=`<span class="wcm-time">${esc(s.start||'')}</span><span>${esc(s.emoji||'')}</span><span class="wcm-name">${esc(s.label||'')}</span><span style="opacity:.6">⌄</span>`;
      strip.onclick=()=>{ SETTINGS.weekCollapsed=weekToggleCollapse(s.label, weekCollapsedList()); saveSettings(); renderWeek(); };
      return strip;
    }
    const cell=document.createElement('div'); cell.className='wc';
    makeSubjDrop(cell, subj=>{
      const t=forked(d, s);
      if(subj==='__clear'){ t.subjId=null; t.emoji=''; t.label=''; t.links=(t.links||[]).filter(l=>!l._fromSubj); }
      else applySubjectToSession(t, subj);
      renderWeek();
    });
    // row 1: time · emoji · fold · delete
    const r1=document.createElement('div'); r1.className='wc-r1';
    r1.innerHTML=`<input type="time" class="wc-time" value="${s.start||'09:00'}"><input class="wc-emoji" value="${esc(s.emoji||'')}" placeholder="🙂" maxlength="3"><button class="wc-fold" title="Fold this subject away on every day">⌃</button><button class="wc-x" title="Remove session">✕</button>`;
    // fork once, on the first edit; from then on `s` IS the week's own copy
    const mut=fn=>{ const t=forked(d,s); s=t; fn(t); };
    r1.querySelector('.wc-time').oninput=e=>mut(t=>t.start=e.target.value);
    r1.querySelector('.wc-emoji').oninput=e=>mut(t=>t.emoji=e.target.value);
    upgradeEmojiInput(r1.querySelector('.wc-emoji'));
    r1.querySelector('.wc-fold').onclick=()=>{
      if(!weekCollapseKey(s.label)){ toast({emoji:'🗕',title:'Give it a title first',msg:'A session needs a name before it can be folded away.',ms:3000}); return; }
      SETTINGS.weekCollapsed=weekToggleCollapse(s.label, weekCollapsedList()); saveSettings(); renderWeek();
    };
    r1.querySelector('.wc-x').onclick=()=>{
      const t=forked(d,s); const arr=(editKey&&isOverridden(d,editKey))?plan[editKey][d]:baseOf(d);
      const i=arr.indexOf(t); if(i>=0) arr.splice(i,1);
      renderWeek();
    };
    cell.appendChild(r1);
    // row 2: title · detail icon · links icon
    const r2=document.createElement('div'); r2.className='wc-r2';
    r2.innerHTML=`<input class="wc-name" value="${esc(s.label||'')}" placeholder="Title"><button class="wc-ic wc-detbtn" title="Lesson detail">📝</button><button class="wc-ic wc-resbtn" title="Resource links">🔗<span class="wc-badge"></span></button>`;
    r2.querySelector('.wc-name').oninput=e=>mut(t=>t.label=e.target.value);
    const detBtn=r2.querySelector('.wc-detbtn'), resBtn=r2.querySelector('.wc-resbtn'), badge=r2.querySelector('.wc-badge');
    cell.appendChild(r2);
    const exp=document.createElement('div'); exp.className='wc-exp'; exp.style.display='none'; cell.appendChild(exp);
    let open=null;
    function updIcons(){
      detBtn.classList.toggle('has', !!(s.detail&&s.detail.trim()));
      const n=s.links.filter(l=>l&&l.url&&l.url.trim()).length;
      resBtn.classList.toggle('has', n>0); badge.textContent=n; badge.classList.toggle('show', n>0);
      detBtn.classList.toggle('open', open==='detail'); resBtn.classList.toggle('open', open==='res');
    }
    function close(){ open=null; exp.style.display='none'; exp.innerHTML=''; updIcons(); }
    function openDetail(){
      open='detail'; exp.style.display='block'; exp.innerHTML='';
      const ta=document.createElement('textarea'); ta.className='wc-detin'; ta.value=s.detail||''; ta.placeholder='Lesson detail — e.g. Using capital letters';
      ta.oninput=e=>{ mut(t=>t.detail=e.target.value); };
      exp.appendChild(ta); ta.focus(); updIcons();
    }
    function openRes(){ open='res'; exp.style.display='block'; renderRes(); updIcons(); }
    function renderRes(){
      exp.innerHTML='';
      const wrap=document.createElement('div'); wrap.className='wc-reslist';
      s.links.forEach((lk,j)=>{
        const chip=document.createElement('div'); chip.className='res-chip';
        chip.innerHTML=`<button class="res-open" title="Open in new tab">🔗 ${esc(lk.label||lk.url||'link')}</button><button class="res-mini res-edit" title="Edit">✎</button><button class="res-mini res-x" title="Remove">✕</button>`;
        chip.querySelector('.res-open').onclick=()=>{ let u=lk.url; if(!u)return; if(!/^https?:\/\//i.test(u))u='https://'+u; window.open(u,'_blank','noopener'); };
        chip.querySelector('.res-edit').onclick=()=>editRes(j);
        chip.querySelector('.res-x').onclick=()=>{ mut(t=>t.links.splice(j,1)); renderRes(); updIcons(); };
        wrap.appendChild(chip);
      });
      const add=document.createElement('button'); add.className='res-add'; add.textContent='＋ resource';
      add.onclick=()=>{ mut(t=>t.links.push({label:'',url:''})); editRes(s.links.length-1); };
      wrap.appendChild(add); exp.appendChild(wrap);
    }
    function editRes(j){
      // `mut` may have replaced `s` with the week's forked copy, so read the link
      // back out of the CURRENT s rather than trusting a stale reference.
      const lk=s.links[j]; if(!lk) return;
      exp.innerHTML='';
      const box=document.createElement('div'); box.className='res-edit-box';
      box.innerHTML=`<input placeholder="Button label" value="${esc(lk.label||'')}"><input placeholder="https://… link" value="${esc(lk.url||'')}"><div class="row"><button class="btn sm primary" data-ok>Done</button><button class="btn sm ghost" data-rm>Remove</button></div>`;
      const ins=box.querySelectorAll('input');
      ins[0].oninput=e=>mut(t=>t.links[j].label=e.target.value);
      ins[1].oninput=e=>mut(t=>t.links[j].url=e.target.value);
      box.querySelector('[data-ok]').onclick=()=>{ if(!lk.url||!lk.url.trim()) mut(t=>t.links.splice(j,1)); renderRes(); updIcons(); };
      box.querySelector('[data-rm]').onclick=()=>{ mut(t=>t.links.splice(j,1)); renderRes(); updIcons(); };
      exp.appendChild(box); ins[1].focus();
    }
    detBtn.onclick=()=>{ open==='detail'?close():openDetail(); };
    resBtn.onclick=()=>{ open==='res'?close():openRes(); };
    updIcons();
    return cell;
  }
  function renderTabs(){
    tabs.innerHTML='';
    ORDER.forEach(d=>{
      const b=document.createElement('button');
      b.className='nav-day'+(d===editDay?' on':'')+(isToday(d)?' today':'')
        +((editKey && isOverridden(d,editKey))?' diff':'');
      b.textContent=DOW[d].slice(0,1);   // S M T W T F S — the row has to stay narrow
      const dt = editKey ? dateOfWeekday(editTerm, editWeek, d) : null;
      b.title = DOW[d] + (dt?' — '+fmtDayDate(dt):'')
        + (isToday(d)?' (today)':'')
        + ((editKey && isOverridden(d,editKey))?'\nPlanned just for this week':'');
      b.onclick=()=>{ editDay=d; renderNav(); renderBanner(); renderRows(); renderSetup(); };
      tabs.appendChild(b);
    });
  }
  function renderRows(){
    const list=readDay(editDay);
    rowsEl.innerHTML='';
    if(!list.length) rowsEl.innerHTML='<div class="muted" style="margin-bottom:6px">No sessions for '+DOW[editDay]+' yet.</div>';
    list.forEach((s,i)=>{
      if(!s.links) s.links=[];
      const wrap=document.createElement('div');
      wrap.className='sched-slot';
      // same fork-on-first-edit rule as the week cells
      const mut=fn=>{ const t=forked(editDay,s); s=t; fn(t); };
      makeSubjDrop(wrap, subj=>{
        const t=forked(editDay, s);
        if(subj==='__clear'){ t.subjId=null; t.emoji=''; t.label=''; t.links=(t.links||[]).filter(l=>!l._fromSubj); }
        else applySubjectToSession(t, subj);
        renderRows();
      });
      const r=document.createElement('div'); r.className='sched-row';
      r.innerHTML=`<input type="time" class="field" data-start value="${s.start||'09:00'}">
        <input class="field emoji-in" data-emoji value="${esc(s.emoji||'')}" placeholder="🙂" maxlength="3">
        <input class="field" data-label value="${esc(s.label||'')}" placeholder="Session" style="flex:1">
        <button class="btn sm" data-links title="Resource links">🔗${s.links.length?' '+s.links.length:''}</button>
        <button class="x" title="Remove">✕</button>`;
      r.querySelector('[data-start]').oninput=e=>mut(t=>t.start=e.target.value);
      r.querySelector('[data-emoji]').oninput=e=>mut(t=>t.emoji=e.target.value);
      upgradeEmojiInput(r.querySelector('[data-emoji]'));
      r.querySelector('[data-label]').oninput=e=>mut(t=>t.label=e.target.value);
      r.querySelector('.x').onclick=()=>{
        const t=forked(editDay,s);
        const arr=(editKey&&isOverridden(editDay,editKey))?plan[editKey][editDay]:baseOf(editDay);
        const j=arr.indexOf(t); if(j>=0) arr.splice(j,1);
        renderRows();
      };
      const det=document.createElement('input'); det.className='sched-detail-in'; det.dataset.detail='1';
      det.value=s.detail||''; det.placeholder='Lesson detail — e.g. Using capital letters (optional)';
      det.oninput=e=>mut(t=>t.detail=e.target.value);
      const la=document.createElement('div'); la.className='links-area'; la.style.display='none';
      function updCount(){ r.querySelector('[data-links]').textContent='🔗'+(s.links.length?' '+s.links.length:''); }
      function renderLinks(){
        la.innerHTML='<div class="hint" style="margin-bottom:6px">Buttons that pop out when hovering this session. They open in a new tab.</div>';
        s.links.forEach((lk,j)=>{ const lr=document.createElement('div'); lr.className='link-row';
          lr.innerHTML=`<input class="field" data-llabel placeholder="Button label" value="${esc(lk.label||'')}" style="flex:1">
            <input class="field" data-lurl placeholder="https://… or paste a link" value="${esc(lk.url||'')}" style="flex:2">
            <button class="x" title="Remove">✕</button>`;
          lr.querySelector('[data-llabel]').oninput=e=>mut(t=>t.links[j].label=e.target.value);
          lr.querySelector('[data-lurl]').oninput=e=>mut(t=>t.links[j].url=e.target.value);
          lr.querySelector('.x').onclick=()=>{ mut(t=>t.links.splice(j,1)); renderLinks(); updCount(); };
          la.appendChild(lr); });
        const add=document.createElement('button'); add.className='btn sm'; add.textContent='＋ Add link';
        add.onclick=()=>{ mut(t=>t.links.push({label:'',url:''})); renderLinks(); updCount(); };
        la.appendChild(add);
      }
      r.querySelector('[data-links]').onclick=()=>{ const open=la.style.display==='none'; la.style.display=open?'block':'none'; if(open)renderLinks(); };
      wrap.appendChild(r); wrap.appendChild(det); wrap.appendChild(la); rowsEl.appendChild(wrap);
    });
  }
  /* Plan vs Set up. The nav bar belongs to Plan — in Set up there is no
     "which week", so showing a week picker there would be a lie. */
  function setMode(m){
    const plan=(m!=='setup');
    planPane.style.display = plan?'':'none';
    setupPane.style.display= plan?'none':'';
    planBar.style.display  = plan?'':'none';
    overlay.querySelectorAll('[data-mode] button').forEach(b=>b.classList.toggle('on', b.dataset.m===m));
    if(!plan) renderSetup();
  }
  overlay.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
  overlay.querySelector('[data-dates]').onclick=()=>openTermDates(()=>{
    const tw=termWeekFor(new Date());
    if(tw && editKey===null){ /* leave their selection alone */ }
    redraw();
  });
  overlay.querySelector('[data-add]').onclick=()=>{ writeDay(editDay).push({emoji:'',label:'',detail:'',start:'09:00',links:[]}); redraw(); };
  /* Copy stays inside the layer you're editing: copying a day while planning
     Week 2 fills Week 2's days, not the usual timetable's. */
  const copyTo=(list,msg)=>{
    const src=JSON.stringify(readDay(editDay)||[]);
    list.forEach(d=>{ const tgt=writeDay(d); tgt.length=0; JSON.parse(src).forEach(x=>tgt.push(x)); });
    redraw(); flash(msg);
  };
  overlay.querySelector('[data-copy-wd]').onclick=()=>copyTo([1,2,3,4,5],'Copied to weekdays');
  overlay.querySelector('[data-copy-all]').onclick=()=>copyTo([0,1,2,3,4,5,6],'Copied to every day');
  function flash(t){ const s=overlay.querySelector('[data-save]'); const o=s.textContent; s.textContent=t; setTimeout(()=>s.textContent=o,1200); }
  // ---------- subject tray + day templates ----------
  const tray=overlay.querySelector('[data-tray]'), tplPick=overlay.querySelector('[data-tpl-pick]');
  const cardsBtn=overlay.querySelector('[data-cards]');
  /* The tray is a palette you deploy, not permanent chrome — same gesture as the
     rail's 🎴 button. Hidden by default; opens over the content; folds itself in
     Week view (every cell is already a drop target there) and the instant a drag
     starts (you don't need the palette while carrying a card to a slot). */
  let trayOpen=false;
  function renderTray(){
    tray.innerHTML='';
    if(!SUBJECTS.length){ tray.innerHTML='<span class="hint">No subject cards yet — add some in ⚙️ Set up → Subjects.</span>'; return; }
    SUBJECTS.forEach(s=>tray.appendChild(makeSubjChip(s)));
    const clr=document.createElement('div'); clr.className='subj-chip subj-clear'; clr.draggable=true;
    clr.innerHTML='<span class="subj-emoji">🚫</span><span class="subj-name">Clear</span>';
    clr.title='Drag onto a session to empty it';
    clr.addEventListener('dragstart',e=>{ e.dataTransfer.setData('text/subject','__clear'); e.dataTransfer.effectAllowed='copy'; });
    tray.appendChild(clr);
  }
  function showTray(on){
    // Week view: cells are drop targets, so the palette is never shown there.
    const canShow = on && weekView.style.display==='none';
    trayOpen = canShow;
    tray.hidden = !canShow;
    if(canShow) renderTray();
    cardsBtn.classList.toggle('on', canShow);
  }
  cardsBtn.onclick=()=>showTray(!trayOpen);
  // fold the palette the moment a card is picked up
  overlay.addEventListener('dragstart',e=>{
    try{ if([...e.dataTransfer.types].includes('text/subject')) showTray(false); }catch(_){}
  });
  function renderTplPick(){
    tplPick.innerHTML='<option value="">Apply template…</option>'
      + SCHED_TPL.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')
      + (SCHED_TPL.length?'<option value="__manage">— Manage templates…</option>':'');
  }
  overlay.querySelector('[data-subjects]').onclick=()=>openSubjectsEditor(()=>{ if(trayOpen)renderTray(); renderRows(); if(weekView.style.display!=='none')renderWeek(); });
  overlay.querySelector('[data-tpl-save]').onclick=()=>{
    const list=readDay(editDay)||[];
    if(!list.length){ flash('Nothing to save'); return; }
    const nm=prompt('Name this template:', DOW[editDay]+' plan');
    if(nm===null) return;
    const name=(nm||'').trim()||'Untitled';
    const ex=SCHED_TPL.find(t=>t.name.toLowerCase()===name.toLowerCase());
    const slots=tplFromDay(list);
    if(ex){ if(!confirm(`Replace the existing "${ex.name}" template?`)) return; ex.slots=slots; }
    else SCHED_TPL.push({id:'t'+Date.now().toString(36), name, slots});
    Store.set('sched_tpl', SCHED_TPL); renderTplPick(); flash('Template saved');
  };
  tplPick.onchange=()=>{
    const v=tplPick.value; tplPick.value='';
    if(!v) return;
    if(v==='__manage'){ manageTpl(); return; }
    const t=SCHED_TPL.find(x=>x.id===v); if(!t) return;
    if(!readDay(editDay).length){ alert('Add some time slots to this day first — a template only fills in which subject goes where.'); return; }
    const where = editKey ? `${DOW[editDay]} of Term ${editTerm} Week ${editWeek}` : `${DOW[editDay]} in your usual timetable`;
    const n=readDay(editDay).length;
    if(!confirm(`Fill ${where} (${n} session${n>1?'s':''}) using "${t.name}"?\n\nTimes stay as they are — only the subjects change.`)) return;
    const hasDetail=readDay(editDay).some(s=>(s.detail||'').trim());
    const wipe=hasDetail ? confirm('Also clear the existing lesson details?\n\nOK = fresh start for a new week.\nCancel = keep what you have written.') : false;
    applyTplToDay(writeDay(editDay), t.slots, wipe);   // fork first — templates are an edit
    redraw(); flash('Applied "'+t.name+'"');
  };
  function manageTpl(){
    const ov=document.createElement('div'); ov.className='modal-overlay';
    ov.innerHTML=`<div class="modal" style="width:min(460px,94vw)">
      <div class="modal-head">📋 Day templates<button class="x" data-close style="margin-left:auto">✕</button></div>
      <div class="modal-body"><div data-tl></div></div>
      <div class="modal-foot"><button class="btn primary" data-close style="margin-left:auto">Done</button></div></div>`;
    document.body.appendChild(ov);
    const tl=ov.querySelector('[data-tl]');
    function draw(){
      tl.innerHTML='';
      if(!SCHED_TPL.length){ tl.innerHTML='<div class="hint">No templates saved yet.</div>'; return; }
      SCHED_TPL.forEach((t,i)=>{
        const filled=t.slots.filter(Boolean).length;
        const r=document.createElement('div'); r.className='row'; r.style.marginBottom='6px';
        r.innerHTML=`<b style="flex:1">${esc(t.name)}</b><span class="hint">${filled}/${t.slots.length} filled</span>
          <button class="btn sm ghost" data-rn>✎</button><button class="btn sm danger ghost" data-rm>🗑</button>`;
        r.querySelector('[data-rn]').onclick=()=>{ const n=prompt('Rename template:', t.name); if(n&&n.trim()){ t.name=n.trim(); Store.set('sched_tpl',SCHED_TPL); draw(); renderTplPick(); } };
        r.querySelector('[data-rm]').onclick=()=>{ SCHED_TPL.splice(i,1); Store.set('sched_tpl',SCHED_TPL); draw(); renderTplPick(); };
        tl.appendChild(r);
      });
    }
    draw();
    ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>ov.remove());
    ov.onclick=e=>{ if(e.target===ov) ov.remove(); };
  }
  renderTplPick();   // tray renders lazily when 🎴 Cards is opened
  const close=()=>overlay.remove();
  overlay.querySelector('[data-cancel]').onclick=close;
  overlay.addEventListener('mousedown',e=>{ if(e.target===overlay)close(); });
  const tidy=list=>(list||[]).filter(s=>s.start)
    .map(s=>({...s, links:(s.links||[]).filter(l=>l && l.url && l.url.trim())}))
    .sort((a,b)=>a.start.localeCompare(b.start));
  overlay.querySelector('[data-save]').onclick=()=>{
    Object.keys(base).forEach(d=>{ base[d]=tidy(base[d]); });
    // Prune. An override that ended up identical to the usual timetable is not a
    // plan — it's noise. Dropping it keeps storage small and stops a week showing
    // a "planned" dot for a change that was made and then undone.
    Object.keys(plan).forEach(k=>{
      const wk=plan[k];
      if(!wk || typeof wk!=='object'){ delete plan[k]; return; }
      Object.keys(wk).forEach(d=>{
        wk[d]=tidy(wk[d]);
        if(JSON.stringify(wk[d])===JSON.stringify(base[d]||[])) delete wk[d];
      });
      if(!Object.keys(wk).length) delete plan[k];
    });
    SCHEDULE.days=base; WEEKPLAN=plan;
    Store.set('schedule',SCHEDULE); Store.set('weekplan',WEEKPLAN);
    close(); renderSchedule(); if(onSaved)onSaved();
  };
  redraw();
}

GUIDES.schedule = {
  what:'Your day on screen — and the fixed frame everything else hangs off.',
  how:[
    '<b>Bell times</b> are the shape of your day (S1, Recess, S2…). Set once, rarely change.',
    '<b>Subject cards</b> are what goes <i>in</i> those slots — drag Reading, Maths, Art onto a session like a velcro board.',
    '<b>Templates</b> save which subject sits in which slot, so you can reuse a standard week. Times are never overwritten.',
    '<b>Terms & weeks</b> — add your term dates once, then click any Term/Week to plan ahead. Every week starts from your usual timetable; change a day and it changes <i>that week only</i>. The board picks the right week up automatically on the day.',
    'The <b>day list</b> down the side shows today and moves along by itself. The buttons under it open your subject cards, change the day, or tuck the list away. When it is tucked away, the clock says what is on now, and a tap on the clock brings it back.'
  ],
  tip:'Editing the week? Switch the editor to <b>▤ Rows</b> — busy days scroll sideways instead of making the grid huge.',
  coach:'Two things live here: <b>bell times</b> (the slots) and <b>subject cards</b> (what fills them). Tap the cards button under the day list, then drag a card onto a session.'
};
