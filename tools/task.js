/* ============================================================
   APP: TASK / INSTRUCTION DISPLAY
   ============================================================ */
function buildTask(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:8px">
      <input class="field" data-title placeholder="Heading (e.g. Now we are…)" style="font-weight:900;font-size:18px">
      <textarea class="field" data-text placeholder="Type the instructions for the class here…" style="flex:1"></textarea>
      <div class="hint">Tip: bump the font with the buttons. Saves automatically.</div>
      <div class="row"><button class="btn sm" data-fs="-">A−</button><button class="btn sm" data-fs="+">A+</button>
        <span class="muted" data-sz>18px</span></div>
    </div>`;
  const ti=body.querySelector('[data-title]'), tx=body.querySelector('[data-text]'), sz=body.querySelector('[data-sz]');
  Store.get('task',{title:'',text:'',size:18}).then(d=>{
    ti.value=d.title;tx.value=d.text;tx.style.fontSize=d.size+'px';sz.textContent=d.size+'px';
  });
  const save=()=>Store.set('task',{title:ti.value,text:tx.value,size:parseInt(tx.style.fontSize)||18});
  ti.oninput=save; tx.oninput=save;
  body.querySelectorAll('[data-fs]').forEach(b=>b.onclick=()=>{
    let s=parseInt(tx.style.fontSize)||18; s+= b.dataset.fs==='+'?2:-2; s=Math.max(12,Math.min(48,s));
    tx.style.fontSize=s+'px'; sz.textContent=s+'px'; save();
  });
}
