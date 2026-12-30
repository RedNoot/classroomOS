/* ============================================================
   APP: NAME PICKER
   ============================================================ */
function buildNames(body){
  body.innerHTML=`
    <div class="center-col">
      <div class="row" style="justify-content:center;margin-bottom:2px">
        <div class="seg sm" data-mode><button data-m="classic" class="on">🎲 Classic</button><button data-m="wheel">🎡 Wheel</button></div>
      </div>
      <div data-classic class="center-col" style="height:auto;gap:10px">
        <div class="big-num" data-name style="font-size:42px;min-height:50px">—</div>
      </div>
      <div data-wheelview style="display:none;width:100%;flex-direction:column;align-items:center;gap:6px">
        <div class="wheel-wrap"><div class="wheel-pointer">🔻</div><canvas class="wheel" data-wheel></canvas></div>
        <div data-wheelresult class="center-col" style="height:auto;min-height:0"></div>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-pick>Pick a student</button>
      </div>
      <label class="row" style="justify-content:center"><input type="checkbox" data-noRepeat checked> <span class="muted">Don't repeat until all picked</span></label>
      <div class="muted" data-count></div>
      <button class="btn sm ghost" data-edit>Edit class list</button>
      <div data-editor style="display:none;width:100%">
        <textarea class="field" data-entries placeholder="Paste names, comma-separated"></textarea>
        <div class="row"><button class="btn primary sm" data-save>Save list</button></div>
      </div>
    </div>`;
  const nm=body.querySelector('[data-name]'), cnt=body.querySelector('[data-count]');
  const ed=body.querySelector('[data-editor]'), ta=body.querySelector('[data-entries]');
  const classicView=body.querySelector('[data-classic]'), wheelView=body.querySelector('[data-wheelview]');
  const cv=body.querySelector('[data-wheel]'), wheelRes=body.querySelector('[data-wheelresult]');
  const pickBtn=body.querySelector('[data-pick]');
  let pool=[], mode='classic', spinning=false;
  function reset(){pool=[...STUDENTS];upd();drawPoolWheel();}
  function upd(){cnt.textContent=STUDENTS.length?`${pool.length} of ${STUDENTS.length} remaining`:'No students yet — add some!';}
  // the wheel shows whoever is still eligible — so no-repeat is honoured just by
  // spinning the pool, and "everyone picked" naturally shows an empty wheel until reset
  function drawPoolWheel(){ if(mode==='wheel') drawWheel(cv, pool.length?pool:STUDENTS); }
  ta.value=STUDENTS.join(', '); reset();

  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{
    if(spinning) return;
    mode=b.dataset.m;
    body.querySelectorAll('[data-mode] button').forEach(x=>x.classList.toggle('on',x===b));
    classicView.style.display = mode==='classic'?'flex':'none';
    wheelView.style.display   = mode==='wheel'?'flex':'none';
    pickBtn.textContent = mode==='wheel'?'Spin':'Pick a student';
    drawPoolWheel();
  });

  body.querySelector('[data-edit]').onclick=()=>{ if(MyApps.inClass()&&!demoMode){ MyApps.editStudents(); return; } ed.style.display=ed.style.display==='none'?'block':'none'; };
  body.querySelector('[data-save]').onclick=()=>{STUDENTS=parseCSV(ta.value);Store.set('students',STUDENTS);reset();ed.style.display='none';refreshOpen(['groups','queue','points','behavior','grid','settings','seating']);};

  pickBtn.onclick=()=>{
    if(spinning) return;
    if(!STUDENTS.length){ if(mode==='classic')nm.textContent='Add names first'; else wheelRes.innerHTML='<span class="muted">Add names first</span>'; return; }
    const noRep=body.querySelector('[data-noRepeat]').checked;

    if(mode==='wheel'){
      if(noRep && !pool.length) reset();
      const src = noRep ? pool : STUDENTS;
      drawWheel(cv, src);
      spinning=true; pickBtn.disabled=true; wheelRes.innerHTML='';
      spinWheel(cv, src, w=>{
        spinning=false; pickBtn.disabled=false;
        if(noRep){ const i=src.indexOf(w); if(i>=0) pool.splice(i,1); }
        wheelRes.innerHTML=`<div class="pill" style="font-size:20px">🎯 ${esc(w)}</div>`;
        // Do NOT redraw the wheel here. The winner has just been removed from the
        // pool, so redrawing would re-slice the wheel under a stationary pointer and
        // the arrow would end up aimed at somebody else. The wedges stay exactly as
        // they landed; the next spin redraws from the updated pool (see drawWheel above).
        tone('chime'); upd();
      });
      return;
    }

    // classic shuffle-flash
    let src;
    if(noRep){ if(!pool.length)reset(); src=pool; }else src=STUDENTS;
    const i=Math.floor(Math.random()*src.length); const pick=src[i];
    if(noRep)pool.splice(i,1);
    let n=0;const iv=setInterval(()=>{nm.textContent=STUDENTS[Math.floor(Math.random()*STUDENTS.length)];
      if(++n>10){clearInterval(iv);nm.textContent=pick;tone('blip');upd();}},60);
  };
}
