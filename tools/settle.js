/* ============================================================
   APP: SETTLE
   A paper lotus that opens as the class breathes in and closes as they breathe out, with the seconds in the middle.
   ============================================================ */
const SETTLE_LOTUS=(()=>{
  const ring=(cls,n,off,d)=>`<g class="${cls}">${Array.from({length:n},(_,i)=>`<path transform="rotate(${off+i*360/n})" d="${d}"/>`).join('')}</g>`;
  return `<svg class="lotus" viewBox="-200 -200 400 400" aria-hidden="true"><circle class="lotus-pond" r="196"/>
    ${ring('lotus-back',8,22.5,'M0-40C-62-92-44-158 0-190 44-158 62-92 0-40Z')}${ring('lotus-front',8,0,'M0-30C-56-74-42-130 0-160 42-130 56-74 0-30Z')}
    <circle class="lotus-heart" r="84"/><g class="lotus-face"><path d="M-34 44q9 9 18 0M16 44q9 9 18 0M-9 56q9 8 18 0"/></g></svg>`;
})();
function buildSettle(body, win){
  body.dataset.nofit='1';
  // it all stays with the window, so being drawn again part-way doesn't start the class over
  const st=win.settle||(win.settle={state:'setup',secs:Math.max(3,Math.min(900,parseInt(SETTINGS.settleSecs)||30)),left:0,end:0});
  clearInterval(st.beat);
  body.innerHTML=`<div class="settle"><div class="settle-top"><div class="settle-main">${SETTLE_LOTUS}<b class="settle-num" data-num></b></div>
      <p class="settle-cap" data-cap role="status"></p></div><div class="settle-foot" data-foot></div></div>`;
  const $=s=>body.querySelector(s), root=$('.settle'), clamp=v=>Math.max(3,Math.min(900,Math.round(v)||30));
  const left=()=>st.state==='run'?Math.max(0,(st.end-Date.now())/1000):st.left;
  const fmt=s=>{ s=Math.ceil(s-.05); return s<60?String(s):`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
  const words=t=>{ const c=$('[data-cap]'); if(c.textContent!==t) c.textContent=t; };
  function show(){
    const v=st.state==='setup'?st.secs:left(), t=fmt(v); $('[data-num]').textContent=st.state==='done'?'':t; root.style.setProperty('--n',Math.max(2,t.length));
    if(st.state==='run') words(Math.floor((st.secs-v)/4)%2?'Breathe out…':'Breathe in…');     // four seconds each way, in step with the petals
  }
  function tick(){
    if(!root.isConnected) return clearInterval(st.beat);      // closed: no chime from a window that's gone
    if(left()>0) return show();
    clearInterval(st.beat); st.left=0; go('done'); try{ tone(toolSound('settle')); }catch(e){}
  }
  function go(state){
    if(state==='run'){ st.end=Date.now()+st.left*1000; }else if(state==='paused') st.left=left();
    st.state=state; clearInterval(st.beat); draw(); if(state==='run') st.beat=setInterval(tick,200);
  }
  const begin=()=>{ SETTINGS.settleSecs=st.secs; saveSettings(); st.left=st.secs; go('run'); };
  function draw(){
    const s=st.state, foot=$('[data-foot]'); root.dataset.state=s; root.style.setProperty('--at',-(st.secs-left())+'s');
    if(s==='setup'){
      foot.innerHTML=`<button class="btn primary" data-start>${I('play')}Start</button>
        <div class="seg settle-pre">${[15,30,60,120].map(v=>`<button data-pre="${v}">${v<60?v+' s':v/60+' min'}</button>`).join('')}</div>
        <div class="row settle-own" data-drop="1"><button class="btn sm" data-d="-10" aria-label="10 seconds less">−10</button><label><input class="field" type="number" inputmode="numeric" min="3" max="900" value="${st.secs}" data-secs> seconds</label><button class="btn sm" data-d="10" aria-label="10 seconds more">+10</button></div>`;
      const set=v=>{ st.secs=clamp(v); $('[data-secs]').value=st.secs; mark(); show(); }, mark=()=>foot.querySelectorAll('[data-pre]').forEach(b=>{ b.classList.toggle('on',+b.dataset.pre===st.secs); b.setAttribute('aria-pressed',+b.dataset.pre===st.secs); });
      foot.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>set(+b.dataset.pre)); foot.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>set(st.secs+ +b.dataset.d));
      $('[data-secs]').onchange=e=>set(+e.target.value); $('[data-start]').onclick=begin; mark(); words('Breathe together until the room is calm');
    }else if(s==='done'){
      foot.innerHTML=`<button class="btn primary" data-restart>${I('again')}Again</button><button class="btn" data-new>New time</button>`;
      $('[data-restart]').onclick=begin; $('[data-new]').onclick=()=>go('setup'); words('All settled');
    }else{
      foot.innerHTML=`<button class="btn primary" data-toggle>${I(s==='run'?'pause':'play')}${s==='run'?'Pause':'Keep going'}</button><button class="btn" data-stop>Stop</button>`;
      $('[data-toggle]').onclick=()=>go(st.state==='run'?'paused':'run'); $('[data-stop]').onclick=()=>go('setup'); if(s==='paused') words('Paused');
    }
    show();
  }
  win.moreMenu=()=>{ const d=document.createElement('div'); d.innerHTML=soundPickerHTML(toolSound('settle'),'Chime when done'); wireSoundPicker(d,v=>setToolSound('settle',v));
    const more=hiddenRows(body,[[15,'15 seconds'],[30,'30 seconds'],[60,'1 minute'],[120,'2 minutes']].map(([v,n])=>[`[data-pre="${v}"]`,'settle',n]).concat([['[data-d="-10"]','min','10 seconds less'],['[data-d="10"]','plus','10 seconds more'],['[data-new]','settle','New time']])); if(more) d.prepend(more); return d; };
  draw(); if(st.state==='run') st.beat=setInterval(tick,200);
}

GUIDES.settle = {
  what:'A slow breath together, to bring the room back down after lunch or PE.',
  how:[
    'Choose how long, then press <b>Start</b>.',
    'Breathe in while the flower opens, and out while it closes. Four seconds each way.',
    'A soft chime plays at the end. Pause or stop whenever you like.'
  ],
  tip:'The chime can be changed or turned off in the window’s three dots.'
};
