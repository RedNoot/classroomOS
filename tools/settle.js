/* ============================================================
   APP: SETTLE  (calming pulsing breather + seconds countdown)
   ============================================================ */
function buildSettle(body, win){
  body.style.padding='0';
  let secs=Math.max(3,Math.min(900, parseInt(SETTINGS.settleSecs)||30));
  let remaining=secs, tick=null, capTimer=null, state='setup', capIn=true; // setup|run|paused|done
  const fmt=n=>String(Math.max(0,Math.ceil(n)));
  const clearTimers=()=>{ clearInterval(tick); tick=null; clearInterval(capTimer); capTimer=null; };
  const gone=()=>!document.body.contains(body);
  function startTick(){
    clearInterval(tick); let last=Date.now();
    tick=setInterval(()=>{
      if(gone()){ clearTimers(); return; }
      const now=Date.now(); remaining-=(now-last)/1000; last=now;
      if(remaining<=0){ remaining=0; clearTimers(); state='done'; try{tone(toolSound('settle'));}catch(e){} render(); return; }
      const n=body.querySelector('.settle-num'); if(n) n.textContent=fmt(remaining);
    },200);
  }
  function startCap(wrap){
    const cap=wrap.querySelector('[data-cap]'); if(!cap)return;
    capIn=true; cap.textContent='Breathe in…'; clearInterval(capTimer);
    capTimer=setInterval(()=>{ if(gone()){clearTimers();return;} capIn=!capIn; cap.textContent=capIn?'Breathe in…':'Breathe out…'; },4000);
  }
  function render(){
    body.innerHTML='';
    const wrap=document.createElement('div'); wrap.className='settle-wrap';
    if(state==='setup'){
      wrap.innerHTML=`
        <div class="settle-title">🧘 Settle</div>
        <div class="settle-sub">A calm breathing countdown to bring the room back together.</div>
        <div class="settle-bignum">${secs}<span>s</span></div>
        <div class="settle-presets">${[15,30,60,120].map(v=>`<button class="btn sm ${v===secs?'primary':''}" data-pre="${v}">${v}s</button>`).join('')}</div>
        <div class="settle-controls">
          <button class="btn sm" data-d="-10">−10s</button>
          <input class="field settle-in" type="number" min="3" max="900" value="${secs}">
          <button class="btn sm" data-d="10">＋10s</button>
        </div>
        <button class="btn primary settle-start" data-start>▶ Start</button>
        <div class="settle-snd" data-sndrow>${soundPickerHTML(toolSound('settle'),'Chime when done')}</div>`;
      wireSoundPicker(wrap.querySelector('[data-sndrow]'), v=>setToolSound('settle',v));
      wrap.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>{ secs=+b.dataset.pre; render(); });
      wrap.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{ secs=Math.max(3,Math.min(900,secs+ +b.dataset.d)); render(); });
      const inp=wrap.querySelector('.settle-in');
      inp.onchange=()=>{ secs=Math.max(3,Math.min(900, parseInt(inp.value)||30)); render(); };
      wrap.querySelector('[data-start]').onclick=()=>{ SETTINGS.settleSecs=secs; saveSettings(); remaining=secs; state='run'; render(); startTick(); };
    } else {
      const orbCls = state==='done' ? 'settle-orb' : ('settle-orb run'+(state==='paused'?' paused':''));
      wrap.innerHTML=`
        <div class="settle-orb-area">
          <div class="${orbCls}"></div>
          <div class="settle-num">${state==='done'?'😌':fmt(remaining)}</div>
        </div>
        <div class="settle-cap" data-cap>${state==='done'?'All settled':'\u00a0'}</div>
        <div class="settle-controls">${
          state==='done'
            ? `<button class="btn primary" data-restart>↻ Again</button><button class="btn sm" data-new>New time</button>`
            : `<button class="btn sm" data-toggle>${state==='run'?'⏸ Pause':'▶ Resume'}</button><button class="btn sm" data-stop>■ Stop</button>`
        }</div>`;
      const tg=wrap.querySelector('[data-toggle]');
      if(tg) tg.onclick=()=>{ if(state==='run'){ state='paused'; clearTimers(); render(); } else { state='run'; render(); startTick(); } };
      const sp=wrap.querySelector('[data-stop]'); if(sp) sp.onclick=()=>{ clearTimers(); state='setup'; render(); };
      const ag=wrap.querySelector('[data-restart]'); if(ag) ag.onclick=()=>{ remaining=secs; state='run'; render(); startTick(); };
      const nw=wrap.querySelector('[data-new]'); if(nw) nw.onclick=()=>{ clearTimers(); state='setup'; render(); };
      if(state==='run') startCap(wrap);
    }
    body.appendChild(wrap);
  }
  render();
}
