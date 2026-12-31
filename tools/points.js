/* ============================================================
   APP: POINTS (class + individual)
   ============================================================ */
const JAR=20;   // stars drawn in a full jar, and the points that fill it until the teacher sets a target (POINTS.goal, 1 to 1000, kept with the class)
const jarGoal=()=>{ const n=POINTS.goal; return Number.isInteger(n)&&n>=1&&n<=1000?n:JAR; };
function buildPoints(body, win){
  body.innerHTML=`<div class="points">
      <div class="points-class" data-class><div class="points-pair"><svg class="points-jar" data-jar viewBox="0 0 200 236" role="img"></svg>
        <div class="points-say"><div class="points-num" data-cnum role="status">0</div><p data-jarsay></p>
          <button class="btn ghost" data-goal title="How many points fill the jar"></button><input class="field points-goal" data-goalin inputmode="numeric" maxlength="5" aria-label="Points to fill the jar" hidden></div></div></div>
      <div class="points-list" data-students></div>
      <div class="points-foot">
        <div class="row points-by" data-by><button class="btn" data-d="-1" aria-label="Take one off">−1</button><button class="btn primary" data-d="1" aria-label="Give the class a point">+1</button><button class="btn" data-d="5" aria-label="Give the class five points">+5</button><button class="btn ghost" data-reset></button></div>
        <p data-sum></p>
        <div class="seg points-mode" data-mode><button data-m="class">Whole class</button><button data-m="students">Each student</button></div>
      </div></div>`;
  const $=s=>body.querySelector(s), root=$('.points'), cnum=$('[data-cnum]'), sList=$('[data-students]');
  const save=()=>Store.set('points',POINTS), each=()=>POINTS.mode==='students'||POINTS.mode==='student';
  const again=(el,cls)=>{ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const num=n=>String(n).replace('-','−');

  /* ---- the whole class ---- */
  const cols=['timer','names','groups','queue','noise'];
  let inJar=0, jarNo=0;
  function paintClass(moved){
    const v=POINTS.class||0, goal=jarGoal(), pts=v>0?(v-1)%goal+1:0, done=pts===goal, no=v>0?(v-pts)/goal:0, full=no+(done?1:0);
    const n=done?JAR:pts?Math.min(JAR-1,Math.max(1,Math.round(pts*JAR/goal))):0, from=!(moved>0)?n:no===jarNo?inJar:0;   // the stars keep step with the target
    cnum.textContent=num(v); cnum.style.setProperty('--n',Math.max(2,String(v).length));
    let stars=''; for(let i=0;i<n;i++) stars+=`<g transform="translate(${38+(i%5)*31+(Math.floor(i/5)%2?-5:5)} ${202-Math.floor(i/5)*40})"><g class="star${i>=from?' in':''}" style="--d:${(i-from)*.07}s"><path style="fill:var(--${cols[(i*3+Math.floor(i/5))%5]})" stroke="var(--onc)" stroke-width="1.6" stroke-linejoin="round" transform="rotate(${(i*47)%60-30}) scale(1.5) translate(-12 -12)" d="m12 1.5 3.3 6.8 7.4 1-5.4 5.2 1.3 7.4L12 18.4l-6.6 3.5 1.3-7.4L1.3 9.3l7.4-1Z"/></g></g>`;
    $('[data-jar]').innerHTML=`<path class="glass" d="M40 32h120c0 14 26 16 26 40v134c0 16-10 26-26 26H40c-16 0-26-10-26-26V72c0-24 26-26 26-40Z"/>${stars}<rect class="lid" x="32" y="6" width="136" height="24" rx="5"/>`;
    $('[data-jar]').setAttribute('aria-label',`A jar with ${pts} of ${goal} points in it`);
    $('[data-jarsay]').textContent=done?(full>1?`${full} full jars!`:'The jar is full!'):`${goal-pts} more to fill ${full?'the next jar':'the jar'}`;
    if(moved) again(cnum,'bump');
    if(moved>0&&full>Math.floor(Math.max(0,v-moved)/goal)) party($('[data-jar]'));
    inJar=n; jarNo=no; $('[data-goal]').innerHTML=`${I('pencil')}Target ${goal}`;
    const r=$('[data-reset]'), back=win.pointsWas; r.innerHTML=back?`${I('undo')}Put ${num(back)} back`:'Start again'; r.disabled=!back&&!v;
  }
  $('[data-by]').onclick=e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.d){ const d=+b.dataset.d; win.pointsWas=0; POINTS.class=(POINTS.class||0)+d; if(d>0) tone('blip'); save(); paintClass(d); }
    else{ const was=win.pointsWas; win.pointsWas=was?0:POINTS.class; POINTS.class=was||0; save(); paintClass(); } };   // a slip is put right by the same button

  const goalIn=$('[data-goalin]'), say=$('.points-say');
  function typeGoal(on,keep){
    if(!on&&goalIn.hidden) return;
    const n=/^\s*\d+\s*$/.test(goalIn.value)?Math.min(1000,+goalIn.value):0; goalIn.hidden=!on; say.classList.toggle('typing',on);
    if(on){ goalIn.value=jarGoal(); goalIn.focus(); goalIn.select(); return; }
    if(keep&&n&&n!==jarGoal()){ POINTS.goal=n; save(); }
    paintClass();
  }
  $('[data-goal]').onclick=()=>typeGoal(true);
  goalIn.onblur=()=>typeGoal(false,true);
  goalIn.onkeydown=e=>{ if(e.key==='Enter') typeGoal(false,true); else if(e.key==='Escape'){ e.stopPropagation(); typeGoal(false); } };

  /* ---- each student ---- */
  let rows=[];
  function paintStudents(){   // only numbers and colours change, so the list stays where it was scrolled to
    const at=n=>POINTS.students[n]||0, top=Math.max(6,...rows.map(r=>at(r.n)));
    rows.forEach(({n,el,pill,give})=>{ const v=at(n), h=v>0?Math.round(20+66*v/top):0;
      pill.textContent=v; el.style.setProperty('--h',(h||16)+'%'); el.classList.toggle('hot',h>=50); el.classList.toggle('under',v<0);
      give.setAttribute('aria-label',`Give ${n} a point. ${v} so far`); });
    const sum=rows.length?[...new Set(rows.map(r=>r.n))].reduce((a,n)=>a+at(n),0):0;
    $('[data-sum]').innerHTML=rows.length?`<b>${num(sum)}</b> point${sum===1?'':'s'} so far`:'';
  }
  function buildStudents(){
    rows=[]; sList.innerHTML='';
    if(!STUDENTS.length){ sList.append(noClassYet('points','Nobody to give points to yet','Add your class once and everyone gets a tile here.')); paintStudents(); return; }
    studentList().forEach(n=>{ const el=document.createElement('div'); el.className='list-item';
      el.innerHTML=`<button class="points-give" data-p><span class="nm">${esc(n)}</span><span class="pill"></span></button><button class="points-take" data-m aria-label="Take a point from ${esc(n)}"></button>`;
      const pill=el.querySelector('.pill'), give=el.querySelector('[data-p]');
      const add=x=>{ POINTS.students[n]=(POINTS.students[n]||0)+x; save(); paintStudents(); again(pill,'bump');
        if(!still()){ const f=document.createElement('i'); f.className='points-fly'; f.textContent=x>0?'+1':'−1'; el.append(f); setTimeout(()=>f.remove(),700); } };
      give.onclick=()=>{ add(1); tone('blip'); }; el.querySelector('[data-m]').onclick=()=>add(-1);
      rows.push({n,el,pill,give}); sList.append(el); });
    paintStudents();
  }
  const fit=()=>fitNames(sList,{min:190});
  function show(){
    const s=each(); root.classList.toggle('is-class',!s);
    $('[data-class]').hidden=$('[data-by]').hidden=s; sList.hidden=$('[data-sum]').hidden=!s;
    body.querySelectorAll('[data-mode] button').forEach(b=>b.classList.toggle('on',(b.dataset.m==='students')===s));
    if(s){ buildStudents(); fit(); } else paintClass();
  }
  body.querySelectorAll('[data-mode] button').forEach(b=>b.onclick=()=>{ POINTS.mode=b.dataset.m; save(); show(); });
  win.moreMenu=()=>hiddenRows(body,[['[data-m=class]','groups','Whole class'],['[data-m=students]','points','Each student'],...(each()?[]:[['[data-goal]','pencil','Set the target'],['[data-reset]',win.pointsWas?'undo':'again',win.pointsWas?'Put the score back':'Start again']])]);
  watchFit(root,fit); show();
}

GUIDES.points = {
  what:'Points for the whole class, or for each student.',
  how:[
    '<b>Each student:</b> tap a name to give a point. The small <b>−</b> beside the number takes one off. A tile gets brighter as its points go up.',
    '<b>Whole class:</b> <b>+1</b> and <b>+5</b> drop stars in the jar. Twenty fills it, then a new jar starts and the score keeps going.',
    '<b>Target:</b> tap it to choose how many points fill the jar, up to 1000. Each class keeps its own.',
    '<b>Start again</b> sets the class score to 0. The same button puts it back if that was a slip.'
  ],
  tip:'Points are kept for each class, so they’re still there tomorrow.'
};
