/* ============================================================
   APP: NAME PICKER
   ============================================================ */
function buildNames(body, win){
  // What's been picked stays with this window: a redraw keeps it, a different class starts fresh.
  const cls=(demoMode?'demo:':'')+MyApps.className();
  const st=win.names&&win.names.cls===cls?win.names:(win.names={cls,mode:win.names?.mode||'classic',noRep:win.names?.noRep!==false,done:[]});
  const inApps=MyApps.inClass()&&!demoMode;
  if(!STUDENTS.length&&inApps){
    body.innerHTML=`<div class="empty">${I('names')}<b>Nobody in this class yet</b><p>Add the students once and every tool has them.</p><button class="btn primary" data-edit>Edit students</button></div>`;
    body.querySelector('[data-edit]').onclick=()=>MyApps.editStudents(); return;
  }
  body.innerHTML=`<div class="names">
      <div class="names-main" data-stage>
        <div class="names-shuffle" data-classic><b data-name></b></div>
        <div class="names-wheel" data-wheelview><div class="wheel-wrap"><div class="wheel-pointer"></div><canvas class="wheel" data-wheel role="img" aria-label="A wheel with a slice for each student"></canvas></div><b data-wheelresult></b></div>
        <div class="names-edit" data-editor hidden><label for="nm-${win.dataset.key}">Type your class once and every tool has it</label>
          <textarea class="field" id="nm-${win.dataset.key}" data-entries placeholder="Paste names: commas, or one on each line"></textarea>
          <div class="row"><button class="btn primary" data-save>Save list</button><button class="btn" data-cancel>Cancel</button></div></div>
      </div>
      <div class="names-foot">
        <p data-count role="status"></p>
        <div class="row names-acts" data-strip><button class="btn primary" data-pick></button><button class="btn" data-restart data-drop="4">Start over</button>
          <div class="seg" data-mode data-drop="3"><button data-m="classic">Shuffle</button><button data-m="wheel">Wheel</button></div>
          <label class="opt-row" data-drop="2"><input type="checkbox" data-noRepeat ${st.noRep?'checked':''}><b>No repeats</b></label>
          <button class="btn sm ghost" data-edit data-drop="1">${I('pencil')}Edit list</button></div>
      </div></div>`;
  const $=s=>body.querySelector(s), stage=$('[data-stage]'), nm=$('[data-name]'), ed=$('[data-editor]'), ta=$('[data-entries]'), cv=$('[data-wheel]'), res=$('[data-wheelresult]'), pickBtn=$('[data-pick]');
  let busy=false;
  // who can still come up: the list, less one for each name already picked (two students can share a name)
  const left=()=>{ const d=[...st.done]; return STUDENTS.filter(n=>{ const i=d.indexOf(n); if(i<0) return true; d.splice(i,1); return false; }); };
  function say(el,text){ el.textContent=text; el.style.setProperty('--n',Math.max(6,text.length)); el.classList.remove('got','hit'); }
  function upd(){
    const n=left().length, all=STUDENTS.length;
    $('[data-count]').textContent=!all?'':!st.noRep?`${all} students`:n?`${n} of ${all} still to be picked`:'Everyone has had a turn';
    $('[data-restart]').disabled=!st.done.length||busy;
    pickBtn.textContent=st.mode==='wheel'?'Spin':'Pick a name'; pickBtn.disabled=busy||!all;
  }
  function showMode(){
    stage.dataset.show=st.mode;
    body.querySelectorAll('[data-mode] button').forEach(b=>b.classList.toggle('on',b.dataset.m===st.mode));
    if(st.mode==='wheel'){ const p=st.noRep?left():STUDENTS; drawWheel(cv,p.length?p:STUDENTS); say(res,''); } else say(nm,'Ready?');
    upd();
  }
  function edit(on){ ed.hidden=!on; stage.classList.toggle('editing',on); if(on){ ta.value=STUDENTS.join(', '); ta.focus({preventScroll:true}); } }
  function landed(el,name){
    if(!body.contains(el)) return;                  // the class changed while it was going
    busy=false; stage.removeAttribute('aria-busy');
    if(st.noRep) st.done.push(name);
    say(el,name); el.classList.add('got'); void el.offsetWidth; el.classList.add('hit');
    tone(st.mode==='wheel'?'chime':'blip'); party(el); upd();
  }
  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{ if(busy) return; st.mode=b.dataset.m; showMode(); });
  $('[data-noRepeat]').onchange=e=>{ st.noRep=e.target.checked; upd(); };
  $('[data-restart]').onclick=()=>{ if(busy) return; st.done=[]; showMode(); };
  win.moreMenu=()=>hiddenRows(body,[['[data-m=classic]','names','Shuffle'],['[data-m=wheel]','spinner','Wheel'],['[data-noRepeat]','groups','No repeats'],['[data-restart]','again','Start over'],['[data-edit]','pencil','Edit list']]);
  $('[data-edit]').onclick=()=>inApps?MyApps.editStudents():edit(ed.hidden);
  $('[data-cancel]').onclick=()=>edit(false);
  $('[data-save]').onclick=()=>{ STUDENTS=parseCSV(ta.value); Store.set('students',STUDENTS); st.done=[]; edit(!STUDENTS.length); showMode(); refreshOpen(['groups','queue','points','behavior','grid','settings','seating']); };
  pickBtn.onclick=()=>{
    if(busy||!STUDENTS.length) return;
    if(st.noRep&&!left().length) st.done=[];
    const from=st.noRep?left():[...STUDENTS]; busy=true; stage.setAttribute('aria-busy','true'); upd();
    if(st.mode==='wheel'){
      // Drawn now, and not again when it stops: taking the winner off then would leave the arrow pointing at someone else.
      drawWheel(cv,from); say(res,''); spinWheel(cv,from,w=>landed(res,w)); return;
    }
    const name=from[Math.floor(Math.random()*from.length)];
    if(still()) return landed(nm,name);
    let n=0; (function step(){
      if(!body.contains(nm)) return;
      if(++n>16) return landed(nm,name);
      say(nm,STUDENTS[Math.floor(Math.random()*STUDENTS.length)]); setTimeout(step,45+n*n*1.1);   // quick, then slowing down
    })();
  };
  showMode(); if(!STUDENTS.length) edit(true);
}

GUIDES.names = {
  what:'Your class list — the thing almost every other tool depends on.',
  how:[
    'Add names one per line (or paste them in comma-separated).',
    'This same list feeds groups, seating, points, jobs, the queue and the name picker.',
    'Edit it any time; every tool updates instantly.',
    'Pick a student with <b>Shuffle</b> (a quick flicker of names) or the <b>Wheel</b>. With <b>No repeats</b> on, nobody comes up twice until everyone has had a turn.'
  ],
  tip:'Just testing? Two or three names is plenty to see how everything works.',
  coach:'This list powers <b>groups, seating, points, jobs and the picker</b> — worth getting in first.'
};
