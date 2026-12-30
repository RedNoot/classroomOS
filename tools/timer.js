/* ============================================================
   APP: TIMER  (countdown + stopwatch)
   ============================================================ */
function buildTimer(body){
  body.innerHTML=`
    <div class="center-col">
      <div class="seg" data-mode>
        <button data-m="count" class="on">Countdown</button>
        <button data-m="watch">Stopwatch</button>
      </div>
      <div class="big-num" data-disp>05:00</div>
      <div class="row" style="justify-content:center" data-presets>
        <button class="btn sm" data-add="60">+1m</button>
        <button class="btn sm" data-add="300">+5m</button>
        <button class="btn sm" data-add="600">+10m</button>
        <button class="btn sm" data-set="0">Clear</button>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-go>Start</button>
        <button class="btn" data-reset>Reset</button>
      </div>
      <div class="row" style="justify-content:center" data-sndrow>${soundPickerHTML(toolSound('timer'),'When time\u2019s up')}</div>
    </div>`;
  wireSoundPicker(body.querySelector('[data-sndrow]'), v=>setToolSound('timer',v));
  let mode='count', total=300, remain=300, running=false, t0, raf, base=0;
  const disp=body.querySelector('[data-disp]');
  const goBtn=body.querySelector('[data-go]');
  const presets=body.querySelector('[data-presets]');
  const fmt=s=>{s=Math.max(0,Math.round(s));const m=Math.floor(s/60),ss=s%60;return `${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')}`};
  function show(){ disp.textContent = mode==='count'?fmt(remain):fmt(base); }
  function tick(){
    if(!running)return;
    const el=(performance.now()-t0)/1000;
    if(mode==='count'){
      remain=total-el;
      if(remain<=0){remain=0;running=false;goBtn.textContent='Start';toast({emoji:'⏱️',title:'Time is up!',sound:toolSound('timer'),dismiss:false});show();return;}
    }else{ base=el; }
    show(); raf=requestAnimationFrame(tick);
  }
  goBtn.onclick=()=>{
    running=!running;
    if(running){ goBtn.textContent='Pause'; t0=performance.now()-(mode==='count'?(total-remain):base)*1000; tick(); }
    else { goBtn.textContent='Start'; cancelAnimationFrame(raf); }
  };
  body.querySelector('[data-reset]').onclick=()=>{running=false;goBtn.textContent='Start';cancelAnimationFrame(raf);
    if(mode==='count'){remain=total;}else{base=0;} show();};
  presets.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{total+=+b.dataset.add;remain=total;running=false;goBtn.textContent='Start';cancelAnimationFrame(raf);show();});
  presets.querySelector('[data-set]').onclick=()=>{total=0;remain=0;show();};
  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{
    body.querySelectorAll('[data-mode] button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    mode=b.dataset.m;running=false;goBtn.textContent='Start';cancelAnimationFrame(raf);
    presets.style.display=mode==='count'?'flex':'none';
    if(mode==='watch')base=0; else {remain=total;}
    show();
  });
  show();
}
