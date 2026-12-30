/* ============================================================
   APP: CORKBOARD  (draggable sticky notes — fun & visual)
   ============================================================ */
const CORK_COLORS=['#fff3a8','#ffc7da','#bfe1ff','#c9f0c4','#ffd6a5','#e3d4ff','#b8f2e6'];
function buildCork(body, win){
  body.style.padding='0';
  body.innerHTML=`
    <div class="cork-wrap">
      <div class="cork-toolbar">
        <button class="btn sm primary" data-add>＋ Add note</button>
        <span class="hint" style="flex:1">Drag the pin strip to move · tap the pin to recolour · type on the note</span>
        <button class="btn sm danger ghost" data-clear>Clear all</button>
      </div>
      <div class="cork-board" data-board><div class="cork-empty" data-empty>📌 Tap “＋ Add note” to pin one up.</div></div>
    </div>`;
  const board=body.querySelector('[data-board]');
  const save=()=>Store.set('cork',CORK);
  function makeNote(note){
    const el=document.createElement('div'); el.className='cork-note'; el.dataset.id=note.id;
    el.style.left=note.x+'px'; el.style.top=note.y+'px'; el.style.transform='rotate('+(note.rot||0)+'deg)';
    el.style.setProperty('--paper', note.color||CORK_COLORS[0]);
    el.innerHTML=`<div class="cork-grip"><span class="cork-pin" title="Change colour"></span><button class="cork-del" title="Remove note">✕</button></div>
      <textarea class="cork-text" placeholder="Write here…" spellcheck="false">${esc(note.text||'')}</textarea>`;
    const ta=el.querySelector('.cork-text');
    ta.oninput=e=>{ note.text=e.target.value; save(); };
    el.querySelector('.cork-pin').onclick=()=>{ const i=CORK_COLORS.indexOf(note.color); note.color=CORK_COLORS[(i+1)%CORK_COLORS.length]; el.style.setProperty('--paper',note.color); save(); };
    el.querySelector('.cork-del').onclick=()=>{ CORK=CORK.filter(n=>n.id!==note.id); el.remove(); save(); toggleEmpty(); };
    // pointer drag via the grip strip
    const grip=el.querySelector('.cork-grip');
    grip.addEventListener('pointerdown',e=>{
      if(e.target.closest('.cork-del'))return;
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const sx=e.clientX, sy=e.clientY, ox=note.x, oy=note.y;
      el.classList.add('dragging'); board.appendChild(el);
      const move=ev=>{ const b=board.getBoundingClientRect();
        let nx=Math.max(0,Math.min(b.width-el.offsetWidth, ox+ev.clientX-sx));
        let ny=Math.max(0,Math.min(b.height-el.offsetHeight, oy+ev.clientY-sy));
        note.x=nx; note.y=ny; el.style.left=nx+'px'; el.style.top=ny+'px'; };
      const up=()=>{ grip.releasePointerCapture(e.pointerId); grip.removeEventListener('pointermove',move); grip.removeEventListener('pointerup',up); el.classList.remove('dragging'); save(); };
      grip.addEventListener('pointermove',move); grip.addEventListener('pointerup',up);
    });
    return el;
  }
  function toggleEmpty(){ const e=board.querySelector('[data-empty]'); if(e) e.style.display=CORK.length?'none':''; }
  function render(){
    [...board.querySelectorAll('.cork-note')].forEach(n=>n.remove());
    CORK.forEach(n=>board.appendChild(makeNote(n)));
    toggleEmpty();
  }
  body.querySelector('[data-add]').onclick=()=>{
    if(CORK.length>=40){ return; }
    const b=board.getBoundingClientRect(), n=CORK.length;
    const x=Math.max(10,Math.min((b.width||600)-180, 26+(n%6)*36));
    const y=Math.max(10,Math.min((b.height||400)-180, 26+(n%6)*28));
    const note={id:Date.now()+Math.floor(Math.random()*99), text:'', color:CORK_COLORS[n%CORK_COLORS.length], x, y, rot:(Math.random()*8-4)};
    CORK.push(note); save();
    const el=makeNote(note); board.appendChild(el); toggleEmpty();
    const ta=el.querySelector('.cork-text'); if(ta) ta.focus();
  };
  body.querySelector('[data-clear]').onclick=e=>{
    const btn=e.currentTarget;
    if(btn.dataset.armed){ CORK=[]; save(); render(); }
    else { btn.dataset.armed='1'; btn.textContent='Clear all?'; setTimeout(()=>{ if(btn){btn.textContent='Clear all'; delete btn.dataset.armed;} },2200); }
  };
  render();
}

GUIDES.cork = {
  what:'A sticky-note board for reminders, brainstorms and messages to the class.',
  how:[
    'Add a note, then <b>type straight onto it</b>.',
    '<b>Drag the pin strip</b> at the top of a note to move it around.',
    '<b>Tap the pin itself</b> to cycle its colour.'
  ],
  tip:'Poll results can be pinned straight to the board from Forms → Quick poll → 📌 Pin to board.',
  coach:'Drag notes by the <b>pin strip</b> at the top. <b>Tap the pin</b> to change colour, and type anywhere on the note.'
};
