/* ============================================================
   APP: NOISE METER (live microphone)
   ============================================================ */
function buildNoise(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:12px">
      <div class="center-col" style="height:auto;gap:8px">
        <div style="font-size:52px" data-emoji>🎤</div>
        <div style="width:100%;position:relative;padding-top:4px">
          <div class="noise-bar"><div class="noise-fill" data-fill></div></div>
          <div data-marker title="Noise limit" style="position:absolute;top:0;width:3px;height:34px;background:var(--bad);border-radius:2px;transform:translateX(-1px)"></div>
        </div>
        <div class="muted" data-lbl>Tap “Start” to begin listening</div>
      </div>

      <div class="row" style="justify-content:center">
        <button class="btn primary" data-start>🎤 Start</button>
        <button class="btn" data-stop style="display:none">⏹ Stop</button>
      </div>

      <div class="row" style="justify-content:center;gap:8px">
        <span class="muted">Limit</span>
        <input type="range" min="5" max="100" value="55" class="field" data-thresh style="padding:0;max-width:170px">
        <span class="pill" data-tval>55</span>
      </div>

      <div class="center-col" style="height:auto;gap:2px">
        <div class="muted">Times over the limit</div>
        <div class="big-num" data-count style="font-size:60px">0</div>
        <button class="btn sm" data-reset>Reset counter</button>
      </div>

      <div class="hint" data-hint>The bar shows live volume. When the class crosses the red line it dings and adds one to the counter.</div>
    </div>`;

  const fill=body.querySelector('[data-fill]'), emo=body.querySelector('[data-emoji]'), lbl=body.querySelector('[data-lbl]');
  const marker=body.querySelector('[data-marker]'), thresh=body.querySelector('[data-thresh]'), tval=body.querySelector('[data-tval]');
  const startBtn=body.querySelector('[data-start]'), stopBtn=body.querySelector('[data-stop]');
  const countEl=body.querySelector('[data-count]'), hint=body.querySelector('[data-hint]');

  const levels=[
    {max:20,c:'var(--good)',e:'🤫',t:'Silent'},
    {max:45,c:'var(--good)',e:'🙂',t:'Quiet working'},
    {max:70,c:'var(--warn)',e:'😐',t:'Partner talk'},
    {max:90,c:'var(--warn)',e:'😮',t:'Getting loud'},
    {max:101,c:'var(--bad)',e:'🙉',t:'Too loud!'},
  ];
  function placeMarker(){ marker.style.left = thresh.value + '%'; tval.textContent = thresh.value; }
  function render(level){
    fill.style.width=level+'%';
    const L=levels.find(l=>level<l.max)||levels[levels.length-1];
    fill.style.background=L.c; emo.textContent=L.e; lbl.textContent=L.t;
  }
  Store.get('noise',{threshold:55}).then(d=>{ thresh.value=d.threshold; placeMarker(); });
  thresh.oninput=()=>{ placeMarker(); Store.set('noise',{threshold:+thresh.value}); };
  placeMarker();

  let ac, stream, analyser, raf, running=false, smoothed=0, over=false, lastDing=0, count=0;
  countEl.textContent=count;
  body.querySelector('[data-reset]').onclick=()=>{ count=0; countEl.textContent=0; };

  function cleanup(){
    running=false; cancelAnimationFrame(raf);
    try{ if(stream) stream.getTracks().forEach(t=>t.stop()); }catch(e){}
    try{ if(ac) ac.close(); }catch(e){}
    startBtn.style.display='inline-block'; stopBtn.style.display='none';
    emo.textContent='🎤'; lbl.textContent='Stopped'; fill.style.width='0%';
  }
  stopBtn.onclick=cleanup;

  startBtn.onclick=async()=>{
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      hint.textContent='This view can’t access a microphone. Open the screen in its own browser tab and try again.'; return;
    }
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    }catch(err){
      hint.textContent = err.name==='NotAllowedError'
        ? 'Microphone permission was blocked. Allow mic access (or open this in its own browser tab), then tap Start again.'
        : 'Couldn’t start the microphone ('+err.name+'). Some embedded previews block mic access — opening in a normal browser tab usually fixes it.';
      return;
    }
    ac=new (window.AudioContext||window.webkitAudioContext)();
    const src=ac.createMediaStreamSource(stream);
    analyser=ac.createAnalyser(); analyser.fftSize=512;
    src.connect(analyser);
    const buf=new Uint8Array(analyser.fftSize);
    running=true; startBtn.style.display='none'; stopBtn.style.display='inline-block';
    hint.textContent='Listening… adjust the limit so normal working volume sits just under the red line.';

    const tick=()=>{
      if(!running) return;
      if(!document.contains(body)){ cleanup(); return; } // window closed
      analyser.getByteTimeDomainData(buf);
      let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; }
      const rms=Math.sqrt(sum/buf.length);
      const level=Math.min(100, rms*400);
      smoothed = smoothed*0.82 + level*0.18;
      render(smoothed);
      const t=+thresh.value;
      if(smoothed>t){
        if(!over && performance.now()-lastDing>1200){
          over=true; lastDing=performance.now(); count++; countEl.textContent=count; tone('ding');
        }
      } else if(smoothed < t-7){ over=false; }  // hysteresis so it re-arms cleanly
      raf=requestAnimationFrame(tick);
    };
    tick();
  };
}
