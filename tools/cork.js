/* ============================================================
   APP: CORKBOARD
   Sticky notes on a cork board. The whole board grows and shrinks with its window, so no note is ever off the edge.
   ============================================================ */
const CORK_COLORS=['#fff3a8','#ffc7da','#bfe1ff','#c9f0c4','#ffd6a5','#e3d4ff','#b8f2e6'];
function buildCork(body, win){
  body.dataset.nofit='1';
  body.innerHTML=`<div class="cork">
      <div class="cork-board" data-board><div class="cork-sheet" data-sheet></div><div class="cork-empty" data-empty>${I('cork')}<b>Nothing pinned up yet</b><p>Add a note, then type on it.</p></div></div>
      <div class="row cork-foot"><button class="btn primary" data-add></button><button class="btn ghost" data-clear></button><span class="cork-tip">Drag a note by its top. Tap the pin to change colour.</span></div>
    </div>`;
  const $=s=>body.querySelector(s), board=$('[data-board]'), sheet=$('[data-sheet]'), W=170, H=172, MAX=40;
  const save=()=>Store.set('cork',CORK);
  let back=null, scale=1, flow=false, top=1;       // back: what "Clear" or a note's cross took down, until something else changes
  function foot(){
    const full=CORK.length>=MAX; $('[data-add]').innerHTML=full?'Board is full':I('plus')+'Add note'; $('[data-add]').disabled=full;
    $('[data-clear]').innerHTML=back?I('undo')+'Put back':'Clear all'; $('[data-clear]').disabled=!back&&!CORK.length; $('[data-empty]').hidden=!!CORK.length;
  }
  /* Notes keep the places they were saved with. The board is scaled so the furthest one still fits; too small to read, and they line up instead. */
  function lay(){
    const w=board.clientWidth, h=board.clientHeight; if(!w||!h) return;
    const ew=Math.max(600,...CORK.map(n=>n.x+W+8)), eh=Math.max(380,...CORK.map(n=>n.y+H+8));
    scale=Math.min(2.2,w/ew,h/eh); flow=scale<.7; board.classList.toggle('flow',flow);
    sheet.style.cssText=flow?'':`width:${w/scale}px;height:${h/scale}px;transform:scale(${scale})`;
    sheet.querySelectorAll('textarea').forEach(fit);
  }
  /* few words big, many words smaller */
  function fit(ta){
    const el=ta.closest('.cork-note'); el.style.height='';
    const long=Math.max(1,...ta.value.split(/\s+/).map(w=>w.length)), wide=document.documentElement.dataset.dys==='1'?.92:.62; let f=Math.max(16,Math.min(30,2*Math.floor((ta.clientWidth-20)/long/wide/2)));   // whole words first
     do{ ta.style.fontSize=f+'px'; }while(ta.scrollHeight>ta.clientHeight+1&&(f-=2)>=16);
    if(f<16) el.style.height=Math.min(flow?2000:260,H+ta.scrollHeight-ta.clientHeight)+'px';     // a long message gets a longer note
  }
  function makeNote(note, fresh){
    const el=document.createElement('div'); el.className='cork-note'+(fresh?' drop':''); el.dataset.id=note.id;
    el.style.left=note.x+'px'; el.style.top=note.y+'px'; el.style.setProperty('--rot',(note.rot||0)+'deg'); el.style.setProperty('--note',note.color||CORK_COLORS[0]);
    el.innerHTML=`<div class="cork-grip"><button class="cork-pin" title="Change colour" aria-label="Change colour"><i></i></button><button class="cork-del" title="Take this note down" aria-label="Take this note down">${I('x')}</button></div>
      <textarea class="cork-text" placeholder="Write here…" aria-label="Note" spellcheck="false">${esc(note.text||'')}</textarea>`;
    const ta=el.querySelector('textarea'), grip=el.querySelector('.cork-grip');
    const recolour=()=>{ note.color=CORK_COLORS[(CORK_COLORS.indexOf(note.color)+1)%CORK_COLORS.length]; el.style.setProperty('--note',note.color); save(); };
    ta.oninput=()=>{ note.text=ta.value; back=null; save(); fit(ta); foot(); };
    ta.onfocus=()=>{ el.style.zIndex=++top; };
    el.querySelector('.cork-del').onclick=()=>{ back=CORK; CORK=CORK.filter(n=>n!==note); save(); el.remove(); foot(); };
    // the strip holds the pointer from the first touch, so a quick drag can't slip off it; a press on the pin that never moved is a tap
    let drag=null; const pin=el.querySelector('.cork-pin'); pin.onclick=e=>{ if(!e.detail) recolour(); };     // detail 0: pressed from the keyboard
    grip.onpointerdown=e=>{
      if(e.button||e.target.closest('.cork-del')) return;
      el.style.zIndex=++top; drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:note.x,y:note.y,pin:!!e.target.closest('.cork-pin'),moved:false};
      if(!flow) grip.setPointerCapture(e.pointerId);
    };
    grip.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id) return;
      const dx=e.clientX-drag.sx, dy=e.clientY-drag.sy; if(!drag.moved&&Math.hypot(dx,dy)<5) return;
      drag.moved=true; if(flow) return; el.classList.add('dragging');
      note.x=Math.max(0,Math.min(sheet.offsetWidth-W,drag.x+dx/scale)); note.y=Math.max(0,Math.min(sheet.offsetHeight-H,drag.y+dy/scale));
      el.style.left=note.x+'px'; el.style.top=note.y+'px';
    };
    grip.onpointerup=grip.onpointercancel=e=>{
      const d=drag; drag=null; if(!d) return; el.classList.remove('dragging');
      if(d.moved){ if(!flow){ back=null; save(); foot(); } } else if(d.pin&&e.type==='pointerup') recolour();
    };
    return el;
  }
  /* the emptiest place on the board for a new note */
  function space(){
    const w=flow?600:sheet.offsetWidth, h=flow?380:sheet.offsetHeight; let best={x:20,y:16}, least=Infinity;
    for(let y=16;y<=h-H;y+=30) for(let x=20;x<=w-W;x+=30){
      const over=CORK.reduce((s,n)=>s+Math.max(0,W+10-Math.abs(n.x-x))*Math.max(0,H+6-Math.abs(n.y-y)),0); if(over<least-1){ least=over; best={x,y}; } }
    return best;
  }
  function render(){ sheet.innerHTML=''; CORK.forEach(n=>sheet.append(makeNote(n))); foot(); lay(); }
  $('[data-add]').onclick=()=>{
    if(CORK.length>=MAX) return;
    const note={id:Date.now()+Math.floor(Math.random()*99),text:'',color:CORK_COLORS[CORK.length%CORK_COLORS.length],...space(),rot:Math.random()*6-3};
    CORK.push(note); back=null; save(); const el=makeNote(note,true); el.style.zIndex=++top; sheet.append(el); foot(); if(flow) el.scrollIntoView({block:'nearest'});
    fit(el.querySelector('textarea')); el.querySelector('textarea').focus({preventScroll:!flow});
  };
  $('[data-clear]').onclick=()=>{ if(back){ CORK=back; back=null; }else{ back=CORK; CORK=[]; } save(); render(); };
  win.moreMenu=()=>hiddenRows(body,[['[data-add]','plus','Add note'],['[data-clear]',back?'undo':'trash',back?'Put back':'Clear all']]);
  render(); new ResizeObserver(lay).observe(board);
  // the dyslexia font can arrive after the notes were measured, so they're measured again
  document.fonts.addEventListener('loadingdone',function again(){ if(board.isConnected) lay(); else document.fonts.removeEventListener('loadingdone',again); });
}

GUIDES.cork = {
  what:'A sticky-note board for reminders, brainstorms and messages to the class.',
  how:[
    'Add a note, then <b>type straight onto it</b>. A few words show big; more words get smaller to fit.',
    '<b>Drag a note by its top</b> to move it around.',
    '<b>Tap the pin</b> to change its colour. Took one down by mistake? Press <b>Put back</b>.'
  ],
  tip:'Poll results can be pinned straight to the board from Forms → Quick poll → Pin to board.',
  coach:'Drag notes by the <b>top strip</b>. <b>Tap the pin</b> to change colour, and type anywhere on the note.'
};
