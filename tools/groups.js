/* ============================================================
   APP: GROUPS / PARTNERS
   ============================================================ */
/* Pure group solver — no DOM, so it's testable. Shuffles students into groups
   while honouring the seating relationships: KEEP-TOGETHER pairs land in the same
   group, KEEP-APART pairs avoid sharing one. Random-restart with the same scoring
   idea as the seating auto-seater: an apart-violation costs 10, a split pair costs
   1, so it will break a "friends" pairing before it forces two keep-apart kids
   together. Returns {groups, apartViol, splitViol}. */
function groupStudents(opts){
  const {students, mode, n, kept, apart, restarts=400} = opts;
  const K = kept.map(p=>[p[0].toLowerCase(), p[1].toLowerCase()]);
  // apart is now PAIRWISE — specific [a,b] tuples that must not share a group
  // (mirrors the seating keep-apart pairs), not a flat "any two flagged" list.
  const A = (apart||[]).map(p=>[p[0].toLowerCase(), p[1].toLowerCase()]);
  const apartSet = new Set(A.map(p=>[...p].sort().join('\u0000')));
  const areApart = (x,y) => apartSet.has([x.toLowerCase(),y.toLowerCase()].sort().join('\u0000'));
  const total = students.length;
  const groupCount = mode==='size'
    ? Math.max(1, Math.ceil(total/Math.max(1,n)))
    : Math.max(1, Math.min(n, total||1));
  const score = groups => {
    const where = {}; groups.forEach((g,gi)=>g.forEach(s=>where[s.toLowerCase()]=gi));
    let apartViol=0, splitViol=0;
    // count specific keep-apart pairs that ended up in the same group
    for(const [a,b] of A){ if(where[a]!=null && where[b]!=null && where[a]===where[b]) apartViol++; }
    for(const [a,b] of K){ if(where[a]!=null && where[b]!=null && where[a]!==where[b]) splitViol++; }
    // a pair dealt last can make a five beside a three. Even sizes matter, but less than who is with whom
    const sizes=groups.map(g=>g.length), uneven=Math.max(0,Math.max(...sizes)-Math.min(...sizes)-1);
    return {apartViol, splitViol, total:apartViol*10+splitViol+uneven/100};
  };
  const partnersOf = s => K.filter(p=>p[0]===s.toLowerCase()||p[1]===s.toLowerCase())
                           .map(p=>p[0]===s.toLowerCase()?p[1]:p[0]);
  let best=null, bestScore={total:Infinity,apartViol:0,splitViol:0};
  for(let attempt=0; attempt<restarts && bestScore.total>0; attempt++){
    const order=students.map((_,i)=>i).sort(()=>Math.random()-.5);
    const groups=Array.from({length:groupCount},()=>[]);
    const cap = mode==='size' ? Math.max(1,n) : Math.ceil(total/groupCount);
    const placed=new Set();   // places in the class list, so two students with the same name both get a group
    const put=(i,gi)=>{ groups[gi].push(students[i]); placed.add(i); };
    const scoreGroupFor=(s,gi)=>{
      const g=groups[gi], gl=g.map(x=>x.toLowerCase());
      let sc=0;
      if(g.some(x=>areApart(s,x))) sc+=100;                                       // a keep-apart partner here
      if(gl.some(x=>K.some(([p,q])=>(p===s.toLowerCase()&&q===x)||(q===s.toLowerCase()&&p===x)))) sc-=50; // a partner here
      sc += g.length>=cap ? g.length*2+2 : g.length*1.01;                         // the smallest group first, so sizes stay even
      return sc + Math.random();
    };
    const placeBest=i=>{
      if(placed.has(i)) return; const s=students[i];
      let bestGi=0, bestSc=Infinity;
      groups.forEach((g,gi)=>{ const sc=scoreGroupFor(s,gi); if(sc<bestSc){ bestSc=sc; bestGi=gi; } });
      put(i,bestGi);
      // pull not-yet-placed partners in — but NOT if it would put a keep-apart
      // partner of theirs in the group (keep-apart outranks keep-together)
      for(const m of partnersOf(s)){
        const j=students.findIndex((x,j)=>x.toLowerCase()===m&&!placed.has(j)), mm=students[j]; if(j<0||groups[bestGi].some(x=>x.toLowerCase()===m)) continue;
        if(groups[bestGi].some(x=>areApart(mm,x))) continue;   // would clash — leave for its own turn
        put(j,bestGi);
      }
    };
    order.forEach(placeBest);
    const sc=score(groups);
    if(sc.total<bestScore.total){ bestScore=sc; best=groups.map(g=>g.slice()); }
  }
  return {groups:best||[], apartViol:bestScore.apartViol, splitViol:bestScore.splitViol};
}

/* Lists of names read from the back of the room (Groups, Queue, Points): the biggest words that still show everyone, in as
   many columns as that takes, and never a name broken in half. Below 22 px it stops shrinking and the list scrolls.
   `el` is the grid; it gets --fit (how much bigger than normal) and its columns. `min` is the narrowest a cell may be. */
function fitNames(el, { min=150, max=1.9, cell='.list-item' }={}){
  const cells=[...el.querySelectorAll(cell)]; if(!el.clientHeight||!cells.length) return;
  const at=el.scrollTop, st=el.style, ns=parseFloat(getComputedStyle(el).getPropertyValue('--ns'))||1, gap=parseFloat(getComputedStyle(el).columnGap)||0;
  el.classList.add('sizing'); st.setProperty('--fit',1); st.gridTemplateColumns='min-content';   // how wide the longest word makes a cell
  const need=Math.max(min*ns,...cells.map(c=>c.offsetWidth))+1;
  const cols=n=>{ st.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`; }, over=()=>el.scrollHeight>el.clientHeight+1;
  for(let f=max;;f=Math.round((f-.1)*10)/10){
    let n=Math.max(1,Math.min(cells.length,Math.floor((el.clientWidth+gap)/(need*f+gap))));
    st.setProperty('--fit',f); cols(n);
    if(f>1&&(over()||need*f>el.clientWidth)) continue;
    if(!over()) while(n>1){ cols(n-1); if(over()){ cols(n); break; } n--; }   // fewer, wider columns if everyone still fits
    break;
  }
  el.classList.remove('sizing'); el.scrollTop=at;
}
/* Runs `fit` whenever the window, the size of names or the font changes. `box` is the tool's outer element. */
function watchFit(box, fit){
  const probe=document.createElement('span'); probe.className='fit-probe'; probe.setAttribute('aria-hidden','true'); probe.textContent='Names'; box.append(probe); let was='';
  const ro=new ResizeObserver(()=>{ if(!box.isConnected) return ro.disconnect(); const now=[box.clientWidth,box.clientHeight,probe.offsetWidth,probe.offsetHeight].join(); if(now!==was){ was=now; fit(); } }); ro.observe(box); ro.observe(probe);
}
/* the same plain "no class yet" for all of them */
function noClassYet(icon, title, line){
  const d=document.createElement('div'); d.className='no-class';
  d.innerHTML=`<div class="empty">${I(icon)}<b>${title}</b><p>${line}</p><button class="btn primary">Add your class</button></div>`;
  d.querySelector('button').onclick=()=>openStudentEditor(()=>refreshOpen(['names','groups','queue','points','behavior','grid','jobs','seating']));
  return d;
}

function buildGroups(body, win){
  // The groups stay with this window: a redraw keeps them, a different class gets its own.
  const cls=(demoMode?'demo:':'')+MyApps.className(), had=win.groups, same=had&&had.cls===cls;
  const st=win.groups={cls, by:had?.by||'size', n:had?.n||4, links:had?.links!==false, list:same?had.list:[], held:null};
  if(!STUDENTS.length){ st.list=[]; win.moreMenu=null; body.replaceChildren(noClassYet('groups','No one to group yet','Add your class once and they’re dealt into groups in one tap.')); return; }
  const linked=seatPairs().length||seatApartPairs().length;
  body.innerHTML=`<div class="groups">
      <div class="groups-list" data-out></div>
      <p class="groups-note" data-note role="status"></p>
      <div class="groups-foot" data-strip>
        <div class="groups-step" data-drop="3"><button data-less aria-label="Fewer">−</button><b data-size aria-live="polite"></b><button data-more aria-label="More">+</button></div>
        <button class="btn primary" data-go>Shuffle</button>
        <div class="seg" data-by data-drop="2"><button data-b="size">Set the size</button><button data-b="num">Set how many</button></div>
        <p class="groups-tip" data-tip role="status"></p>
        ${linked?`<label class="opt-row groups-links" data-drop="1"><input type="checkbox" data-respect ${st.links?'checked':''}><b>Use seating links</b></label>`:''}
      </div></div>`;
  const $=s=>body.querySelector(s), out=$('[data-out]'), root=$('.groups'), total=STUDENTS.length;
  const cols=['names','noise','queue','groups','timer','points'], marks=()=>linked&&st.links&&!SETTINGS.seatKidMode;   // with flags hidden in Seating, they're hidden here too
  const limit=n=>st.by==='size'?Math.max(2,Math.min(n,Math.max(2,total))):Math.max(1,Math.min(n,total));
  // sizes are kept even, so 25 in fours is four 4s and three 3s, and an odd one out in pairs makes a three
  const count=()=>st.by==='num'?limit(st.n):st.n===2?Math.max(1,Math.floor(total/2)):Math.ceil(total/st.n);
  function deal(){
    st.n=limit(st.n); st.held=null; const c=count();
    if(linked&&st.links) st.list=groupStudents({students:STUDENTS, mode:'num', n:c, kept:seatPairs(), apart:seatApartPairs()}).groups;
    else{ const a=[...STUDENTS]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } st.list=Array.from({length:c},(_,g)=>a.filter((_,i)=>i%c===g)); }
    draw(true);
  }
  function draw(dealt){
    let k=0; const show=marks(), held=st.held, name=held&&st.list[held[0]][held[1]];
    out.classList.toggle('dealt',!!dealt&&!still());
    out.innerHTML=st.list.map((g,gi)=>`<section class="grp" style="--g:var(--${cols[gi%6]})"><button class="grp-h" data-g="${gi}" ${held&&held[0]!==gi?`aria-label="Move ${esc(name)} to group ${gi+1}"`:'tabindex="-1"'}><span>Group</span> ${gi+1}</button>${g.map((n,i)=>{
      const clash=show&&g.some((o,j)=>j!==i&&isApart(n,o)), kept=show&&!clash&&g.some((o,j)=>j!==i&&isKept(n,o));
      return `<button class="grp-n${clash?' clash':kept?' kept':''}" data-g="${gi}" data-i="${i}" style="--k:${k++}" aria-pressed="${!!held&&held[0]===gi&&held[1]===i}"><span class="nm">${esc(n)}</span>${clash?'<em title="Kept apart from someone here, in Seating"></em>':kept?'<em title="Linked with someone here, in Seating"></em>':''}</button>`; }).join('')}</section>`).join('');
    $('[data-size]').textContent=st.by==='num'?`${st.n} group${st.n===1?'':'s'}`:st.n===2?'In pairs':`Groups of ${st.n}`;
    $('[data-less]').disabled=limit(st.n-1)===st.n; $('[data-more]').disabled=limit(st.n+1)===st.n;
    body.querySelectorAll('[data-by] button').forEach(b=>b.classList.toggle('on',b.dataset.b===st.by));
    let msg=''; const where={}; st.list.forEach((g,gi)=>g.forEach(n=>{ where[n.toLowerCase()]=gi; }));
    const at=p=>[where[p[0].toLowerCase()],where[p[1].toLowerCase()]], bad=show?seatApartPairs().map(at).filter(([a,b])=>a!=null&&a===b).length:0, split=show?seatPairs().map(at).filter(([a,b])=>a!=null&&b!=null&&a!==b).length:0;
    if(bad||split) msg=[bad&&`${bad} pair${bad>1?'s':''} who should be apart ${bad>1?'share':'shares'} a group`,split&&`${split} linked pair${split>1?'s are':' is'} split up`].filter(Boolean).join('. ');
    $('[data-note]').textContent=held?'':msg; $('[data-tip]').textContent=held?'Now tap a name, or a heading':msg?'':'Tap two names to swap them'; root.classList.toggle('holding',!!held);
    fitNames(out,{cell:'.grp',min:150});
  }
  out.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; const g=+b.dataset.g, h=st.held, L=st.list;
    if(b.dataset.i===undefined){ if(!h||h[0]===g) return; L[g].push(L[h[0]].splice(h[1],1)[0]); st.held=null; }
    else{ const i=+b.dataset.i;
      if(!h) st.held=[g,i];
      else{ if(h[0]!==g||h[1]!==i){ [L[g][i],L[h[0]][h[1]]]=[L[h[0]][h[1]],L[g][i]]; tone('blip'); } st.held=null; } }
    draw(); if(st.held) out.querySelector('[aria-pressed=true]').focus({preventScroll:true}); };
  $('[data-go]').onclick=()=>{ deal(); tone('blip'); };
  $('[data-less]').onclick=()=>{ st.n--; deal(); }; $('[data-more]').onclick=()=>{ st.n++; deal(); };
  body.querySelectorAll('[data-by] button').forEach(b=>b.onclick=()=>{ if(st.by===b.dataset.b) return;   // the same groups, said the other way
    st.by=b.dataset.b; st.n=limit(st.by==='num'?st.list.length:Math.max(...st.list.map(g=>g.length))); st.held=null; draw(); });
  if(linked) $('[data-respect]').onchange=e=>{ st.links=e.target.checked; draw(); };
  win.moreMenu=()=>hiddenRows(body,[['[data-b=size]','groups','Set the size of a group'],['[data-b=num]','cards','Set how many groups'],['[data-less]','down','Fewer'],['[data-more]','up','More'],...(linked?[['[data-respect]','link','Use seating links']]:[])]);
  // the class list may have changed since: take out who has left, and put anyone new in the smallest group
  const waiting=[...STUDENTS]; st.list=st.list.map(g=>g.filter(n=>{ const i=waiting.indexOf(n); if(i<0) return false; waiting.splice(i,1); return true; })).filter(g=>g.length);
  watchFit(root,()=>fitNames(out,{cell:'.grp',min:150}));
  if(!st.list.length) deal(); else{ waiting.forEach(n=>st.list.reduce((a,b)=>b.length<a.length?b:a).push(n)); draw(); }
}

GUIDES.groups = {
  what:'Split the class into groups in one tap.',
  how:[
    'Press <b>−</b> or <b>+</b> for the size you want. <b>Set how many</b> lets you choose the number of groups instead.',
    '<b>Shuffle</b> deals everyone out again. Sizes are kept as even as they can be.',
    'Tap two names to <b>swap</b> them. Or tap a name, then a group’s heading, to <b>move</b> them there.',
    'If you’ve linked students or kept them apart in <b>Seating</b>, groups follow that. Untick <b>Use seating links</b> for a fully random shuffle.'
  ],
  tip:'If flags are hidden in Seating, the small coloured dots beside linked and kept-apart names are hidden here too.',
  coach:'Press <b>Shuffle</b> to deal again. Tap <b>two names</b> to swap them.'
};
