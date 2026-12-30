/* ============================================================
   TASK GRID: the parts the board and the student iPad share.
   Every step has its own colour: grey to start, green to finish, and one each in between. A student's card takes the
   colour of the step they're on, so the board shows where everyone is from the back of the room. The picture and the
   words of the step are always there too, never the colour alone. ================= */
const STEP_COLOURS=['blue','violet','pink','orange','yellow','coral','teal'];
const stepColour=(i,last)=>`var(--${i>=last?'green':i===0?'grey':STEP_COLOURS[(i-1)%STEP_COLOURS.length]})`;
const gridNoteKey=(name,idx)=>name+'\u0000'+idx;
const gridStep=(board,name)=>Math.max(0,Math.min(board.status[name]||0,board.stages.length-1));
/* the row of steps along the top, each with how many students are on it */
function gridTrack(board, names){
  const last=board.stages.length-1, n=board.stages.map(()=>0); names.forEach(x=>n[gridStep(board,x)]++);
  return board.stages.map((s,i)=>`<li style="--c:${stepColour(i,last)}" class="${n[i]?'':'none'}" title="${esc(s.label)}"><span class="ts-e">${esc(s.emoji||'•')}</span><span class="ts-l">${esc(s.label)}</span><b>${n[i]}</b></li>`).join('');
}
const gridLong=name=>name.split(/[\s-]+/).some(w=>w.length>8)?' long':'';
const gridPips=(idx,last)=>last>0?`<span class="tc-pips" aria-hidden="true">${Array.from({length:last},(_,i)=>`<i${i<idx?' class="on"':''}></i>`).join('')}</span>`:'';

/* ============================================================
   TASK GRID — STUDENT VIEW (single front-of-room iPad)
   A full-screen, stripped-down board: tap a name to advance, the arrow to step back —
   the SAME interaction as the teacher's board. Teacher notes show but can't be
   edited here. Polls GridSyncAPI so the teacher's changes appear; pushes taps
   back so the laptop reflects them. Unhosted, it still works as a local mirror
   (same device) so the layout can be tried before hosting. ================= */
function openGridStudentView(boardId){
  document.body.classList.add('grid-student-mode');
  let host=document.getElementById('grid-student');
  if(host&&host._cleanup) host._cleanup();
  if(!host){ host=document.createElement('div'); host.id='grid-student'; document.body.appendChild(host); }
  let board=null, looked=false, saving=false, pullTimer=null, shown='', moved='';
  const fromRow=row=>({id:row.id,name:row.name,stages:row.stages||[],status:row.status||{},notes:row.notes||{}});

  async function loadBoard(){
    if(GridSyncAPI.live()){
      const row=await GridSyncAPI.pull(boardId);
      if(row){ board=fromRow(row); return; }
    }
    // a board nobody has changed yet isn't saved, so fall back to the one in memory. Never when a database is connected:
    // if it can't be reached, a tap would send that starter board over the real one
    const g=await Store.get('grid', null) || (GridSyncAPI.live()?null:GRID);
    if(g && g.boards) board = g.boards.find(b=>b.id===boardId) || g.boards[0] || null;
  }
  async function persist(){
    if(GridSyncAPI.live()){ saving=true; await GridSyncAPI.push(board); saving=false; }
    else {
      const g=await Store.get('grid', null) || GRID;
      if(g && g.boards){ const i=g.boards.findIndex(b=>b.id===board.id); if(i>=0){ g.boards[i]=board; await Store.set('grid', g); } }
    }
  }

  function render(){
    if(!board||!board.stages.length){
      host.innerHTML=`<div class="empty">${I('grid')}<b>${!looked?'Getting the board…':board?'This board has no steps yet':'No board here yet'}</b>${looked?`<p>${board?'Your teacher can add them in the Task grid.':'Ask your teacher to show the code for the board again.'}</p>`:''}</div>`; shown=''; return;
    }
    const last=board.stages.length-1, names=STUDENTS.length?studentList():Object.keys(board.status), at=host.querySelector('.gs-grid')?.scrollTop||0;
    const cards=names.map(name=>{
      const idx=gridStep(board,name), stage=board.stages[idx], done=idx>=last, note=(board.notes||{})[gridNoteKey(name,idx)]||'';
      return `<div class="gs-card${done?' done':''}${name===moved?' moved':''}${gridLong(name)}" data-name="${esc(name)}" style="--c:${stepColour(idx,last)}">
        <button class="gs-go" data-go><span class="gs-emoji">${esc(stage.emoji||'•')}</span><span class="gs-words"><b class="gs-name">${esc(name)}</b><span class="gs-stage">${done?I('tick'):''}${esc(stage.label||'')}</span></span></button>
        ${idx>0?`<button class="gs-back" title="Step back" aria-label="Step ${esc(name)} back" data-back>${I('undo')}</button>`:''}
        ${note?`<div class="gs-note">${I('pencil')}<span>${esc(note)}</span></div>`:''}${gridPips(idx,last)}
      </div>`;
    }).join('');
    host.innerHTML=`
      <div class="gs-head">
        <div class="gs-title">${esc(board.name||'Task board')}</div>
        <button class="gs-full" title="Full screen" aria-label="Full screen" data-full>${I('full')}</button>
        <button class="gs-exit" title="Leave the student board" aria-label="Leave the student board" data-exit>${I('x')}</button>
      </div>
      <ol class="tg-track">${gridTrack(board,names)}</ol>
      <div class="gs-grid">${cards||`<div class="empty">${I('names')}<b>Nobody is on this board yet</b><p>Your teacher can add the class list.</p></div>`}</div>
      <div class="gs-foot">Tap your name when you finish a step.${GridSyncAPI.live()?'':' <span class="gs-lite">This device only</span>'}</div>`;
    host.querySelector('.gs-grid').scrollTop=at; moved=''; shown=JSON.stringify(board);

    host.querySelectorAll('.gs-card').forEach(card=>{
      const name=card.dataset.name;
      card.querySelector('[data-go]').onclick=()=>{
        const cur=gridStep(board,name); if(cur<last){ board.status[name]=cur+1; tone(board.status[name]>=last?'chime':'blip'); moved=name; render(); persist(); } };
      const back=card.querySelector('[data-back]');
      if(back) back.onclick=()=>{ const cur=gridStep(board,name); if(cur>0){ board.status[name]=cur-1; moved=name; render(); persist(); } };
    });
    host.querySelector('[data-full]').onclick=()=>requestDocFull();
    // two taps to leave, so a student doesn't end up on the teacher's screen by accident
    const exit=host.querySelector('[data-exit]');
    exit.onclick=()=>{ if(exit.dataset.sure) return closeGridStudentView(); exit.dataset.sure='1'; exit.textContent='Leave?'; setTimeout(()=>{ if(exit.isConnected){ delete exit.dataset.sure; exit.innerHTML=I('x'); } },3000); };
  }

  async function refresh(){ await loadBoard(); looked=true; render(); }
  render(); refresh();
  if(GridSyncAPI.live()) pullTimer=setInterval(async()=>{ if(!saving){ const row=await GridSyncAPI.pull(boardId);
    if(row&&!saving&&JSON.stringify(fromRow(row))!==shown){ board=fromRow(row); render(); } } }, 4000);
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
function buildTaskGrid(body, win){
  body.dataset.nofit='1';
  // kept across a redraw (undo, a new name): where the list was scrolled to, on which board
  const st=win.grid||(win.grid={}); clearInterval(st.pull);
  body.innerHTML=`<div class="tg">
      <div class="tg-top">
        <select class="field tg-board" data-board aria-label="Which board"></select>
        <button class="btn" data-new>${I('plus')}New board</button>
        <button class="btn" data-edit>${I('pencil')}Edit board</button>
        <button class="btn" data-ipad title="Show a QR code so an iPad at the front of the room can open this board">${I('forms')}Student iPad</button>
      </div>
      <ol class="tg-track" data-track aria-label="The steps, and how many students are on each"></ol>
      <div class="tg-cards" data-grid data-grow></div>
      <p class="tg-foot" data-foot role="status"></p>
      <div class="tg-edit" data-editor hidden>
        <div class="tg-fields">
          <h3 data-ed-title></h3>
          <label>Board name<input class="field" data-name-input maxlength="80" placeholder="Writing, Maths…"></label>
          <label class="tg-steps">Steps, one on each line, in order. Start a line with an emoji if you like.
            <textarea class="field" data-stages placeholder="📝 Planning&#10;✏️ Beginning&#10;📖 Middle&#10;🏁 End&#10;⭐ Publish"></textarea></label>
          <div class="row tg-danger" data-old><button class="btn sm" data-reset-all>${I('again')}Everyone back to the start</button><button class="btn sm danger" data-del>${I('trash')}<span>Delete this board</span></button></div>
        </div>
        <div class="row"><button class="btn primary" data-save>Save board</button><button class="btn" data-cancel>Cancel</button></div>
      </div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.tg'), sel=$('[data-board]'), gridEl=$('[data-grid]'), ed=$('[data-editor]'), ta=$('[data-stages]'), nameInput=$('[data-name-input]');
  let making=false, writing=false;   // making: the panel is for a new board. writing: a note is being typed, so nothing may redraw

  function save(){ Store.set('grid', GRID); if(GridSyncAPI.live()) GridSyncAPI.push(activeBoard()); }
  function renderBoards(){ sel.innerHTML=GRID.boards.map(b=>`<option value="${esc(b.id)}"${b.id===GRID.active?' selected':''}>${esc(b.name)}</option>`).join(''); }
  /* Per-student sticky notes, keyed to the student AND their current step, so a
     "fix punctuation" note belongs to the piece they're on now and doesn't follow
     them to the next step. Stored on the board: bd.notes = { "name\u0000stageIdx": "text" }.
     Ticking a note off clears it (one click). Absent notes = no change on upgrade. */
  const getNote=(name,idx)=>(activeBoard().notes||{})[gridNoteKey(name,idx)]||'';
  function setNote(name,idx,txt){
    const bd=activeBoard(); if(!bd.notes) bd.notes={};
    const k=gridNoteKey(name,idx), t=(txt||'').trim(); if(t===(bd.notes[k]||'')) return;
    if(t) bd.notes[k]=t; else delete bd.notes[k];
    save();
  }
  function renderTrack(){
    const bd=activeBoard(), last=bd.stages.length-1, names=STUDENTS.length?studentList():[], done=names.filter(n=>gridStep(bd,n)>=last).length;
    $('[data-track]').innerHTML=bd.stages.length?gridTrack(bd,names):'';
    $('[data-foot]').innerHTML=!names.length||!bd.stages.length?'':done===names.length?'<b>Everyone has finished</b>':`<b>${done} of ${names.length}</b> finished<span>. Tap a student to move them on.</span>`;
    return names.length>0&&done===names.length;
  }
  function card(name, moved){
    const bd=activeBoard(), last=bd.stages.length-1, idx=gridStep(bd,name), stage=bd.stages[idx], done=idx>=last, note=getNote(name,idx);
    const c=document.createElement('div'); c.className='tc'+(done?' done':'')+(moved?' moved':'')+gridLong(name); c.style.setProperty('--c',stepColour(idx,last));
    c.innerHTML=`<button class="tc-go" title="${done?'Finished':'Move to the next step'}"><span class="tc-e">${esc(stage.emoji||'•')}</span><span class="tc-w"><b class="nm">${esc(name)}</b><span class="tc-s">${done?I('tick'):''}${esc(stage.label)}</span></span></button>
      <button class="tc-b tc-back" title="Step back" aria-label="Step ${esc(name)} back"${idx?'':' disabled'}>${I('undo')}</button>
      <button class="tc-b tc-add" title="${note?'Change the note':'Add a note'}" aria-label="${note?'Change the note':'Add a note'} for ${esc(name)}">${I('pencil')}</button>
      ${note?`<button class="tc-note" title="Tap when it’s done, to take the note off"><span>${esc(note)}</span>${I('tick')}</button>`:''}${gridPips(idx,last)}`;
    // swap just this card, so the list stays where it is and only this one moves
    const redraw=(moved,focus)=>{ const n=card(name,moved); c.replaceWith(n); if(focus){ const f=n.querySelector(focus); (f&&!f.disabled?f:n.querySelector('.tc-go')).focus({preventScroll:true}); } return n; };
    const step=(d,focus)=>{ const bd=activeBoard(), to=gridStep(bd,name)+d, end=bd.stages.length-1; if(to<0||to>end) return;
      bd.status[name]=to; save(); redraw(true,focus); const all=renderTrack();
      if(d>0){ tone(to>=end?'chime':'blip'); if(all) party(root); } };
    c.querySelector('.tc-go').onclick=()=>step(1,'.tc-go');
    c.querySelector('.tc-back').onclick=()=>step(-1,'.tc-back');
    // tick off = clear the note, one tap
    const nb=c.querySelector('.tc-note'); if(nb) nb.onclick=()=>{ setNote(name,idx,''); tone('blip'); redraw(false,'.tc-add'); };
    // a note is typed right on the card: Enter or tapping away saves it, Esc doesn't
    c.querySelector('.tc-add').onclick=()=>{
      writing=true; nb?.remove(); const inp=document.createElement('input'); inp.className='field tc-type'; inp.maxLength=80; inp.placeholder='Quick note'; inp.setAttribute('aria-label','Note for '+name); inp.value=note;
      c.querySelector('.tc-pips')?.before(inp)??c.append(inp); inp.focus(); inp.select(); inp.scrollIntoView({block:'nearest'});
      let over=false; const end=(keep,focus)=>{ if(over) return; over=true; writing=false; if(keep) setNote(name,idx,inp.value); if(c.isConnected) redraw(false,focus&&'.tc-add'); };
      inp.onkeydown=e=>{ if(e.key==='Enter'||e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); end(e.key==='Enter',true); } };
      inp.onblur=()=>end(true);
    };
    return c;
  }
  function renderGrid(){
    const bd=activeBoard(), at=st.board===bd.id?st.top||0:0; gridEl.innerHTML=''; gridEl.style.removeProperty('--fit');
    const say=(icon,title,text,btn,go)=>{ gridEl.innerHTML=`<div class="empty">${I(icon)}<b>${title}</b><p>${text}</p><button class="btn primary">${btn}</button></div>`; gridEl.querySelector('button').onclick=go; };
    if(!STUDENTS.length) say('grid','Who is working on this?','Add your class once and everyone gets a card on every board.','Add students',()=>openStudentEditor(()=>refreshOpen(['names','groups','queue','points','behavior','grid','jobs','seating'])));
    else if(!bd.stages.length) say('grid','What are the steps?','Add the steps of this task, then tap students along as they finish each one.','Add steps',()=>edit(false));
    else { gridEl.append(...studentList().map(n=>card(n))); growLists(win); gridEl.scrollTop=at; }
    st.board=bd.id;
  }
  gridEl.onscroll=()=>{ if(gridEl.isConnected&&gridEl.clientHeight) st.top=gridEl.scrollTop; };
  function renderAll(){ renderBoards(); renderTrack(); renderGrid(); }
  function pickBoard(id){ GRID.active=id; st.top=0; save(); renderAll(); }
  sel.onchange=()=>pickBoard(sel.value);

  // one panel for a new board and for changing this one: its name, its steps, and starting again
  function edit(isNew){
    const bd=activeBoard(); making=isNew; disarm();
    $('[data-ed-title]').textContent=isNew?'New board':'Edit board'; $('[data-old]').hidden=isNew; $('[data-del]').disabled=GRID.boards.length<2; $('[data-del]').title=GRID.boards.length<2?'This is your only board':'';
    nameInput.value=isNew?'':bd.name; ta.value=isNew?'':bd.stages.map(s=>`${s.emoji} ${s.label}`).join('\n');
    ed.hidden=false; root.classList.add('editing'); nameInput.focus({preventScroll:true});
  }
  function close(){ ed.hidden=true; root.classList.remove('editing'); growLists(win); }
  $('[data-new]').onclick=()=>edit(true); $('[data-edit]').onclick=()=>edit(false); $('[data-cancel]').onclick=close;
  nameInput.onkeydown=e=>{ if(e.key==='Enter') ta.focus(); };
  $('[data-save]').onclick=()=>{
    const name=nameInput.value.trim(), stages=ta.value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
      const m=l.match(/^(\p{Emoji}\uFE0F?(?:\u200D\p{Emoji})*)\s*(.*)$/u);
      return (m && m[2]) ? {emoji:m[1],label:m[2]} : {emoji:'•',label:l.replace(/^•\s*/,'')||l};
    });
    if(making){ if(!name){ nameInput.focus(); nameInput.placeholder='Give the board a name first'; return; }
      const id='b'+Date.now(); GRID.boards.push({id,name,stages,status:{}}); GRID.active=id; st.top=0; }
    else { const bd=activeBoard(); if(name) bd.name=name; bd.stages=stages; }
    save(); close(); renderAll();
  };
  $('[data-reset-all]').onclick=()=>{ activeBoard().status={}; save(); st.top=0; close(); renderAll(); flash('Everyone is back at the start. Undo brings it back.'); };
  // delete takes two taps
  const delBtn=$('[data-del]'), delWords=delBtn.querySelector('span'); let armTimer;
  function disarm(){ clearTimeout(armTimer); delete delBtn.dataset.sure; delWords.textContent='Delete this board'; }
  delBtn.onclick=()=>{
    if(!delBtn.dataset.sure){ delBtn.dataset.sure='1'; delWords.textContent='Tap again to delete'; armTimer=setTimeout(disarm,3000); return; }
    disarm(); GRID.boards=GRID.boards.filter(b=>b.id!==GRID.active); st.top=0; close(); pickBoard(GRID.boards[0].id);
  };
  // iPad: show a QR + link so a single front-of-room iPad opens the student view
  $('[data-ipad]').onclick=()=>openGridQR(activeBoard());
  // what a small window has no room for: the other boards, then the buttons
  win.moreMenu=()=>{
    const el=document.createElement('div'); if(root.classList.contains('editing')) return null;
    if(!sel.offsetParent&&GRID.boards.length>1) for(const b of GRID.boards){ const r=document.createElement('button'); r.className='menu-row'; r.innerHTML=`${I(b.id===GRID.active?'tick':'grid')}<span>${esc(b.name)}</span>`; r.onclick=()=>{ closePop(); pickBoard(b.id); }; el.append(r); }
    const rest=hiddenRows(body,[['[data-new]','plus','New board'],['[data-edit]','pencil','Edit board'],['[data-ipad]','forms','Student iPad']]); if(rest) el.append(...rest.children);
    return el.children.length?el:null;
  };

  // teacher-side sync: pull the shared board on a timer so a student's taps on the
  // iPad appear here. Only active when hosted+configured; otherwise a no-op.
  if(GridSyncAPI.live()) st.pull=setInterval(async()=>{
    if(!body.isConnected){ clearInterval(st.pull); return; }
    const bd=activeBoard(); if(!bd) return;
    const row=await GridSyncAPI.pull(bd.id);
    if(row && row.status && !writing && bd===activeBoard()){
      // merge remote status/notes in; teacher keeps authoring notes locally too
      const was=JSON.stringify([bd.status,bd.notes]);
      bd.status=MyApps.pulled(bd.status,row.status); if(row.notes) bd.notes=row.notes;
      if(JSON.stringify([bd.status,bd.notes])!==was){ Store.set('grid',GRID); renderTrack(); renderGrid(); }
    }
  }, 4000);

  renderAll();
}

/* QR + link modal so a single iPad can open this board's student view. Reuses the
   same QR helper Forms uses; explains the offline case rather than failing silent. */
function openGridQR(board){
  const url=GridSyncAPI.studentUrl(board.id);
  const live=GridSyncAPI.live();
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.innerHTML=`<div class="modal gq" data-c style="--c:var(--grid);width:min(520px,95vw)">
    <div class="modal-head">${tile('grid')} Student iPad<button class="x" data-close style="margin-left:auto" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <p>Scan this with the iPad at the front of the room. Students tap their own name to move through <b>${esc(board.name)}</b>.</p>
      <div class="gq-code" data-qr></div>
      <div class="gq-url">${esc(url)}</div>
      ${live
        ? `<p class="gq-say">${I('tick')}<span><b>Connected.</b> The iPad and this board stay in step.</span></p>`
        : `<p class="gq-say">${I('help')}<span><b>This computer only, for now.</b> To use a real iPad, connect a database in <b>Settings</b>. Until then the link shows the board on this computer.</span></p>`}
    </div>
    <div class="modal-foot"><button class="btn" data-copy>${I('link')}Copy link</button><span style="flex:1"></span><button class="btn primary" data-close>Done</button></div></div>`;
  document.body.appendChild(ov);
  renderQR(ov.querySelector('[data-qr]'), url);
  ov.querySelector('[data-copy]').onclick=async()=>{ try{ await navigator.clipboard.writeText(url); flash('Link copied'); }catch(e){ flash('Couldn’t copy. The link is written under the code.'); } };
  ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>ov.remove());
  ov.addEventListener('mousedown',e=>{ if(e.target===ov)ov.remove(); });
}

GUIDES.grid = {
  what:'Track who has finished what, live on the board.',
  how:[
    'Make a <b>board</b> for a task ("Fractions worksheet") with <b>New board</b>.',
    'Give it <b>steps</b>, one on each line: Not started, Working, Finished, Checked.',
    '<b>Tap a student</b> each time they finish a step. Their card changes to the colour of the next step, and turns green at the end. The curved arrow takes them back one.',
    'Add a quick <b>note</b> to a student with the pencil ("fix punctuation"). Tap the note to take it off when they\'ve done it.'
  ],
  tip:'Choose <b>Open another</b> from the three dots to run two boards side by side, then press <b>L</b> to tidy them up.',
  coach:'Make a <b>board</b> for a task and give it steps. Then tap a student each time they finish one.'
};
