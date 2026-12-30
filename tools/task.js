/* ============================================================
   APP: TASK / INSTRUCTION DISPLAY
   Two sides: writing it, and showing it. On the showing side each line is a step, and the words are as big as will fit.
   ============================================================ */
const TASK_FULL=18;   // the size it starts at, and anything over it: as big as fits. Under it (12 to 16) is smaller than that
function taskSteps(text){
  const lines=text.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
    const m=l.match(/^(\d{1,2})[.)]\s+(.+)$/)||l.match(/^([-*•])\s*(.+)$/); return m?{mark:/\d/.test(m[1])?m[1]:'•',text:m[2]}:{mark:'',text:l}; });
  // nobody typed a number or a dash: more than one line gets numbers
  if(lines.length>1&&lines.every(l=>!l.mark)) lines.forEach((l,i)=>l.mark=i+1);
  return lines;
}
function buildTask(body, win){
  body.dataset.nofit='1';
  // only while the window is open: which side is showing, and the step the class is up to (-1: not started)
  const st=win.task||(win.task={at:-1,edit:null}); st.watch?.disconnect();
  body.innerHTML=`<div class="tk">
      <div class="tk-show">
        <h2 class="tk-head" data-head></h2>
        <ol class="tk-steps" data-steps></ol>
        <div class="row tk-bar"><button class="btn primary" data-next></button><span class="sp"></span>
          <button class="btn sm" data-fs="-" title="Smaller words" aria-label="Smaller words">A−</button><button class="btn sm" data-fs="+" title="Bigger words" aria-label="Bigger words">A+</button>
          <button class="btn" data-edit>${I('pencil')}Edit</button></div>
      </div>
      <div class="tk-edit">
        <label>Heading<input class="field" data-title placeholder="Now we are…"></label>
        <label class="tk-write">What to do, one step on each line<textarea class="field" data-text placeholder="Put your name on the page&#10;Read the question twice&#10;Show your working"></textarea></label>
        <div class="row"><button class="btn primary" data-showit>${I('play')}Show the class</button><span class="tk-tip">Start a line with a dash for a dot, not a number.</span></div>
      </div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.tk'), ti=$('[data-title]'), tx=$('[data-text]'), head=$('[data-head]'), list=$('[data-steps]'), next=$('[data-next]'), show=$('.tk-show');
  let size=TASK_FULL, n=0;
  const save=()=>Store.set('task',{title:ti.value,text:tx.value,size});
  function draw(){
    const steps=taskSteps(tx.value); n=steps.length; if(st.at>n) st.at=-1;
    head.textContent=ti.value.trim(); head.hidden=!ti.value.trim();
    list.className='tk-steps'+(n===1?' one':''); list.innerHTML=steps.map((s,i)=>`<li>${n>1?`<button data-at="${i}">`:'<div>'}${n>1?`<b class="tk-n">${s.mark}</b>`:''}<span>${esc(s.text)}</span>${n>1?'</button>':'</div>'}</li>`).join('');
    list.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{ st.at=+b.dataset.at===st.at?-1:+b.dataset.at; mark(); });
    mark(); fit();
  }
  // where the class is up to: the step now is in full colour, the ones before it are ticked
  function mark(){
    root.classList.toggle('going',st.at>=0);
    list.querySelectorAll('li').forEach((li,i)=>{ const b=li.querySelector('.tk-n'); li.classList.toggle('now',i===st.at&&n>1); li.classList.toggle('was',i<st.at&&n>1); if(b){ b.dataset.mark??=b.textContent; b.innerHTML=i<st.at?I('tick'):esc(b.dataset.mark); } });
    next.hidden=n<2; next.innerHTML=st.at<0?`${I('play')}Start`:st.at<n-1?'Next step':st.at===n-1?`${I('tick')}Finished`:`${I('again')}Start again`;
    list.querySelector('.now')?.scrollIntoView({block:'nearest'});
  }
  next.onclick=()=>{ st.at=st.at>=n?-1:st.at+1; mark(); if(st.at===n){ tone('chime'); party(root); } else if(st.at>=0) tone('blip'); };
  // the biggest words that fit, in one column or two
  function fit(){
    if(!root.isConnected||st.edit||!show.clientHeight) return;
    let best=[0,1];
    for(const cols of n>3&&show.clientWidth>620?[1,2]:[1]){
      list.style.setProperty('--cols',cols); list.style.setProperty('--rows',Math.ceil(n/cols));
      let lo=22, hi=130; root.classList.add('sizing');
      while(hi-lo>1){ const m=(lo+hi)/2; root.style.setProperty('--ts',m+'px'); list.scrollHeight<=list.clientHeight+1&&list.scrollWidth<=list.clientWidth+1&&[...list.querySelectorAll('span')].every(s=>s.scrollWidth<=s.clientWidth+1)?lo=m:hi=m; }
      if(lo>best[0]) best=[lo,cols];
    }
    list.style.setProperty('--cols',best[1]); list.style.setProperty('--rows',Math.ceil(n/best[1]));
    root.style.setProperty('--ts',Math.max(18,best[0]*Math.min(1,size/TASK_FULL))+'px'); root.classList.remove('sizing');
    $('[data-fs="+"]').disabled=size>=TASK_FULL; $('[data-fs="-"]').disabled=size<=12||best[0]<=22;
  }
  function side(edit){ st.edit=edit; root.classList.toggle('editing',edit); if(!edit) draw(); }
  ti.oninput=save; tx.oninput=()=>{ st.at=-1; save(); };
  ti.onkeydown=e=>{ if(e.key==='Enter') tx.focus(); };
  $('[data-edit]').onclick=()=>{ side(true); tx.focus(); };
  $('[data-showit]').onclick=()=>{ if(!ti.value.trim()&&!tx.value.trim()){ tx.focus(); return flash('Type what the class should do first'); } side(false); };
  body.querySelectorAll('[data-fs]').forEach(b=>b.onclick=()=>{ size=Math.max(12,Math.min(TASK_FULL,Math.min(size,TASK_FULL)+(b.dataset.fs==='+'?2:-2))); save(); fit(); });
  win.moreMenu=()=>st.edit?null:hiddenRows(body,[['[data-next]','play',st.at<0?'Start':'Next step'],['[data-edit]','pencil','Edit'],['[data-fs="-"]','down','Smaller words'],['[data-fs="+"]','up','Bigger words']]);
  st.watch=new ResizeObserver(()=>fit()); st.watch.observe(show);
  document.fonts?.ready.then(()=>fit());
  Store.get('task',{title:'',text:'',size:TASK_FULL}).then(d=>{
    ti.value=d.title||''; tx.value=d.text||''; size=d.size||TASK_FULL; side(st.edit??!(ti.value.trim()||tx.value.trim()));
  });
}

GUIDES.task = {
  what:'Tell the class what to do, in words big enough for the back row.',
  how:[
    'Type a <b>heading</b> and the <b>steps</b>, one on each line.',
    '<b>Show the class</b> makes the words as big as the window allows. A bigger window means bigger words.',
    '<b>Start</b>, then <b>Next step</b>, lights up the step you\'re on. You can also tap any step.'
  ],
  tip:'Put the Timer next to it so everyone can see how long is left.'
};
