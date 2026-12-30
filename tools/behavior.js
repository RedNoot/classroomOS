/* ============================================================
   APP: BEHAVIOUR tracker
   ============================================================ */
function buildBehavior(body){
  body.innerHTML=`
    <div class="big-tool" style="gap:8px">
      <div class="row">
        <select class="field" data-name style="flex:1;font-size:19px;font-weight:800"></select>
        <button class="btn sm danger ghost" data-clear>Clear log</button>
      </div>
      <div class="row">
        <button class="btn sm" data-t="positive" style="color:var(--good)">👍 Positive</button>
        <button class="btn sm" data-t="warning" style="color:var(--warn)">⚠️ Warning</button>
        <button class="btn sm" data-t="consequence" style="color:var(--bad)">⛔ Consequence</button>
      </div>
      <input class="field" data-note placeholder="Optional note…">
      <div class="big-list wide" data-log></div>
    </div>`;
  const sel=body.querySelector('[data-name]'), note=body.querySelector('[data-note]'), log=body.querySelector('[data-log]');
  function fillNames(){sel.innerHTML=(STUDENTS.length?studentList():['(no class list)']).map(n=>`<option>${esc(n)}</option>`).join('');}
  const tagColor={positive:'var(--good)',warning:'var(--warn)',consequence:'var(--bad)'};
  const tagEmoji={positive:'👍',warning:'⚠️',consequence:'⛔'};
  function render(){
    log.innerHTML = BEHAVIOR.length?'':'<div class="empty">No entries yet.</div>';
    [...BEHAVIOR].reverse().forEach(e=>{const d=document.createElement('div');d.className='list-item';
      d.innerHTML=`<span class="tag" style="background:${tagColor[e.type]};color:#fff">${tagEmoji[e.type]}</span>
        <span class="nm"><b>${esc(e.name)}</b>${e.note?`<small>${esc(e.note)}</small>`:''}</span>
        <span class="muted" style="font-size:15px;white-space:nowrap">${e.time}</span>`;
      log.appendChild(d);});
  }
  body.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{
    if(!STUDENTS.length)return;
    BEHAVIOR.push({id:Date.now(),name:sel.value,type:b.dataset.t,note:note.value.trim(),
      time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})});
    Store.set('behavior',BEHAVIOR);note.value='';render();
    tone(b.dataset.t==='positive'?'blip':'ding');
  });
  body.querySelector('[data-clear]').onclick=()=>{BEHAVIOR=[];Store.set('behavior',BEHAVIOR);render();};
  fillNames();render();
}
