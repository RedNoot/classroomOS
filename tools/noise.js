/* ============================================================
   APP: NOISE METER (live microphone)
   A wombat is asleep in the window. Working noise lets it sleep; going over the teacher's line wakes it.
   The sound is only ever measured, here in the page: nothing is recorded, kept or sent.
   ============================================================ */
const WOMBAT=`<svg class="wombat" viewBox="0 0 320 210" aria-hidden="true"><ellipse cx="160" cy="196" rx="150" ry="12" fill="#000" opacity=".13"/><g class="tum"><path d="M22 196c-8-78 44-142 134-142 96 0 150 62 142 142z" fill="#9a7358"/><path d="M52 196c-4-34 12-58 40-58s42 24 38 58z" fill="#7d5a43" opacity=".55"/></g><g class="head"><g class="ears"><path d="M176 84c-7-26 6-41 25-33 11 5 15 17 13 32zM262 83c9-25-2-41-21-35-12 4-17 16-16 32z" fill="#6f4d38"/><path d="M185 82c-4-15 3-24 13-20 7 3 9 11 7 20zM254 81c5-15-1-24-11-21-7 3-10 10-9 20z" fill="#e8a99b"/></g><path d="M158 146c0-46 26-76 63-76s63 30 63 76c0 34-26 52-63 52s-63-18-63-52Z" fill="#b08a6d"/><ellipse cx="221" cy="158" rx="40" ry="30" fill="#d3b094"/><path d="M196 140c0-13 12-19 25-19s25 6 25 19c0 12-14 19-25 19s-25-7-25-19Z" fill="#3a2a25"/><ellipse cx="212" cy="131" rx="7" ry="4" fill="#fff" opacity=".35"/><path d="M221 159v11" stroke="#3a2a25" stroke-width="4" stroke-linecap="round"/><g class="lid" fill="none" stroke="#3a2a25" stroke-width="5" stroke-linecap="round"><path d="M176 117q10 9 20 0M246 117q10 9 20 0"/></g><g class="eye"><circle cx="186" cy="113" r="12" fill="#fff"/><circle cx="256" cy="113" r="12" fill="#fff"/><circle cx="187" cy="114" r="7" fill="#2a1e1a"/><circle cx="255" cy="114" r="7" fill="#2a1e1a"/><path class="half" d="M172 113a14 14 0 0 1 28 0zM242 113a14 14 0 0 1 28 0z" fill="#8e6b52"/></g><ellipse class="mouth" cx="221" cy="178" rx="13" ry="11" fill="#5b2028"/></g><g fill="#6f4d38"><rect x="60" y="180" width="52" height="19" rx="9.5"/><rect x="138" y="182" width="46" height="17" rx="8.5"/></g><g class="zz" fill="var(--ink)" font-weight="900"><text x="282" y="66" font-size="38">z</text><text x="300" y="36" font-size="27">z</text></g></svg>`;
function buildNoise(body, win){
  body.dataset.nofit='1';
  win.noiseOff?.();                       // drawn again while listening: the old microphone goes off first
  body.innerHTML=`<div class="noise" data-mood="off">
      <div class="noise-top">${WOMBAT}
        <div class="noise-words"><p class="noise-say" data-say role="status">Shh, sleeping</p><p class="noise-lbl" data-lbl></p></div></div>
      <div class="noise-meter"><div class="noise-bars" data-bars>${'<i></i>'.repeat(25)}</div>
        <div class="noise-line" data-marker><span>Limit <b data-tval></b></span></div>
        <input type="range" min="0" max="100" value="55" data-thresh aria-label="Noise limit: slide the line"></div>
      <div class="noise-foot">
        <p class="noise-count"><b data-count>0</b> <span data-times>times over the line</span></p>
        <div class="row"><button class="btn primary" data-start>Start listening</button><button class="btn" data-stop hidden>${I('pause')}Stop</button><button class="btn" data-reset>Reset count</button></div>
      </div></div>`;
  const $=s=>body.querySelector(s), root=$('.noise'), bars=[...$('[data-bars]').children], lbl=$('[data-lbl]'), sayEl=$('[data-say]');
  const marker=$('[data-marker]'), thresh=$('[data-thresh]'), startBtn=$('[data-start]'), stopBtn=$('[data-stop]'), countEl=$('[data-count]');
  const IDLE='It only listens for how loud it is. Nothing is recorded or sent.';
  const levels=[[20,'Silent'],[45,'Quiet working'],[70,'Partner talk'],[90,'Getting loud'],[101,'Too loud!']];
  const SAY={off:'Shh, sleeping',asleep:'Shh, sleeping',stirring:'Getting restless',awake:'You woke the wombat!'};
  let ac, stream, raf, asked=0, smoothed=0, over=false, lastDing=0, moodAt=0, lit=-1, shown='';
  let count=win.noiseCount||0;            // the count is still there after a redraw

  function mood(m){ if(root.dataset.mood===m) return; root.dataset.mood=m; if(sayEl.textContent!==SAY[m]) sayEl.textContent=SAY[m]; moodAt=performance.now(); }
  function placeLine(){ const v=+thresh.value; marker.style.left=v+'%'; marker.dataset.side=v>72?'l':'r'; $('[data-tval]').textContent=v; bars.forEach((b,i)=>b.dataset.z=i*4<v*.75?'low':i*4<v?'mid':'high'); }
  function setCount(n){ count=win.noiseCount=n; countEl.textContent=n; $('[data-times]').textContent=(n===1?'time':'times')+' over the line'; $('[data-reset]').disabled=!n; }
  function render(level){
    const on=Math.round(level/4); if(on!==lit){ lit=on; bars.forEach((b,i)=>b.classList.toggle('on',i<on)); }
    const text=(levels.find(l=>level<l[0])||levels[4])[1]; if(text!==shown){ shown=text; lbl.textContent=text; }
    // awake for at least a moment, so it can be seen; and it settles a little below where it woke, so it doesn't flicker
    const t=+thresh.value, m=root.dataset.mood, held=performance.now()-moodAt;
    if(over) mood('awake'); else if(m==='awake'&&held<1600) return;
    else if(level>t*(m==='stirring'?.64:.75)) mood('stirring'); else if(m!=='stirring'||held>700) mood('asleep');
  }
  Store.get('noise',{threshold:55}).then(d=>{ thresh.value=d.threshold; placeLine(); });
  thresh.oninput=()=>{ if(+thresh.value<5) thresh.value=5; placeLine(); Store.set('noise',{threshold:+thresh.value}); };
  placeLine(); setCount(count); lbl.textContent=IDLE;
  $('[data-reset]').onclick=()=>setCount(0);

  function off(why){
    asked++; cancelAnimationFrame(raf); gone.disconnect();
    try{ if(stream) stream.getTracks().forEach(t=>{ t.onended=null; t.stop(); }); }catch(e){}
    try{ if(ac) ac.close(); }catch(e){}
    stream=ac=null; over=false; smoothed=0; if(win.noiseOff===off) win.noiseOff=null;
    startBtn.hidden=false; startBtn.disabled=false; stopBtn.hidden=true; render(0); mood('off'); shown=''; lbl.textContent=typeof why==='string'?why:IDLE;
  }
  // closing the window switches the microphone off there and then, however it was closed
  const gone=new MutationObserver(()=>{ if(!root.isConnected) off(); });
  stopBtn.onclick=()=>off();

  startBtn.onclick=async()=>{
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ lbl.textContent='This view can’t use a microphone. Open Classroom OS in its own browser tab and try again.'; return; }
    const mine=++asked; startBtn.disabled=true; lbl.textContent='Say yes if the browser asks to use the microphone.';
    win.noiseOff=off; gone.observe(document.getElementById('desktop'),{childList:true}); gone.observe(body,{childList:true});
    let got;
    try{ got=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}); }
    catch(err){
      if(mine===asked) off(err.name==='NotAllowedError'?'The microphone is blocked. Allow it next to the web address, then press Start again.'
        :err.name==='NotFoundError'?'No microphone was found on this computer.':'The microphone wouldn’t start ('+err.name+'). Another program may be using it.');
      return;
    }
    if(mine!==asked||!root.isConnected){ got.getTracks().forEach(t=>t.stop()); return; }   // closed while the browser was still asking
    stream=got; stream.getTracks().forEach(t=>t.onended=()=>off('The microphone was unplugged or switched off.'));
    ac=new (window.AudioContext||window.webkitAudioContext)();
    const analyser=ac.createAnalyser(); analyser.fftSize=512; ac.createMediaStreamSource(stream).connect(analyser);
    const buf=new Uint8Array(analyser.fftSize);
    startBtn.hidden=true; stopBtn.hidden=false; mood('asleep');
    const tick=()=>{
      if(!stream) return;
      if(!root.isConnected) return off();
      if(!root.getClientRects().length) return off('The microphone went off while this was put away. Press Start to listen again.');   // out of sight, it never listens
      analyser.getByteTimeDomainData(buf);
      let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; }
      smoothed=smoothed*0.82+Math.min(100,Math.sqrt(sum/buf.length)*400)*0.18;
      const t=+thresh.value;
      if(smoothed>t){ if(!over && performance.now()-lastDing>1200){ over=true; lastDing=performance.now(); setCount(count+1); tone('ding'); } }
      else if(smoothed<t-7) over=false;   // it has to drop a bit before it can count again
      render(smoothed);
      raf=requestAnimationFrame(tick);
    };
    tick();
  };
  win.moreMenu=()=>hiddenRows(body,[['[data-reset]','again','Reset count']]);
}

GUIDES.noise = {
  what:'A sleeping wombat that wakes up when the class gets too loud.',
  how:[
    'Press <b>Start listening</b> and allow the microphone.',
    '<b>Slide the line</b> on the meter to set the limit. Normal working noise should sit just under it.',
    'Over the line, the wombat wakes, it dings once and the count goes up by one.'
  ],
  tip:'It only measures how loud the room is. No sound is recorded, kept or sent, and the microphone goes off when you stop it, put the window away or close it.'
};
