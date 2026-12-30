/* ============================================================
   APP: POINTS (class + individual)
   ============================================================ */
function buildPoints(body){
  body.innerHTML=`
    <div class="big-tool">
      <div class="seg" data-mode style="align-self:flex-start"><button data-m="class" class="on">Whole class</button><button data-m="students">Individual</button></div>
      <div data-class class="center-col" style="flex:1 0 auto;height:auto;gap:16px">
        <div class="big-num" data-cnum>0</div>
        <div class="row" style="justify-content:center">
          <button class="btn" data-d="-1">−1</button><button class="btn primary" data-d="1">+1</button><button class="btn" data-d="5">+5</button>
          <button class="btn sm danger" data-reset>Reset</button>
        </div>
      </div>
      <div data-students style="display:none" class="big-list"></div>
    </div>`;
  const cnum=body.querySelector('[data-cnum]'), sList=body.querySelector('[data-students]');
  const save=()=>Store.set('points',POINTS);
  function renderClass(){cnum.textContent=POINTS.class;}
  function renderStudents(){
    sList.innerHTML = STUDENTS.length?'':'<div class="empty">Add a class list first (Name Picker).</div>';
    studentList().forEach(n=>{const v=POINTS.students[n]||0;const d=document.createElement('div');d.className='list-item';
      d.innerHTML=`<span class="nm">${esc(n)}</span><button class="btn sm" data-m aria-label="Take a point from ${esc(n)}">−</button>
        <span class="pill">${v}</span><button class="btn sm primary" data-p aria-label="Give ${esc(n)} a point">+</button>`;
      const add=x=>{POINTS.students[n]=(POINTS.students[n]||0)+x;save();d.querySelector('.pill').textContent=POINTS.students[n];};   // only the number changes, so the list stays where it was scrolled to
      d.querySelector('[data-p]').onclick=()=>{add(1);tone('blip');};
      d.querySelector('[data-m]').onclick=()=>add(-1);
      sList.appendChild(d);});
  }
  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{
    body.querySelectorAll('[data-mode] button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    POINTS.mode=b.dataset.m;save();
    body.querySelector('[data-class]').style.display=POINTS.mode==='class'?'flex':'none';
    sList.style.display=POINTS.mode==='students'?'grid':'none';
    if(POINTS.mode==='students')renderStudents();
  });
  body.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{POINTS.class+=+b.dataset.d;if(+b.dataset.d>0)tone('blip');save();renderClass();});
  body.querySelector('[data-reset]').onclick=()=>{POINTS.class=0;save();renderClass();};
  // restore mode
  if(POINTS.mode==='students'){body.querySelector('[data-m="students"]').click();}
  renderClass();
}
