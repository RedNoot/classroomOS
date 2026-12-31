/* ============================================================
   APP: TIMER  (countdown + stopwatch)
   ============================================================ */
function buildTimer(body, win){
  body.innerHTML=`<div class="timer">
      <div class="timer-main"><div class="timer-pair">
        <div class="timer-face" data-face></div>
        <button class="timer-time" data-disp title="Type a time"></button>
        <input class="field timer-type" data-type inputmode="numeric" aria-label="Minutes, or minutes:seconds" hidden>
      </div></div>
      <div class="row timer-row" data-strip>
        <div class="seg timer-mode" data-mode data-drop="4"><button data-m="count" class="on">Countdown</button><button data-m="watch">Stopwatch</button></div>
        <span class="row timer-sets" data-presets>
          <button class="btn" data-set="60" data-drop="3">1<span> min</span></button><button class="btn" data-set="300" data-drop="5">5<span> min</span></button><button class="btn" data-set="600" data-drop="2">10<span> min</span></button>
          <button class="btn" data-add="60" data-drop="1" title="One more minute, even while it’s running">+1</button></span>
        <span class="row timer-go"><button class="btn" data-reset>Reset</button><button class="btn primary" data-go>Start</button></span>
      </div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.timer'), disp=$('[data-disp]'), goBtn=$('[data-go]'), type=$('[data-type]');
  // Times are kept as "when does it end" / "when did it start", so it stays right when the tab sleeps or the laptop is busy.
  let mode='count', total=300, left=300, ran=0, mark=0, running=false, done=false, beat=0;
  const now=()=>running?(Date.now()-mark)/1000:0;
  const value=()=>mode==='count'?Math.max(0,left-now()):ran+now();
  const fmt=s=>{ const h=Math.floor(s/3600), m=Math.floor(s/60)%60, p=n=>String(n).padStart(2,'0'); return (h?h+':':'')+p(m)+':'+p(Math.floor(s)%60); };
  function show(){
    const v=value();
    disp.textContent = done?"Time's up":fmt(mode==='count'?Math.ceil(v-.05):v);
    root.classList.toggle('done',done); root.classList.toggle('long',disp.textContent.length>5&&!done);
    disp.disabled=running||mode==='watch';
    root.style.setProperty('--p', mode==='count'?(total?v/total:0):(v%60)/60);
    goBtn.textContent=running?'Pause':'Start'; goBtn.disabled=mode==='count'&&!running&&left<=0;
    $('[data-presets]').hidden=mode==='watch';
  }
  function tick(){
    if(!body.isConnected) return stop();          // closed: no alarm later from a timer nobody can see
    if(mode==='count'&&value()<=0){ stop(); left=0; done=true; toast({emoji:'⏱️',title:'Time is up!',sound:toolSound('timer'),dismiss:false}); }
    show();
  }
  function stop(){ if(running){ if(mode==='count') left=value(); else ran=value(); } running=false; clearInterval(beat); }
  function set(s){ stop(); done=false; total=left=s; show(); }
  goBtn.onclick=()=>{
    if(running) stop(); else{ done=false; mark=Date.now(); running=true; beat=setInterval(tick,200); }
    show();
  };
  $('[data-reset]').onclick=()=>{ stop(); done=false; left=total; ran=0; show(); };
  body.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>set(+b.dataset.set));
  $('[data-add]').onclick=()=>{ if(done){ set(60); return; } total+=60; left+=60; show(); };
  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{
    stop(); done=false; left=total; ran=0; mode=b.dataset.m;
    body.querySelectorAll('[data-mode] button').forEach(x=>x.classList.toggle('on',x===b)); show();
  });
  // tap the time to type one: "7", or "2:30"
  disp.onclick=()=>{ type.value=fmt(total).replace(/^0/,''); type.hidden=false; disp.hidden=true; type.select(); type.focus(); };
  type.onblur=()=>{ type.hidden=true; disp.hidden=false;
    const p=type.value.trim().split(':').map(Number), s=p.some(n=>!(n>=0))?0:p.length===3?p[0]*3600+p[1]*60+p[2]:p[0]*60+(p[1]||0);
    if(s>0&&s!==total) set(Math.min(Math.round(s),86399)); };
  type.onkeydown=e=>{ if(e.key==='Enter') type.blur(); if(e.key==='Escape'){ e.stopPropagation(); type.value=''; type.blur(); } };
  // the sound lives in the window's menu (the three dots), so the face gets the room
  win.moreMenu=()=>{ const d=document.createElement('div'); d.innerHTML=soundPickerHTML(toolSound('timer'),'When time’s up'); wireSoundPicker(d,v=>setToolSound('timer',v));
    const more=hiddenRows(body,[['[data-m=count]','timer','Countdown'],['[data-m=watch]','timer','Stopwatch'],['[data-set="60"]','timer','1 minute'],['[data-set="300"]','timer','5 minutes'],['[data-set="600"]','timer','10 minutes'],['[data-add]','plus','Add a minute']]); if(more) d.prepend(more); return d; };
  show();
}
