/* ============================================================
   TASK GRID — STUDENT VIEW (single front-of-room iPad)
   A full-screen, stripped-down board: tap a name to advance, ↺ to step back —
   the SAME interaction as the teacher's board. Teacher notes show but can't be
   edited here. Polls GridSyncAPI so the teacher's changes appear; pushes taps
   back so the laptop reflects them. Unhosted, it still works as a local mirror
   (same device) so the layout can be tried before hosting. ================= */
function openGridStudentView(boardId){
  document.body.classList.add('grid-student-mode');
  let host=document.getElementById('grid-student');
  if(!host){ host=document.createElement('div'); host.id='grid-student'; document.body.appendChild(host); }
  let board=null, saving=false, pullTimer=null;

  async function loadBoard(){
    if(GridSyncAPI.live()){
      const row=await GridSyncAPI.pull(boardId);
      if(row){ board={id:row.id,name:row.name,stages:row.stages||[],status:row.status||{},notes:row.notes||{}}; return; }
    }
    const g=await Store.get('grid', null);
    if(g && g.boards){ board = g.boards.find(b=>b.id===boardId) || g.boards[0]; }
  }
  async function persist(){
    if(GridSyncAPI.live()){ saving=true; await GridSyncAPI.push(board); saving=false; }
    else {
      const g=await Store.get('grid', null);
      if(g && g.boards){ const i=g.boards.findIndex(b=>b.id===board.id); if(i>=0){ g.boards[i]=board; await Store.set('grid', g); } }
    }
  }
  const noteKey=(name,idx)=>name+'\u0000'+idx;

  function render(){
    if(!board){ host.innerHTML='<div class="gs-empty">Loading board…</div>'; return; }
    const last=board.stages.length-1;
    const cards=(STUDENTS.length?studentList():Object.keys(board.status)).map(name=>{
      const idx=Math.min(board.status[name]||0,last), stage=board.stages[idx]||{emoji:'',label:''}, done=idx>=last;
      const note=(board.notes||{})[noteKey(name,idx)]||'';
      return `<div class="gs-card${done?' done':''}${note?' has-note':''}" data-name="${esc(name)}">
        <button class="gs-back" title="Step back" data-back>↺</button>
        <div class="gs-emoji">${stage.emoji||''}</div>
        <div class="gs-name">${esc(name)}</div>
        <div class="gs-stage">${esc(stage.label||'')}${done?' ✓':''}</div>
        ${note?`<div class="gs-note">✎ ${esc(note)}</div>`:''}
      </div>`;
    }).join('');
    host.innerHTML=`
      <div class="gs-head">
        <div class="gs-title">${esc(board.name||'Task board')}</div>
        <div class="gs-track">${board.stages.map(s=>`${s.emoji} ${esc(s.label)}`).join(' <span class="gs-arrow">→</span> ')}</div>
        <button class="gs-full" title="Fullscreen" data-full>⛶</button>
        <button class="gs-exit" title="Exit student view" data-exit>✕</button>
      </div>
      <div class="gs-grid">${cards||'<div class="gs-empty">No students on this board yet.</div>'}</div>
      <div class="gs-foot">Tap your name to move forward · ↺ to step back${GridSyncAPI.live()?'':' · <b>◐ Lite mode</b> (same device only)'}</div>`;

    host.querySelectorAll('.gs-card').forEach(card=>{
      const name=card.dataset.name;
      card.onclick=e=>{ if(e.target.closest('[data-back]'))return;
        const cur=board.status[name]||0; if(cur<last){ board.status[name]=cur+1; tone(board.status[name]>=last?'chime':'blip'); render(); persist(); } };
      card.querySelector('[data-back]').onclick=e=>{ e.stopPropagation();
        const cur=board.status[name]||0; if(cur>0){ board.status[name]=cur-1; render(); persist(); } };
    });
    host.querySelector('[data-full]').onclick=()=>requestDocFull();
    host.querySelector('[data-exit]').onclick=()=>closeGridStudentView();
  }

  async function refresh(){ await loadBoard(); render(); }
  refresh();
  if(GridSyncAPI.live()) pullTimer=setInterval(async()=>{ if(!saving){ const row=await GridSyncAPI.pull(boardId);
    if(row){ board={id:row.id,name:row.name,stages:row.stages||[],status:row.status||{},notes:row.notes||{}}; render(); } } }, 4000);
  host._cleanup=()=>{ if(pullTimer) clearInterval(pullTimer); };
}
function closeGridStudentView(){
  const host=document.getElementById('grid-student');
  if(host){ if(host._cleanup)host._cleanup(); host.remove(); }
  document.body.classList.remove('grid-student-mode');
  try{ if(typeof URL!=='undefined' && history.replaceState){ const u=new URL(location.href); u.searchParams.delete('grid'); u.searchParams.delete('board'); history.replaceState(null,'',u.toString()); } }catch(e){}
}

/* ============================================================
   APP: TASK GRID — multiple boards, each with ordered stages
   GRID = { active:id, boards:[{id,name,stages:[{emoji,label}],status:{}}] }
   ============================================================ */
function activeBoard(){ return GRID.boards.find(b=>b.id===GRID.active) || GRID.boards[0]; }
function buildTaskGrid(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div class="row">
        <select class="field" data-board style="flex:1"></select>
        <button class="btn sm" data-new title="New task board">＋</button>
        <button class="btn sm" data-rename title="Rename">✎</button>
        <button class="btn sm danger" data-del title="Delete board">🗑</button>
      </div>
      <div data-name-panel style="display:none">
        <div class="row"><input class="field" data-name-input placeholder="Board name (e.g. Writing, Maths)">
          <button class="btn primary sm" data-name-ok>OK</button>
          <button class="btn sm ghost" data-name-cancel>Cancel</button></div>
      </div>
      <div class="row" style="justify-content:space-between">
        <div class="stage-track" data-track style="flex:1"></div>
        <button class="btn sm" data-ipad title="Show a QR so a front-of-room iPad can open this board">📲 iPad${backendLive()?'':' <span class="lite-dot" title="Lite mode — same-device only until hosted">◐</span>'}</button>
        <button class="btn sm" data-edit>Edit steps</button>
      </div>
      <div data-editor style="display:none">
        <div class="hint" style="margin-bottom:6px">One step per line, in order. Start each line with an emoji, then the label. e.g. <b>📝 Planning</b></div>
        <textarea class="field" data-stages placeholder="📝 Planning&#10;✏️ Beginning&#10;📖 Middle&#10;🏁 End&#10;⭐ Publish" style="min-height:120px"></textarea>
        <div class="row" style="margin-top:6px"><button class="btn primary sm" data-save-stages>Save steps</button>
          <button class="btn sm danger ghost" data-reset-all>Reset students on this board</button></div>
      </div>
      <div class="grid-wrap" data-grid style="flex:1;overflow:auto;align-content:start"></div>
      <div class="hint">Tap a student to advance · ↺ (top-left of card) to step back. Each board remembers its own progress, saved across days.</div>
    </div>`;

  const sel=body.querySelector('[data-board]');
  const track=body.querySelector('[data-track]'), gridEl=body.querySelector('[data-grid]');
  const ed=body.querySelector('[data-editor]'), ta=body.querySelector('[data-stages]');
  const namePanel=body.querySelector('[data-name-panel]'), nameInput=body.querySelector('[data-name-input]');
  let nameMode='new';

  function save(){ Store.set('grid', GRID); if(GridSyncAPI.live()) GridSyncAPI.push(activeBoard()); }
  function renderBoards(){
    sel.innerHTML=GRID.boards.map(b=>`<option value="${b.id}"${b.id===GRID.active?' selected':''}>${esc(b.name)}</option>`).join('');
  }
  function renderTrack(){
    const bd=activeBoard(); track.innerHTML='';
    if(!bd.stages.length){track.innerHTML='<span class="muted">No steps yet — tap "Edit steps".</span>';return;}
    bd.stages.forEach((s,i)=>{
      const chip=document.createElement('span');chip.className='stage-chip';chip.innerHTML=`${s.emoji} ${esc(s.label)}`;track.appendChild(chip);
      if(i<bd.stages.length-1){const a=document.createElement('span');a.className='stage-arrow';a.textContent='→';track.appendChild(a);}
    });
  }
  /* Per-student sticky notes, keyed to the student AND their current step, so a
     "fix punctuation" note belongs to the piece they're on now and doesn't follow
     them to the next step. Stored on the board: bd.notes = { "name\u0000stageIdx": "text" }.
     Ticking a note off clears it (one click). Absent notes = no change on upgrade. */
  const noteKey=(name,idx)=>name+'\u0000'+idx;
  function getNote(name,idx){ const n=activeBoard().notes; return (n&&n[noteKey(name,idx)])||''; }
  function setNote(name,idx,txt){
    const bd=activeBoard(); if(!bd.notes) bd.notes={};
    const k=noteKey(name,idx), t=(txt||'').trim();
    if(t) bd.notes[k]=t; else delete bd.notes[k];
    save();
  }
  function renderGrid(){
    const bd=activeBoard(); gridEl.innerHTML='';
    if(!STUDENTS.length){gridEl.innerHTML='<div class="empty" style="grid-column:1/-1">Add a class list in Settings ⚙️ to use the grid.</div>';return;}
    if(!bd.stages.length){gridEl.innerHTML='<div class="empty" style="grid-column:1/-1">Set up this board\u2019s steps first 🙂</div>';return;}
    const last=bd.stages.length-1;
    studentList().forEach(name=>{
      const idx=Math.min(bd.status[name]||0,last), stage=bd.stages[idx], done=idx>=last;
      const note=getNote(name,idx);
      const card=document.createElement('div');card.className='grid-card'+(done?' done':'')+(note?' has-note':'');
      card.innerHTML=`<button class="gc-back" title="Step back">↺</button>
        <button class="gc-addnote" title="Add a note">✎</button>
        <div class="gc-emoji">${stage.emoji}</div><div class="gc-name">${esc(name)}</div>
        <div class="gc-stage">${esc(stage.label)}${done?' ✓':''}</div>
        ${note?`<button class="gc-note" title="Tick off — done">${esc(note)} <span class="gc-note-tick">✓</span></button>`:''}`;
      // advancing a step: click the card body (not the mini-buttons or the note)
      card.onclick=e=>{ if(e.target.closest('.gc-back')||e.target.closest('.gc-addnote')||e.target.closest('.gc-note')||e.target.closest('.gc-note-edit'))return;
        const cur=bd.status[name]||0; if(cur<last){bd.status[name]=cur+1;save();renderGrid();tone(bd.status[name]>=last?'chime':'blip');} };
      card.querySelector('.gc-back').onclick=()=>{ const cur=bd.status[name]||0; if(cur>0){bd.status[name]=cur-1;save();renderGrid();} };
      // tick off = clear the note, one click
      const nb=card.querySelector('.gc-note');
      if(nb) nb.onclick=e=>{ e.stopPropagation(); setNote(name,idx,''); tone('blip'); renderGrid(); };
      card.querySelector('.gc-addnote').onclick=e=>{ e.stopPropagation(); openNoteInput(card,name,idx); };
      gridEl.appendChild(card);
    });
  }
  // inline note entry — no modal. ✎ swaps in a tiny field; Enter saves, Esc/blur cancels.
  function openNoteInput(card,name,idx){
    if(card.querySelector('.gc-note-edit')) return;
    const box=document.createElement('div'); box.className='gc-note-edit';
    box.innerHTML=`<input type="text" maxlength="80" placeholder="Quick note…" value="${esc(getNote(name,idx))}">`;
    card.appendChild(box);
    const inp=box.querySelector('input'); inp.focus(); inp.select();
    const commit=save=>{ if(save) setNote(name,idx,inp.value); renderGrid(); };
    inp.onkeydown=e=>{ if(e.key==='Enter'){e.preventDefault();commit(true);} else if(e.key==='Escape'){e.preventDefault();commit(false);} };
    inp.onblur=()=>commit(true);
    inp.onclick=e=>e.stopPropagation();
  }
  function loadStageEditor(){ ta.value=activeBoard().stages.map(s=>`${s.emoji} ${s.label}`).join('\n'); }
  function renderAll(){ renderBoards(); renderTrack(); renderGrid(); loadStageEditor(); }

  sel.onchange=()=>{ GRID.active=sel.value; save(); renderTrack(); renderGrid(); loadStageEditor(); ed.style.display='none'; };

  // new / rename via inline panel (no browser prompts)
  function openName(mode){ nameMode=mode; namePanel.style.display='block';
    nameInput.value=mode==='rename'?activeBoard().name:''; nameInput.focus(); }
  body.querySelector('[data-new]').onclick=()=>openName('new');
  body.querySelector('[data-rename]').onclick=()=>openName('rename');
  body.querySelector('[data-name-cancel]').onclick=()=>namePanel.style.display='none';
  body.querySelector('[data-name-ok]').onclick=()=>{
    const v=nameInput.value.trim(); if(!v){namePanel.style.display='none';return;}
    if(nameMode==='new'){ const id='b'+Date.now();
      GRID.boards.push({id,name:v,stages:[],status:{}}); GRID.active=id; }
    else { activeBoard().name=v; }
    save(); namePanel.style.display='none'; renderAll();
  };
  nameInput && (nameInput.onkeydown=e=>{ if(e.key==='Enter')body.querySelector('[data-name-ok]').click(); });

  // delete with two-tap confirm (no browser prompts)
  const delBtn=body.querySelector('[data-del]'); let armed=false, armTimer;
  delBtn.onclick=()=>{
    if(GRID.boards.length<=1){ delBtn.textContent='⌧'; setTimeout(()=>delBtn.textContent='🗑',900); return; }
    if(!armed){ armed=true; delBtn.textContent='Sure?'; delBtn.classList.add('primary');
      armTimer=setTimeout(()=>{armed=false;delBtn.textContent='🗑';delBtn.classList.remove('primary');},2500); return; }
    clearTimeout(armTimer); armed=false; delBtn.textContent='🗑'; delBtn.classList.remove('primary');
    GRID.boards=GRID.boards.filter(b=>b.id!==GRID.active); GRID.active=GRID.boards[0].id; save(); renderAll(); ed.style.display='none';
  };

  body.querySelector('[data-edit]').onclick=()=>ed.style.display=ed.style.display==='none'?'block':'none';
  body.querySelector('[data-save-stages]').onclick=()=>{
    activeBoard().stages = ta.value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
      const m=l.match(/^(\p{Emoji}\uFE0F?(?:\u200D\p{Emoji})*)\s*(.*)$/u);
      return (m && m[2]) ? {emoji:m[1],label:m[2]} : {emoji:'•',label:l};
    });
    save(); renderTrack(); renderGrid(); ed.style.display='none';
  };
  body.querySelector('[data-reset-all]').onclick=()=>{ activeBoard().status={}; save(); renderGrid(); };

  // 📲 iPad: show a QR + link so a single front-of-room iPad opens the student view
  body.querySelector('[data-ipad]').onclick=()=>openGridQR(activeBoard());

  // teacher-side sync: pull the shared board on a timer so a student's taps on the
  // iPad appear here. Only active when hosted+configured; otherwise a no-op.
  let gridPull=null;
  function startGridPull(){
    if(gridPull) clearInterval(gridPull);
    if(!GridSyncAPI.live()) return;
    gridPull=setInterval(async()=>{
      const bd=activeBoard(); if(!bd) return;
      const row=await GridSyncAPI.pull(bd.id);
      if(row && row.status){
        // merge remote status/notes in; teacher keeps authoring notes locally too
        bd.status=MyApps.pulled(bd.status,row.status); if(row.notes) bd.notes=row.notes;
        Store.set('grid',GRID); renderGrid();
      }
    }, 4000);
  }
  startGridPull();
  // stop polling when this grid window is closed/removed
  if(typeof MutationObserver!=='undefined'){
    const _gridObs=new MutationObserver(()=>{ if(!document.body.contains(body)){ if(gridPull)clearInterval(gridPull); _gridObs.disconnect(); } });
    _gridObs.observe(document.body,{childList:true,subtree:true});
  }

  renderAll();
}

/* QR + link modal so a single iPad can open this board's student view. Reuses the
   same QR helper Forms uses; explains the offline case rather than failing silent. */
function openGridQR(board){
  const url=GridSyncAPI.studentUrl(board.id);
  const live=GridSyncAPI.live();
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.innerHTML=`<div class="modal" style="width:min(440px,95vw);text-align:center">
    <div class="modal-head">📲 Open on the classroom iPad ${liteBadge()}<button class="x" data-close style="margin-left:auto">✕</button></div>
    <div class="modal-body">
      <div class="hint" style="margin-bottom:10px">Scan with the front-of-room iPad. Students tap their own name to move through <b>${esc(board.name)}</b> at their own pace.</div>
      <div class="grid-qr" data-qr></div>
      <div class="grid-qr-url" data-url>${esc(url)}</div>
      ${live
        ? '<div class="wc-tip" style="margin-top:10px">✅ Connected — the iPad and this board stay in step.</div>'
        : '<div class="lite-note" style="margin-top:10px">◐ <b>Lite mode</b> — this QR only works on the <b>same device</b> right now. Publish the app and add your backend in <b>Settings ⚙️</b> to sync a real iPad.</div>'}
      <button class="btn sm" data-copy style="margin-top:10px">Copy link</button>
    </div></div>`;
  document.body.appendChild(ov);
  const qbox=ov.querySelector('[data-qr]');
  renderQR(qbox, url);
  ov.querySelector('[data-copy]').onclick=()=>{ try{ navigator.clipboard.writeText(url); flash('Link copied'); }catch(e){} };
  ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>ov.remove());
  ov.addEventListener('mousedown',e=>{ if(e.target===ov)ov.remove(); });
}

GUIDES.grid = {
  what:'Track who has finished what, live on the board.',
  how:[
    'Make a <b>board</b> for a task ("Fractions worksheet").',
    'Give it <b>stages</b> — e.g. Not started → Working → Finished → Checked.',
    'Drag students through the stages as they go. The whole class can see where everyone is at.',
    'Add a quick <b>note</b> to a student with ✎ ("fix punctuation"). Click the note to tick it off when they\'ve done it.'
  ],
  tip:'Choose <b>Open another</b> from the three dots to run two boards side by side, then press <b>L</b> to tidy them up.',
  coach:'Start by making a <b>board</b>, then give it stages. You drag students across the stages as they finish.'
};
