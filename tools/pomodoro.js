/* ============================================================
   APP: POMODORO / FOCUS
   ============================================================ */
function buildPomodoro(body){
  body.innerHTML=`
    <div class="center-col">
      <div class="pill" data-phase>Focus</div>
      <div class="big-num" data-disp>25:00</div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-go>Start</button>
        <button class="btn" data-skip>Skip</button>
        <button class="btn sm" data-reset>Reset</button>
      </div>
      <div class="row" style="justify-content:center">
        <span class="muted">Focus</span><input type="number" class="field" data-f value="25" style="width:64px">
        <span class="muted">Break</span><input type="number" class="field" data-b value="5" style="width:64px">
      </div>
      <div class="row" style="justify-content:center" data-sndrow>${soundPickerHTML(toolSound('pomodoro'),'Phase change')}</div>
      <div class="muted" data-done>Sessions completed: 0</div>
    </div>`;
  wireSoundPicker(body.querySelector('[data-sndrow]'), v=>setToolSound('pomodoro',v));
  let phase='focus', running=false, remain=25*60, raf, t0, sessions=0;
  const disp=body.querySelector('[data-disp]'),ph=body.querySelector('[data-phase]'),go=body.querySelector('[data-go]');
  const fmt=s=>{s=Math.max(0,Math.round(s));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};
  const dur=()=> (phase==='focus'?+body.querySelector('[data-f]').value:+body.querySelector('[data-b]').value)*60;
  function setPhase(p){phase=p;ph.textContent=p==='focus'?'🍅 Focus':'☕ Break';remain=dur();disp.textContent=fmt(remain);}
  function tick(){if(!running)return;remain=dur()-(performance.now()-t0)/1000;
    if(remain<=0){running=false;go.textContent='Start';
      if(phase==='focus'){sessions++;body.querySelector('[data-done]').textContent='Sessions completed: '+sessions;}
      toast({emoji:phase==='focus'?'☕':'🍅',title:phase==='focus'?'Break time!':'Back to focus!',sound:toolSound('pomodoro'),dismiss:false});
      setPhase(phase==='focus'?'break':'focus');return;}
    disp.textContent=fmt(remain);raf=requestAnimationFrame(tick);}
  go.onclick=()=>{running=!running;if(running){go.textContent='Pause';t0=performance.now()-(dur()-remain)*1000;tick();}else{go.textContent='Start';cancelAnimationFrame(raf);}};
  body.querySelector('[data-skip]').onclick=()=>{running=false;go.textContent='Start';cancelAnimationFrame(raf);setPhase(phase==='focus'?'break':'focus');};
  body.querySelector('[data-reset]').onclick=()=>{running=false;go.textContent='Start';cancelAnimationFrame(raf);setPhase('focus');sessions=0;body.querySelector('[data-done]').textContent='Sessions completed: 0';};
  setPhase('focus');
}
