/* ============================================================
   APP: BEHAVIOUR tracker
   Private to the teacher, on a computer that is often on the big screen. So it opens as a form with the log shut away,
   and shuts itself again: when another tool comes to the front, when it's minimised or goes full screen, when the page
   is left, when the class changes, and after a minute with nothing happening.
   ============================================================ */
const BEHAVIOUR_TYPES={
  positive:{label:'Positive',icon:'points',c:'green'},
  warning:{label:'Warning',icon:'bell',c:'yellow'},
  consequence:{label:'Consequence',icon:'x',c:'coral'}
};
const BEHAVIOUR_IDLE=60000;
function buildBehavior(body, win){
  body.dataset.nofit='1';
  // what survives a redraw is only the half-filled form, and only for the same class. The log always starts shut.
  const cls=MyApps.className()||'', old=win.beh; old?.stop();
  const st=win.beh={cls, name:old&&old.cls===cls?old.name:'', note:old&&old.cls===cls?old.note:'', open:false, shut:!!old?.shut};
  if(!studentList().includes(st.name)){ if(st.name) st.note=''; st.name=''; }
  body.innerHTML=`<div class="bh">
      <div class="bh-form">${STUDENTS.length?'':`<div class="empty">${I('behavior')}<b>Who is this about?</b><p>Add your class, then record how someone is going in two taps.</p><button class="btn primary" data-add>Add students</button></div>`}
        <select class="field bh-name" data-name aria-label="Student"></select>
        <div class="bh-types">${Object.entries(BEHAVIOUR_TYPES).map(([k,t])=>`<button class="bh-t" data-t="${k}" style="--c:var(--${t.c})">${I(t.icon)}<b>${t.label}</b></button>`).join('')}</div>
        <input class="field" data-note aria-label="Note" placeholder="Note, if you want one" autocomplete="off">
      </div>
      <div class="bh-on" role="status"><span>${I('bell')}</span><div><b>The log is showing</b><p>Anyone who can see this screen can read it.</p></div><button class="btn primary" data-hide>${I('lock')}Hide it</button></div>
      <div class="bh-log">
        <div class="big-list wide" data-log></div>
        <div class="bh-cover">${I('lock')}<span><b data-count></b><small>Hidden. Only on this computer.</small></span><button class="btn" data-show>Show log</button></div>
      </div>
      <div class="row bh-end"><button class="btn sm danger" data-clear>${I('trash')}<span>Clear the whole log</span></button></div>
      <div class="bh-shut"><div class="bh-folder">${I('lock')}<b>Behaviour log</b><p>Put away so nobody else reads it.</p><button class="btn primary" data-open>Open</button></div></div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.bh'), sel=$('[data-name]'), note=$('[data-note]'), log=$('[data-log]'), clear=$('[data-clear]'), words=clear.querySelector('span');
  function fillNames(){
    sel.innerHTML=`<option value="">${STUDENTS.length?'Choose a student':'No class list yet'}</option>`+(STUDENTS.length?studentList():[]).map(n=>`<option${n===st.name?' selected':''}>${esc(n)}</option>`).join('');
  }
  // the day, for entries from another day: the number each entry was given is the moment it was made
  const day=e=>{ const d=new Date(e.id); return e.id>1e12&&d.toDateString()!==new Date().toDateString()?d.toLocaleDateString('en-AU',{weekday:'short',day:'numeric',month:'short'}):''; };
  function render(){
    log.innerHTML=BEHAVIOR.length?'':`<div class="empty">${I('behavior')}<b>Nothing in the log yet</b><p>What you record is kept here, for you only.</p></div>`;
    [...BEHAVIOR].reverse().forEach(e=>{
      const t=BEHAVIOUR_TYPES[e.type]||{label:e.type||'Other',icon:'behavior',c:'grey'}, d=document.createElement('div'); d.className='list-item bh-item'; d.style.setProperty('--c',`var(--${t.c})`);
      d.innerHTML=`<span class="bh-tag" title="${esc(t.label)}">${I(t.icon)}</span><span class="nm"><b>${esc(e.name)}</b><small><i>${esc(t.label)}</i>${e.note?' '+esc(e.note):''}</small></span><span class="bh-time">${day(e)?esc(day(e))+'<br>':''}${esc(e.time)}</span>`;
      log.append(d); });
    $('[data-count]').textContent=!BEHAVIOR.length?'The log is empty':`${BEHAVIOR.length} in the log`;
    clear.disabled=!BEHAVIOR.length; growLists(win);
  }
  // which of the three it is: the form, the log, or shut away
  function look(){
    root.classList.toggle('open',st.open); root.classList.toggle('shut',st.shut); disarm();
    log.inert=!st.open||st.shut; $('.bh-form').inert=st.shut;
    if(st.open&&!st.shut){ log.scrollTop=0; } growLists(win);
  }
  // put it away: the log always, and the form too if there's something on it
  function away(){ if(!st.open&&!st.name&&!st.note) return; st.open=false; if(st.name||st.note) st.shut=true; look(); }
  let idle, armed;
  function touch(){ clearTimeout(idle); idle=setTimeout(()=>{ if(body.isConnected) away(); },BEHAVIOUR_IDLE); }
  for(const ev of ['pointerdown','pointermove','keydown','wheel','touchmove']) root.addEventListener(ev,touch,{passive:true});
  const onPage=()=>{ if(!win.isConnected) return st.stop(); if(document.hidden) away(); };
  const watch=new MutationObserver(()=>{ if(!win.isConnected) return st.stop();
    const full=win.classList.contains('winfull')||win.dataset.max==='1';
    if(!win.classList.contains('front')||win.style.display==='none'||(full&&!st.full)) away(); st.full=full; });
  st.full=win.classList.contains('winfull')||win.dataset.max==='1';
  st.stop=()=>{ clearTimeout(idle); clearTimeout(armed); watch.disconnect(); document.removeEventListener('visibilitychange',onPage); };
  document.addEventListener('visibilitychange',onPage); watch.observe(win,{attributes:true,attributeFilter:['class','style','data-max']}); touch();

  sel.onchange=()=>{ st.name=sel.value; }; note.value=st.note; note.oninput=()=>{ st.note=note.value; };
  body.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{
    if(!STUDENTS.length) return;
    if(!sel.value){ sel.focus(); sel.classList.remove('ask'); void sel.offsetWidth; sel.classList.add('ask'); return flash('Choose a student first'); }
    BEHAVIOR.push({id:Date.now(),name:sel.value,type:b.dataset.t,note:note.value.trim(),
      time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})});
    Store.set('behavior',BEHAVIOR); note.value=st.note=''; sel.value=st.name=''; render();
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    tone(b.dataset.t==='positive'?'blip':'ding'); flash('Saved to your log');   // no name and no type: this is on the big screen
  });
  if($('[data-add]')) $('[data-add]').onclick=()=>openStudentEditor(()=>refreshOpen(['names','groups','queue','points','behavior','grid','jobs','seating']));
  $('[data-show]').onclick=()=>{ st.open=true; look(); };
  $('[data-hide]').onclick=()=>{ st.open=false; look(); };
  $('[data-open]').onclick=()=>{ st.shut=false; look(); };
  function disarm(){ clearTimeout(armed); delete clear.dataset.sure; words.textContent='Clear the whole log'; }
  clear.onclick=()=>{
    if(!clear.dataset.sure){ clear.dataset.sure='1'; words.textContent='Tap again to clear it'; armed=setTimeout(disarm,3000); return; }
    disarm(); BEHAVIOR=[]; Store.set('behavior',BEHAVIOR); render(); flash('Log cleared. Undo brings it back.');
  };
  fillNames(); render(); look();
}

GUIDES.behavior = {
  what:'A quick private note about how a student is going.',
  how:[
    '<b>Choose a student</b>, add a note if you want one, then tap <b>Positive</b>, <b>Warning</b> or <b>Consequence</b> to save it.',
    'The log stays hidden. <b>Show log</b> opens it, so check who can see the screen first.',
    'It hides itself again when you open another tool, go full screen, leave the page, or do nothing for a minute.'
  ],
  tip:'The log stays on this computer. It isn\'t sent anywhere, even when you\'re signed in.'
};
