/* ============================================================
   APP: POMODORO / FOCUS
   A green tomato ripens while the class works. The break is a cup of tea that empties.
   ============================================================ */
const TOMATO_BODY='M120 62C66 30 12 66 12 126c0 52 44 88 108 88s108-36 108-88C228 66 174 30 120 62Z', CUP_BODY='M34 84h146l-10 100a28 28 0 0 1-28 26H72a28 28 0 0 1-28-26Z';
function focusPicture(kind){
  const id='pom'+Math.random().toString(36).slice(2), face=`<g class="pom-face" fill="none" stroke="var(--onc)" stroke-width="7" stroke-linecap="round">`;
  return kind==='focus'
    ? `<svg class="pom-pic" viewBox="0 0 240 222" aria-hidden="true"><clipPath id="${id}"><path d="${TOMATO_BODY}"/></clipPath><path d="${TOMATO_BODY}" fill="var(--green)"/><g clip-path="url(#${id})"><rect class="pom-level" x="0" y="46" width="240" height="170" fill="var(--coral)"/><path d="M52 66c-22 16-30 40-26 66" fill="none" stroke="var(--paper)" stroke-width="11" stroke-linecap="round" opacity=".5"/></g>
      <path d="M120 60C104 40 78 34 52 44c14 4 22 12 26 24 12-6 22-6 30 2 2 12 6 22 14 30 6-8 10-18 11-30 9-8 20-8 32-1 3-12 11-21 25-25-27-10-54-4-70 16Z" fill="color-mix(in srgb,var(--green) 52%,var(--onc))"/><path d="M114 60c0-20 4-36 16-52l13 8c-9 13-12 26-11 44Z" fill="color-mix(in srgb,var(--green) 40%,var(--onc))"/>
      ${face}<path d="M74 138q10 9 20 0M146 138q10 9 20 0M106 160q14 12 28 0"/></g></svg>`
    : `<svg class="pom-pic" viewBox="0 0 240 222" aria-hidden="true"><clipPath id="${id}"><path d="${CUP_BODY}"/></clipPath><g class="pom-steam" fill="none" stroke="var(--soft)" stroke-width="8" stroke-linecap="round" opacity=".55"><path d="M80 66c-12-14 12-24 0-42"/><path d="M108 66c-12-14 12-24 0-42"/><path d="M136 66c-12-14 12-24 0-42"/></g>
      <path d="M170 106h14a26 26 0 0 1 0 52h-20" fill="none" stroke="var(--blue)" stroke-width="16"/><path d="${CUP_BODY}" fill="color-mix(in srgb,var(--blue) 38%,var(--paper))"/><g clip-path="url(#${id})"><rect class="pom-level" x="0" y="84" width="240" height="128" fill="var(--blue)"/></g>
      ${face}<path d="M72 136q9 8 18 0M124 136q9 8 18 0M94 156q13 12 26 0"/></g></svg>`;
}
function buildPomodoro(body, win){
  body.dataset.nofit='1';
  // Times are "when does it end", so it stays right when the tab sleeps. It all stays with the window if the tool is drawn again.
  const st=win.pomo||(win.pomo={phase:'focus',f:25,b:5,left:25*60,end:0,sessions:0}); clearInterval(st.beat);
  body.innerHTML=`<div class="pom">
      <div class="pom-main"><div class="pom-pair"><div class="pom-art" data-art></div>
        <div class="pom-words"><p class="pom-phase" data-phase role="status"></p><div class="pom-time" data-disp></div><p class="pom-next" data-next></p></div></div></div>
      <p class="pom-done" data-done></p>
      <div class="pom-foot" data-strip>
        <div class="row"><button class="btn primary" data-go></button><button class="btn" data-skip data-drop="2"></button><button class="btn" data-reset data-drop="3">Reset</button></div>
        <div class="row pom-sets" data-drop="1"><label>Focus<input type="number" inputmode="numeric" class="field" data-f min="1" max="180" value="${st.f}"></label><label>Break<input type="number" inputmode="numeric" class="field" data-b min="1" max="180" value="${st.b}"></label><span>min</span></div>
      </div></div>`;
  const $=s=>body.querySelector(s), root=$('.pom');
  const total=()=>(st.phase==='focus'?st.f:st.b)*60, left=()=>st.end?Math.max(0,(st.end-Date.now())/1000):st.left;
  const fmt=s=>{ s=Math.ceil(s-.05); return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; };
  function show(){
    const v=left(), on=!!st.end, focus=st.phase==='focus';
    $('[data-disp]').textContent=fmt(v); root.classList.toggle('long',v>=6000); root.classList.toggle('running',on);
    const gone=1-v/total(); root.style.setProperty('--gone',Math.max(0,Math.min(1,focus?1-gone:gone)));   // the tomato fills up, the tea goes down
    $('[data-go]').textContent=on?'Pause':v<total()?'Keep going':focus?'Start focus':'Start break';
    const at=new Date(Date.now()+v*1000), clock=`${at.getHours()%12||12}:${String(at.getMinutes()).padStart(2,'0')}`;
    $('[data-next]').textContent=on?`${focus?'Break':'Back to focus'} at ${clock}`:`then ${focus?st.b+' min break':st.f+' min focus'}`;
  }
  function phase(p){
    st.phase=p; st.end=0; st.left=total(); draw();
  }
  function draw(){
    const focus=st.phase==='focus'; root.dataset.part=st.phase; $('[data-art]').innerHTML=focusPicture(st.phase);
    $('[data-phase]').textContent=focus?'Focus':'Break'; $('[data-skip]').textContent=focus?'Skip to break':'Skip to focus';
    const n=st.sessions; $('[data-done]').innerHTML=n?`<span aria-hidden="true">${I('pomodoro').repeat(Math.min(n,8))}</span>${n} ${n===1?'session':'sessions'} done`:'';
    show();
  }
  function tick(){
    if(!root.isConnected) return clearInterval(st.beat);     // closed: no alarm later from a timer nobody can see
    if(left()>0) return show();
    clearInterval(st.beat); const focus=st.phase==='focus'; if(focus) st.sessions++;
    toast({emoji:focus?'☕':'🍅',title:focus?'Break time!':'Back to focus!',sound:toolSound('pomodoro'),dismiss:false});
    phase(focus?'break':'focus'); if(focus) party($('[data-art]'));
  }
  const run=()=>{ clearInterval(st.beat); st.beat=setInterval(tick,250); };
  $('[data-go]').onclick=()=>{ if(st.end){ st.left=left(); st.end=0; clearInterval(st.beat); }else{ st.end=Date.now()+st.left*1000; run(); } show(); };
  $('[data-skip]').onclick=()=>{ clearInterval(st.beat); phase(st.phase==='focus'?'break':'focus'); };
  $('[data-reset]').onclick=()=>{ clearInterval(st.beat); st.sessions=0; phase('focus'); };
  // new minutes count from when this part began, so changing them part-way keeps the time already done
  function minutes(which, v){
    v=Math.max(1,Math.min(180,Math.round(+v)||(which==='f'?25:5))); const was=total(); st[which]=v; $(`[data-${which}]`).value=v;
    const more=total()-was; if(st.end) st.end+=more*1000; else st.left=Math.max(0,st.left+more); show();
  }
  $('[data-f]').onchange=e=>minutes('f',e.target.value); $('[data-b]').onchange=e=>minutes('b',e.target.value);
  win.moreMenu=()=>{
    const d=document.createElement('div'); d.innerHTML=soundPickerHTML(toolSound('pomodoro'),'When it changes over'); wireSoundPicker(d,v=>setToolSound('pomodoro',v));
    if(!$('.pom-sets').offsetParent){ const m=document.createElement('div'); m.className='pom-menu'; m.innerHTML=[['f','Focus minutes'],['b','Break minutes']].map(([k,n])=>`<label class="check-row"><span>${n}</span><input type="number" inputmode="numeric" class="field" min="1" max="180" value="${st[k]}" data-m="${k}"></label>`).join('');
      m.querySelectorAll('input').forEach(i=>i.onchange=()=>minutes(i.dataset.m,i.value)); d.prepend(m); }
    const more=hiddenRows(body,[['[data-skip]','right',$('[data-skip]').textContent],['[data-reset]','again','Reset']]); if(more) d.prepend(more); return d; };
  draw(); if(st.end) run();
}

GUIDES.pomodoro = {
  what:'Work time, then break time, then work time again. The tomato ripens as the class works.',
  how:[
    'Set the <b>Focus</b> and <b>Break</b> minutes, then press <b>Start focus</b>.',
    'When the time is up it chimes and gets the next part ready. Press start when the class is.',
    'Each finished focus time adds a small tomato at the bottom.'
  ],
  tip:'The sound it makes is in the window’s three dots.'
};
