/* ============================================================
   APP: SEATING CHART  (drag desks to arrange, drag names onto them)
   ============================================================ */
/* Pure seating solver — no DOM, so it's testable in isolation. Given desks with
   adjacency, the class list, the keep-apart (flagged) and keep-together (pairs)
   constraints, returns {assign, clash, split}. Random-restart: clashes cost 10,
   splits cost 1, so it will always break a preferred pair before it seats two
   flagged students together. */
/* Pure adjacency rule — SIDE BY SIDE counts, in front/behind does not. Exposed so
   the "behind shouldn't link" behaviour can be tested without the DOM. */
function seatsAdjacent(ax,ay,bx,by, sw, sh){
  const dx=Math.abs((ax+sw/2)-(bx+sw/2)), dy=Math.abs((ay+sh/2)-(by+sh/2));
  return dy <= sh*0.6 && dx <= sw*1.35;
}
/* Ranked-preference seating: each student nominates up to three others, ranked.
   Unlike mutual pairs, preferences are DIRECTIONAL and WEIGHTED — being next to
   your #1 is worth more than your #3. The solver maximises total satisfied
   weight while still keeping flagged (🚩) students apart (that's a hard penalty
   that outranks any preference). prefs = { "amy": ["ben","cy","di"], … }.
   Pure + exported so the weighting is testable. */
const PREF_WEIGHT = [0, 3, 2, 1];   // index = rank (1st→3, 2nd→2, 3rd→1)
// pairwise keep-apart lookup builder (shared by both seating solvers)
function apartChecker(apart){
  const S=new Set((apart||[]).map(p=>[p[0].toLowerCase(),p[1].toLowerCase()].sort().join('\u0000')));
  return (a,b)=>{ if(!a||!b) return false; return S.has([a.toLowerCase(),b.toLowerCase()].sort().join('\u0000')); };
}
function prefScore(assign, adj, prefs, apart){
  const areApart=apartChecker(apart);
  const at={}; assign.forEach((nm,i)=>{ if(nm) at[nm.toLowerCase()]=i; });
  let clash=0, satisfied=0, weight=0;
  // count only SPECIFIC keep-apart pairs that ended up adjacent
  for(let i=0;i<assign.length;i++){ for(const j of adj[i]) if(j>i && areApart(assign[i],assign[j])) clash++; }
  for(const [who, list] of Object.entries(prefs||{})){
    const i=at[who.toLowerCase()]; if(i==null || !Array.isArray(list)) continue;
    list.forEach((pick,idx)=>{ if(!pick) return; const j=at[pick.toLowerCase()];
      if(j!=null && adj[i].includes(j)){ satisfied++; weight += PREF_WEIGHT[idx+1]||1; } });
  }
  return { total: clash*100 - weight, clash, satisfied, weight };
}
function seatingByPreference(opts){
  const {n, adj, students, apart, prefs, restarts=800} = opts;
  const areApart=apartChecker(apart);
  // would placing `stu` on desk `di` sit them beside a specific keep-apart partner?
  const wouldClash=(stu,di,assign)=>adj[di].some(nj=>areApart(stu,assign[nj]));
  // does a student have ANY keep-apart partner? (seat these first, they're constrained)
  const constrained=new Set();
  (apart||[]).forEach(p=>{ constrained.add(p[0].toLowerCase()); constrained.add(p[1].toLowerCase()); });
  const isC=s=>constrained.has(s.toLowerCase());
  let best=null, bestScore={total:Infinity,clash:0,satisfied:0,weight:0};
  for(let attempt=0; attempt<restarts; attempt++){
    const order=students.slice().sort(()=>Math.random()-.5);
    const dord=[...Array(n).keys()].sort(()=>Math.random()-.5);
    const assign=new Array(n).fill('');
    // seat keep-apart students first, avoiding their partners, then everyone else
    const constrainedStu=order.filter(isC), rest=order.filter(s=>!isC(s));
    for(const stu of constrainedStu){
      let t=dord.find(di=>!assign[di] && !wouldClash(stu,di,assign));
      if(t==null) t=dord.find(di=>!assign[di]);
      if(t!=null) assign[t]=stu;
    }
    for(const stu of rest){
      const myPicks=(prefs[stu.toLowerCase()]||[]).map(p=>p&&p.toLowerCase());
      let placed=false;
      for(let rank=0; rank<myPicks.length && !placed; rank++){
        const pick=myPicks[rank]; if(!pick) continue;
        for(const di of dord){ if(assign[di]) continue;
          if(adj[di].some(nj=>assign[nj] && assign[nj].toLowerCase()===pick) && !wouldClash(stu,di,assign)){ assign[di]=stu; placed=true; break; } }
      }
      if(!placed) for(const di of dord){ if(assign[di]) continue;
        if(wouldClash(stu,di,assign)) continue; assign[di]=stu; placed=true; break; }
      if(!placed){ const di=dord.find(d=>!assign[d]); if(di!=null) assign[di]=stu; }
    }
    const sc=prefScore(assign, adj, prefs, apart);
    if(sc.total<bestScore.total){ bestScore=sc; best=assign.slice(); }
  }
  return { assign:best||new Array(n).fill(''), clash:bestScore.clash, satisfied:bestScore.satisfied, weight:bestScore.weight };
}

function seatingAutoAssign(opts){
  const {n, adj, students, apart, pairs, restarts=600} = opts;
  const areApart=apartChecker(apart);
  // students who appear in ANY keep-apart pair — seat these first (constrained)
  const constrained=new Set(); (apart||[]).forEach(p=>{ constrained.add(p[0].toLowerCase()); constrained.add(p[1].toLowerCase()); });
  const isC=nm=>!!nm && constrained.has(nm.toLowerCase());
  const wouldClash=(stu,di,assign)=>adj[di].some(nj=>areApart(stu,assign[nj]));
  const partners = nm => { if(!nm) return []; const l=nm.toLowerCase();
    return pairs.filter(p=>p[0].toLowerCase()===l||p[1].toLowerCase()===l).map(p=>p[0].toLowerCase()===l?p[1]:p[0]); };
  const score = assign => {
    let clash=0, split=0;
    // count only SPECIFIC keep-apart pairs sitting side by side
    for(let i=0;i<n;i++){ for(const j of adj[i]) if(j>i && areApart(assign[i],assign[j])) clash++; }
    const at={}; assign.forEach((nm,i)=>{ if(nm) at[nm.toLowerCase()]=i; });
    for(const [a,b] of pairs){ const ia=at[a.toLowerCase()], ib=at[b.toLowerCase()];
      if(ia==null||ib==null) continue; if(!adj[ia].includes(ib)) split++; }
    return {total:clash*10+split, clash, split};
  };
  let best=null, bestScore={total:Infinity,clash:0,split:0};
  for(let attempt=0; attempt<restarts && bestScore.total>0; attempt++){
    const order=students.slice().sort(()=>Math.random()-.5);
    const constrainedStu=order.filter(isC), normalStu=order.filter(s=>!isC(s));
    const assign=new Array(n).fill(''); const dord=[...Array(n).keys()].sort(()=>Math.random()-.5);
    const placed=new Set();
    for(const stu of constrainedStu){
      let t=-1;
      for(const di of dord){ if(assign[di])continue; if(!wouldClash(stu,di,assign)){ t=di; break; } }
      if(t<0) for(const di of dord){ if(!assign[di]){ t=di; break; } }
      if(t>=0){ assign[t]=stu; placed.add(stu.toLowerCase()); }
    }
    const place=stu=>{
      if(placed.has(stu.toLowerCase())) return;
      const mates=partners(stu).map(m=>m.toLowerCase());
      for(let di=0; di<n; di++){ if(assign[di]) continue;
        if(adj[di].some(nj=>assign[nj] && mates.includes(assign[nj].toLowerCase()))
            && !wouldClash(stu,di,assign)){ assign[di]=stu; placed.add(stu.toLowerCase()); return; } }
      for(const di of dord){ if(assign[di]) continue;
        if(wouldClash(stu,di,assign)) continue;
        assign[di]=stu; placed.add(stu.toLowerCase()); return; }
      for(const di of dord){ if(!assign[di]){ assign[di]=stu; placed.add(stu.toLowerCase()); return; } }
    };
    normalStu.filter(s=>partners(s).length).forEach(place);
    normalStu.filter(s=>!partners(s).length).forEach(place);
    const sc=score(assign);
    if(sc.total<bestScore.total){ bestScore=sc; best=assign.slice(); }
  }
  return {assign:best||new Array(n).fill(''), clash:bestScore.clash, split:bestScore.split};
}

function buildSeating(body, win){
  body.style.padding='0';
  body.innerHTML=`
    <div class="seat-wrap">
      <div class="seat-toolbar">
        <button class="btn sm primary" data-add>＋ Desk</button>
        <button class="btn sm" data-row>＋ Row</button>
        <button class="btn sm" data-fill>🎲 Auto-seat</button>
        <div class="seg sm" data-seatmode style="display:inline-flex">
          <button data-sm="links" class="on">🔗 Links</button><button data-sm="prefs">⭐ Preferences</button>
        </div>
        <button class="btn sm" data-pairs>🔗 Link / 🚩 separate</button>
        <button class="btn sm" data-prefs style="display:none">⭐ Set preferences</button>
        <button class="btn sm" data-empty>⟲ Empty all</button>
        <button class="btn sm" data-kid>🙈 Kid-friendly</button>
        <button class="btn sm danger ghost" data-clear>Clear desks</button>
      </div>
      <div class="seat-area" data-area><div class="seat-scroll" data-scroll><div class="seat-floor" data-floor>
        <div class="seat-front">⬛ FRONT / WHITEBOARD</div>
        <svg class="seat-links"></svg>
        <div class="seat-warn" data-warn style="display:none"></div>
        <div class="seat-hint" data-fhint>Add desks, then drag student names up onto them.</div>
      </div></div></div>
      <div class="seat-pool" data-pool></div>
    </div>`;
  const floor=body.querySelector('[data-floor]'), area=body.querySelector('[data-area]'), scroller=body.querySelector('[data-scroll]'), poolEl=body.querySelector('[data-pool]');
  const save=()=>Store.set('seating',SEATING);
  const SW=108, SH=60, ADJ_DIST=132;
  if(!SEATING.seats) SEATING.seats=[];
  if('flagged' in SEATING) delete SEATING.flagged;   // old flat list retired
  /* apartPairs = "keep apart", now the pairwise mirror of pairs = "keep together".
     Both are name tuples [[a,b],…], deduped and order-insensitive. */
  if(!Array.isArray(SEATING.apartPairs)) SEATING.apartPairs=[];
  if(!Array.isArray(SEATING.pairs)) SEATING.pairs=[];
  /* prefs = ranked nominations { student: [1st,2nd,3rd] }. Separate system from
     pairs; used only in Preferences mode. Flagging applies in both modes. */
  if(!SEATING.prefs || typeof SEATING.prefs!=='object' || Array.isArray(SEATING.prefs)) SEATING.prefs={};
  let seatMode = SETTINGS.seatMode==='prefs' ? 'prefs' : 'links';
  const isFlagged=n=>isFlaggedAny(n);   // in ANY keep-apart pair (for the badge)
  const apartKey=(a,b)=>[a,b].map(x=>x.toLowerCase()).sort().join('\u0000');
  function areApartSeat(a,b){ if(!a||!b) return false; const k=apartKey(a,b);
    return SEATING.apartPairs.some(p=>apartKey(p[0],p[1])===k); }
  function apartMatesOf(n){ if(!n) return []; const l=n.toLowerCase();
    return SEATING.apartPairs.filter(p=>p[0].toLowerCase()===l||p[1].toLowerCase()===l)
      .map(p=>p[0].toLowerCase()===l?p[1]:p[0]); }
  function apartPair(a,b){ if(!a||!b||a===b||areApartSeat(a,b)) return; SEATING.apartPairs.push([a,b]); save(); render(); }
  function unApartPair(a,b){ const k=apartKey(a,b); SEATING.apartPairs=SEATING.apartPairs.filter(p=>apartKey(p[0],p[1])!==k); save(); render(); }
  function pruneApart(){
    const has=new Set(STUDENTS.map(s=>s.toLowerCase())); const before=SEATING.apartPairs.length;
    SEATING.apartPairs=SEATING.apartPairs.filter(p=>has.has(p[0].toLowerCase())&&has.has(p[1].toLowerCase()));
    if(SEATING.apartPairs.length!==before) save();
  }
  // --- pairing helpers ---
  const pairKey=(a,b)=>[a,b].map(x=>x.toLowerCase()).sort().join('\u0000');
  function arePaired(a,b){ if(!a||!b) return false; const k=pairKey(a,b); return SEATING.pairs.some(p=>pairKey(p[0],p[1])===k); }
  function partnersOf(n){ if(!n) return []; const l=n.toLowerCase();
    return SEATING.pairs.filter(p=>p[0].toLowerCase()===l||p[1].toLowerCase()===l)
      .map(p=>p[0].toLowerCase()===l?p[1]:p[0]); }
  function linkPair(a,b){ if(!a||!b||a===b||arePaired(a,b)) return; SEATING.pairs.push([a,b]); save(); render(); }
  function unlinkPair(a,b){ const k=pairKey(a,b); SEATING.pairs=SEATING.pairs.filter(p=>pairKey(p[0],p[1])!==k); save(); render(); }
  // drop pairs referring to names no longer in the class list, so a deleted
  // student can't leave a dangling link that the optimiser chases forever
  function prunePairs(){
    const has=new Set(STUDENTS.map(s=>s.toLowerCase()));
    const before=SEATING.pairs.length;
    SEATING.pairs=SEATING.pairs.filter(p=>has.has(p[0].toLowerCase())&&has.has(p[1].toLowerCase()));
    if(SEATING.pairs.length!==before) save();
  }
  prunePairs();
  pruneApart();
  // also drop preferences pointing at names no longer in the class
  function prunePrefs(){
    const has=new Set(STUDENTS.map(s=>s.toLowerCase())); let changed=false;
    for(const who of Object.keys(SEATING.prefs)){
      if(!has.has(who)){ delete SEATING.prefs[who]; changed=true; continue; }
      const cleaned=(SEATING.prefs[who]||[]).map(p=>p&&has.has(p.toLowerCase())?p:'');
      if(cleaned.some(Boolean)) SEATING.prefs[who]=cleaned; else { delete SEATING.prefs[who]; }
      changed=true;
    }
    if(changed) save();
  }
  prunePrefs();

  const kidMode=()=>!!SETTINGS.seatKidMode;   // hides flags from the room; logic still applies

  /* ---- lasso multi-select + group move ----
     Drag on empty floor to rubber-band a selection; drag any selected desk to
     move the whole group together. Selection is transient (not persisted). */
  let selected=new Set();   // seat ids
  function isSel(id){ return selected.has(id); }
  function clearSel(){ if(!selected.size) return; selected.clear(); paintSel(); }
  function paintSel(){ floor.querySelectorAll('.seat').forEach(el=>el.classList.toggle('sel', selected.has(+el.dataset.id))); }
  function lassoStart(e){
    if(e.pointerType==='touch' && floor.classList.contains('big')) return;   // a finger scrolls the floor instead
    // only when starting on bare floor (not a seat/handle) with the primary button
    if(e.button!==0) return;
    if(e.target.closest('.seat')) return;
    const b=floor.getBoundingClientRect();
    const x0=e.clientX-b.left, y0=e.clientY-b.top;
    if(!e.shiftKey) clearSel();          // shift-drag adds to the selection
    const box=document.createElement('div'); box.className='seat-lasso'; floor.appendChild(box);
    const base=new Set(selected);
    const draw=ev=>{
      const x1=ev.clientX-b.left, y1=ev.clientY-b.top;
      const l=Math.min(x0,x1), t=Math.min(y0,y1), w=Math.abs(x1-x0), h=Math.abs(y1-y0);
      box.style.left=l+'px'; box.style.top=t+'px'; box.style.width=w+'px'; box.style.height=h+'px';
      selected=new Set(base);
      SEATING.seats.forEach(s=>{ // seat overlaps the lasso rect?
        if(s.x< l+w && s.x+SW> l && s.y< t+h && s.y+SH> t) selected.add(s.id);
      });
      paintSel();
    };
    const stop=()=>{ document.removeEventListener('pointermove',draw); document.removeEventListener('pointerup',stop); box.remove();
      updateSelBar(); };
    document.addEventListener('pointermove',draw); document.addEventListener('pointerup',stop);
  }
  floor.addEventListener('pointerdown', lassoStart);

  // small floating bar shown while seats are selected
  function updateSelBar(){
    let bar=area.querySelector('.seat-selbar');
    if(!selected.size){ if(bar) bar.remove(); return; }
    if(!bar){ bar=document.createElement('div'); bar.className='seat-selbar'; area.appendChild(bar); }
    bar.innerHTML=`<b>${selected.size}</b> selected · drag any selected desk to move them together · <button data-seldel>delete</button> · <button data-selclear>clear</button>`;
    bar.querySelector('[data-selclear]').onclick=()=>{ clearSel(); updateSelBar(); };
    bar.querySelector('[data-seldel]').onclick=()=>{ SEATING.seats=SEATING.seats.filter(s=>!selected.has(s.id)); selected.clear(); save(); render(); };
  }


  function makeSeat(seat){
    const flagged=isFlagged(seat.student);
    const kids=kidMode();
    const el=document.createElement('div');
    el.className='seat'+(seat.student?' filled':'')+((flagged&&!kids)?' flagged':'');
    el.dataset.id=seat.id;
    el.style.left=seat.x+'px'; el.style.top=seat.y+'px';
    el.innerHTML=`${(seat.student&&!kids)?`<button class="seat-flag${flagged?' on':''}" title="${flagFrom===seat.student?'Click another name to keep apart — or click again to cancel':'Keep apart from another student'}">🚩</button>`:''}
      ${seat.student?'<span class="seat-grip" title="Drag the desk">⠿</span>':''}
      <span class="seat-name">${seat.student?esc(seat.student):'<span class="seat-empty">empty</span>'}</span>
      <button class="seat-x" title="${seat.student?'Remove '+esc(seat.student)+' from this desk':'Delete this desk'}">✕</button>`;
    el.querySelector('.seat-x').onclick=ev=>{ ev.stopPropagation();
      if(seat.student){ seat.student=''; } else { SEATING.seats=SEATING.seats.filter(s=>s.id!==seat.id); }
      save(); render(); };
    const fb=el.querySelector('.seat-flag');
    if(fb){ fb.addEventListener('pointerdown',ev=>ev.stopPropagation()); fb.onclick=ev=>{ ev.stopPropagation();
      const name=seat.student; linkFrom=null;
      if(flagFrom===name){ flagFrom=null; render(); }
      else if(flagFrom){ const a=flagFrom; flagFrom=null; apartPair(a,name); }
      else { flagFrom=name; render(); }
    }; }

    el.addEventListener('pointerdown',e=>{
      if(e.target.closest('.seat-x')||e.target.closest('.seat-flag')) return;
      e.preventDefault();
      // An occupied desk has two gestures:
      //   grip (⠿) or empty desk -> move the DESK
      //   the name itself         -> pick the STUDENT up and move/remove them
      const moveDesk = !seat.student || !!e.target.closest('.seat-grip');
      if(moveDesk) return dragDesk(e, seat, el);
      dragStudent(e, seat, el);
    });
    return el;
  }

  /* move the desk around the floor — or the whole selection, if this desk is part of it */
  function dragDesk(e, seat, el){
    el.setPointerCapture(e.pointerId);
    const sx=e.clientX, sy=e.clientY;
    // if this desk is in the current selection, move the whole group; else just it
    const groupIds = (selected.size && selected.has(seat.id)) ? [...selected] : [seat.id];
    const group = groupIds.map(id=>{ const s=SEATING.seats.find(z=>z.id===id); const gel=floor.querySelector('.seat[data-id="'+id+'"]');
      return s&&gel?{s,el:gel,ox:s.x,oy:s.y}:null; }).filter(Boolean);
    group.forEach(g=>{ g.el.classList.add('dragging'); });
    const move=ev=>{ const b=floor.getBoundingClientRect();
      let dx=ev.clientX-sx, dy=ev.clientY-sy;
      // clamp the whole group so none leaves the floor
      const maxX=b.width-SW, maxY=b.height-SH;
      let minDX=-Infinity,maxDX=Infinity,minDY=-Infinity,maxDY=Infinity;
      group.forEach(g=>{ minDX=Math.max(minDX,-g.ox); maxDX=Math.min(maxDX,maxX-g.ox);
        minDY=Math.max(minDY,-g.oy); maxDY=Math.min(maxDY,maxY-g.oy); });
      dx=Math.max(minDX,Math.min(maxDX,dx)); dy=Math.max(minDY,Math.min(maxDY,dy));
      group.forEach(g=>{ g.s.x=g.ox+dx; g.s.y=g.oy+dy; g.el.style.left=g.s.x+'px'; g.el.style.top=g.s.y+'px'; });
      updateClashes(); };
    const up=()=>{ try{el.releasePointerCapture(e.pointerId);}catch(_){}
      el.removeEventListener('pointermove',move); el.removeEventListener('pointerup',up);
      group.forEach(g=>g.el.classList.remove('dragging')); save(); };
    el.addEventListener('pointermove',move); el.addEventListener('pointerup',up);
  }

  /* lift the STUDENT off the desk — drop on another desk to swap/move,
     or drop anywhere off the floor to send them back to the list */
  function dragStudent(e, seat, el){
    const name=seat.student; if(!name) return;
    const ghost=document.createElement('div'); ghost.className='seat-ghost'; ghost.textContent=name;
    document.body.appendChild(ghost);
    const place=(x,y)=>{ ghost.style.left=x+'px'; ghost.style.top=y+'px'; };
    place(e.clientX,e.clientY);
    el.classList.add('lifting');
    poolEl.classList.add('drop-live');
    const move=ev=>{ place(ev.clientX,ev.clientY);
      const t=document.elementFromPoint(ev.clientX,ev.clientY);
      floor.querySelectorAll('.seat.over').forEach(s=>s.classList.remove('over'));
      const overSeat=t&&t.closest&&t.closest('.seat');
      if(overSeat&&floor.contains(overSeat)&&overSeat!==el) overSeat.classList.add('over');
      const overPool=t&&t.closest&&t.closest('.seat-pool');
      poolEl.classList.toggle('drop-hot', !!overPool);
    };
    const up=ev=>{
      document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',up);
      ghost.remove(); el.classList.remove('lifting');
      poolEl.classList.remove('drop-live','drop-hot');
      floor.querySelectorAll('.seat.over').forEach(s=>s.classList.remove('over'));
      const t=document.elementFromPoint(ev.clientX,ev.clientY);
      const overSeat=t&&t.closest&&t.closest('.seat');
      if(overSeat&&floor.contains(overSeat)&&overSeat!==el){
        const target=SEATING.seats.find(s=>s.id===+overSeat.dataset.id);
        if(target){ const swap=target.student; target.student=name; seat.student=swap||''; save(); render(); return; }
      }
      // dropped on the name list, or anywhere outside the floor → unseat
      const onFloor = t && floor.contains(t);
      if(!onFloor){ seat.student=''; save(); render(); return; }
      render();   // dropped back on itself / empty floor → no change
    };
    document.addEventListener('pointermove',move); document.addEventListener('pointerup',up);
  }
  let linkFrom=null;   // name awaiting a LINK partner, or null
  let flagFrom=null;   // name awaiting a KEEP-APART partner, or null
  function makeChip(name){
    const flagged=isFlagged(name), kids=kidMode();
    const mates=partnersOf(name);
    const foes=apartMatesOf(name);
    const linking = linkFrom===name, flagging = flagFrom===name;
    const chip=document.createElement('div');
    chip.className='seat-chip'+((flagged&&!kids)?' flagged':'')+(mates.length?' paired':'')+(linking?' linking':'')+(flagging?' flagging':'');
    chip.innerHTML=(kids?'':`<button class="chip-flag${flagged?' on':''}" title="${flagging?'Click another name to keep them apart — or click again to cancel':'Keep apart from another student (click, then click them)'}">🚩${(foes.length&&!flagging)?`<span class="chip-foenum">${foes.length}</span>`:''}</button>`)
      +`<span class="chip-name">${esc(name)}</span>`
      +(mates.length&&!kids?`<span class="chip-mates" title="Sits with: ${esc(mates.join(', '))}">🔗${mates.length>1?mates.length:''}</span>`:'')
      +(kids?'':`<button class="chip-link${linking?' on':''}" title="${linking?'Click another name to link — or click again to cancel':'Link with another student (they sit together)'}">🔗</button>`);
    const fb=chip.querySelector('.chip-flag');
    if(fb){ fb.addEventListener('pointerdown',e=>e.stopPropagation());
      fb.onclick=e=>{ e.stopPropagation();
        linkFrom=null;
        if(flagFrom===name){ flagFrom=null; render(); }              // toggle off
        else if(flagFrom){ const a=flagFrom; flagFrom=null; apartPair(a,name); }  // complete a keep-apart pair
        else { flagFrom=name; render(); }                            // arm
      }; }
    const lb=chip.querySelector('.chip-link');
    if(lb){ lb.addEventListener('pointerdown',e=>e.stopPropagation());
      lb.onclick=e=>{ e.stopPropagation();
        if(linkFrom===name){ linkFrom=null; render(); }         // toggle off
        else if(linkFrom){ const a=linkFrom; linkFrom=null; linkPair(a,name); }  // complete a link
        else { linkFrom=name; flagFrom=null; render(); }       // arm
      }; }
    // clicking the mates badge unlinks (with a confirm if there are several)
    const mb=chip.querySelector('.chip-mates');
    if(mb){ mb.addEventListener('pointerdown',e=>e.stopPropagation());
      mb.onclick=e=>{ e.stopPropagation();
        if(mates.length===1){ unlinkPair(name, mates[0]); }
        else { const who=prompt(`${name} sits with: ${mates.join(', ')}\n\nType a name to unlink, or Cancel:`);
          if(who){ const m=mates.find(x=>x.toLowerCase()===who.trim().toLowerCase()); if(m) unlinkPair(name,m); } }
      }; }
    chip.addEventListener('pointerdown',e=>{
      if(e.target.closest('.chip-flag')||e.target.closest('.chip-link')||e.target.closest('.chip-mates'))return;
      // in link mode, a plain click on another chip completes the link instead of dragging
      if(linkFrom && linkFrom!==name){ e.preventDefault(); const a=linkFrom; linkFrom=null; linkPair(a,name); return; }
      if(linkFrom===name){ e.preventDefault(); return; }
      e.preventDefault();
      const ghost=document.createElement('div'); ghost.className='seat-ghost'; ghost.textContent=name; document.body.appendChild(ghost);
      chip.classList.add('lifting');
      const place=(x,y)=>{ ghost.style.left=x+'px'; ghost.style.top=y+'px'; };
      place(e.clientX,e.clientY);
      const move=ev=>{ place(ev.clientX,ev.clientY);
        const el=document.elementFromPoint(ev.clientX,ev.clientY); const seat=el&&el.closest&&el.closest('.seat');
        floor.querySelectorAll('.seat.over').forEach(s=>s.classList.remove('over'));
        if(seat&&floor.contains(seat)) seat.classList.add('over'); };
      const up=ev=>{ document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',up);
        const el=document.elementFromPoint(ev.clientX,ev.clientY); const seat=el&&el.closest&&el.closest('.seat');
        ghost.remove(); chip.classList.remove('lifting'); floor.querySelectorAll('.seat.over').forEach(s=>s.classList.remove('over'));
        if(seat&&floor.contains(seat)){ const t=SEATING.seats.find(s=>s.id===+seat.dataset.id);
          if(t){
            // if that desk is taken, send the sitting student back to the list rather than
            // silently overwriting them
            t.student=name; save(); render();
          } } };
      document.addEventListener('pointermove',move); document.addEventListener('pointerup',up);
    });
    return chip;
  }
  // ----- adjacency + clash detection -----
  function buildAdj(seats){
    // "adjacent" = SIDE BY SIDE, not in front/behind (see seatsAdjacent). A desk
    // directly behind has a big vertical gap, so it no longer links.
    return seats.map((_,i)=>seats.map((_,j)=>j).filter(j=>
      j!==i && seatsAdjacent(seats[i].x,seats[i].y,seats[j].x,seats[j].y,SW,SH)));
  }
  function clashPairs(){
    const seats=SEATING.seats, adj=buildAdj(seats), out=[];
    // a clash is a SPECIFIC keep-apart pair sitting side by side — not just any
    // two flagged students near each other
    for(let i=0;i<seats.length;i++){
      for(const j of adj[i]){ if(j>i && areApartSeat(seats[i].student, seats[j].student)) out.push([i,j]); } }
    return out;
  }
  /* Paired students who are BOTH seated but NOT next to each other. This is the
     "we tried to keep them together and couldn't" list — surfaced, never silent. */
  function splitPairs(){
    const seats=SEATING.seats, adj=buildAdj(seats), out=[];
    const seatOf={}; seats.forEach((s,i)=>{ if(s.student) seatOf[s.student.toLowerCase()]=i; });
    for(const [a,b] of SEATING.pairs){
      const ia=seatOf[a.toLowerCase()], ib=seatOf[b.toLowerCase()];
      if(ia==null||ib==null) continue;                 // one of them isn't seated — not a failure
      if(!adj[ia].includes(ib)) out.push([ia,ib]);
    }
    return out;
  }
  function updateClashes(){
    const pairs=clashPairs();          // always computed — auto-seat and the teacher's
    const kids=kidMode();              // toolbar count rely on it, even when hidden
    const splits=splitPairs();
    const bad=new Set();
    if(!kids) pairs.forEach(([i,j])=>{ bad.add(SEATING.seats[i].id); bad.add(SEATING.seats[j].id); });
    const linked=new Set();            // seat ids of satisfied (adjacent) pairs
    const svg=floor.querySelector('.seat-links');
    if(svg){
      // bold green "kept together" links + dot endpoints for satisfied pairs;
      // red dashed for clashes. Both hidden in kid-friendly view, like the flags.
      let html='';
      if(!kids){
        const adj=buildAdj(SEATING.seats), seatOf={};
        SEATING.seats.forEach((s,i)=>{ if(s.student) seatOf[s.student.toLowerCase()]=i; });
        for(const [a,b] of SEATING.pairs){
          const ia=seatOf[a.toLowerCase()], ib=seatOf[b.toLowerCase()];
          if(ia==null||ib==null||!adj[ia].includes(ib)) continue;
          const p=SEATING.seats[ia], q=SEATING.seats[ib];
          const x1=p.x+SW/2, y1=p.y+SH/2, x2=q.x+SW/2, y2=q.y+SH/2;
          html+=`<line class="link-keep" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`
              + `<circle class="link-dot" cx="${x1}" cy="${y1}" r="6"/>`
              + `<circle class="link-dot" cx="${x2}" cy="${y2}" r="6"/>`;
          linked.add(p.id); linked.add(q.id);
        }
        html+=pairs.map(([i,j])=>{ const a=SEATING.seats[i],b=SEATING.seats[j];
          return `<line x1="${a.x+SW/2}" y1="${a.y+SH/2}" x2="${b.x+SW/2}" y2="${b.y+SH/2}"/>`; }).join('');
      }
      svg.innerHTML=html;
    }
    // apply seat treatments: clash (red) takes precedence over linked (green)
    floor.querySelectorAll('.seat').forEach(el=>{
      const id=+el.dataset.id;
      const isClash=bad.has(id);
      el.classList.toggle('clash', isClash);
      el.classList.toggle('linked', !isClash && linked.has(id));
    });
    const warn=floor.querySelector('[data-warn]');
    if(warn){
      const msgs=[];
      if(pairs.length && !kids) msgs.push(`⚠ ${pairs.length} identified pair${pairs.length>1?'s':''} seated together`);
      if(splits.length && !kids) msgs.push(`💛 ${splits.length} preferred pair${splits.length>1?'s':''} couldn't sit together`);
      if(msgs.length){ warn.style.display=''; warn.innerHTML=msgs.join(' &nbsp;·&nbsp; '); }
      else warn.style.display='none';
    }
    // quiet, teacher-only signal that stays available even with the room watching
    const kb=body.querySelector('[data-kid]');
    if(kb) kb.classList.toggle('has-clash', kids && pairs.length>0);
    if(kb) kb.title = kids
      ? (pairs.length ? `Kid-friendly view ON — ${pairs.length} flagged pair${pairs.length>1?'s':''} still seated together (only you can see this)` : 'Kid-friendly view ON — flags hidden from the room')
      : 'Hide the 🚩 flags from the room (they still work)';
    return pairs;
  }
  function render(){
    [...floor.querySelectorAll('.seat')].forEach(s=>s.remove());
    SEATING.seats.forEach(s=>floor.appendChild(makeSeat(s)));
    // drop selection ids for seats that no longer exist, then re-paint
    const ids=new Set(SEATING.seats.map(s=>s.id));
    [...selected].forEach(id=>{ if(!ids.has(id)) selected.delete(id); });
    paintSel(); updateSelBar(); sizeFloor();
    const fh=floor.querySelector('[data-fhint]'); if(fh) fh.style.display=SEATING.seats.length?'none':'';
    updateClashes();
    const seated=new Set(SEATING.seats.map(s=>s.student).filter(Boolean));
    const pool=STUDENTS.filter(n=>!seated.has(n));
    poolEl.innerHTML='';
    if(!STUDENTS.length){ poolEl.innerHTML='<div class="seat-poolhint">Add a class list (📋 Students or Settings ⚙️) to seat children.</div>'; return; }
    const apartN=SEATING.apartPairs.length;
    const lab=document.createElement('div'); lab.className='seat-poollab';
    const seatedN=SEATING.seats.filter(s=>s.student).length;
    if(flagFrom && !kidMode()){
      lab.innerHTML=`🚩 <b>Keeping ${esc(flagFrom)} apart</b> — click another name they shouldn't sit beside, or click 🚩 again to cancel.`;
    } else if(linkFrom && !kidMode()){
      lab.innerHTML=`🔗 <b>Linking ${esc(linkFrom)}</b> — click another name to sit them together, or click 🔗 again to cancel.`;
    } else {
      lab.innerHTML = (pool.length?`Drag a name onto a desk · ${pool.length} unseated`:'🎉 Everyone is seated')
        + (seatedN?` <span class="seat-poolhelp">· drag a seated name off to remove, or onto another desk to swap</span>`:'')
        + ((apartN && !kidMode())?` · <span class="seat-flagcount">🚩 ${apartN} kept apart</span>`:'')
        + ((SEATING.pairs.length && !kidMode())?` · <span class="seat-pairvcount">🔗 ${SEATING.pairs.length} linked</span>`:'');
    }
    poolEl.appendChild(lab);
    const chips=document.createElement('div'); chips.className='seat-chips';
    pool.forEach(n=>chips.appendChild(makeChip(n)));
    poolEl.appendChild(chips);
  }
  /* big enough for every desk; the window scrolls the rest */
  function sizeFloor(){
    const S=SEATING.seats, w=S.length?Math.max(...S.map(s=>s.x))+SW+4:0, h=S.length?Math.max(...S.map(s=>s.y))+SH+16:0;
    floor.style.minWidth=w+'px'; floor.style.minHeight=h+'px';
    floor.classList.toggle('big', w>scroller.clientWidth || h>scroller.clientHeight);
  }
  function addSeat(){   // the first free spot, left to right, front to back
    const cols=Math.max(1,Math.floor(((scroller.clientWidth||600)-24+12)/120)), S=SEATING.seats;
    let i=0,x,y; do{ x=24+(i%cols)*120; y=56+Math.floor(i/cols)*92; i++; }while(S.some(s=>Math.abs(s.x-x)<SW && Math.abs(s.y-y)<SH));
    S.push({id:Date.now()+Math.floor(Math.random()*999)+S.length, x, y, student:''});
    return y;
  }
  if(typeof ResizeObserver!=='undefined') new ResizeObserver(sizeFloor).observe(scroller);   // the window was resized
  const showRow=y=>{ scroller.scrollTop=Math.max(0, y+SH+16-scroller.clientHeight); };
  body.querySelector('[data-add]').onclick=()=>{ const y=addSeat(); save(); render(); showRow(y); };
  body.querySelector('[data-row]').onclick=()=>{
    const y = SEATING.seats.length ? Math.max(...SEATING.seats.map(s=>s.y)) + 92 : 56;
    for(let i=0;i<5;i++){ SEATING.seats.push({id:Date.now()+i+Math.floor(Math.random()*999), x:24+i*120, y, student:''}); }
    save(); render(); showRow(y);
  };
  // adjacency-aware auto-seat: branches on mode. Both keep 🚩 students apart.
  body.querySelector('[data-fill]').onclick=()=>{
    const seats=SEATING.seats, n=seats.length; if(!n) return;
    const adj=buildAdj(seats);
    if(seatMode==='prefs'){
      const {assign, satisfied, weight} = seatingByPreference({
        n, adj, students:STUDENTS, apart:SEATING.apartPairs, prefs:SEATING.prefs });
      seats.forEach((s,di)=>{ s.student=assign[di]||''; });
      save(); render();
      const total=Object.values(SEATING.prefs).reduce((a,l)=>a+(Array.isArray(l)?l.filter(Boolean).length:0),0);
      flash(total? `Seated by preference — ${satisfied}/${total} nominations placed side by side` : 'Seated (no preferences set yet — add some with ⭐)');
      return;
    }
    const {assign, split} = seatingAutoAssign({
      n, adj, students:STUDENTS, apart:SEATING.apartPairs, pairs:SEATING.pairs });
    seats.forEach((s,di)=>{ s.student=assign[di]||''; });
    save(); render();
    if(split>0) flash(`Seated — ${split} preferred pair${split>1?'s':''} couldn't fit together`);
    else if(SEATING.pairs.length) flash('Seated — all preferred pairs kept together');
  };
  // mode toggle — Links vs ranked Preferences. Swaps which management button shows.
  function applySeatMode(){
    body.querySelectorAll('[data-seatmode] button').forEach(b=>b.classList.toggle('on', b.dataset.sm===seatMode));
    body.querySelector('[data-pairs]').style.display = seatMode==='links'?'':'none';
    body.querySelector('[data-prefs]').style.display = seatMode==='prefs'?'':'none';
  }
  body.querySelectorAll('[data-seatmode] button').forEach(b=>b.onclick=()=>{
    seatMode=b.dataset.sm; SETTINGS.seatMode=seatMode; saveSettings(); applySeatMode(); render();
  });
  body.querySelector('[data-prefs]').onclick=()=>openPrefsManager();
  applySeatMode();
  body.querySelector('[data-empty]').onclick=()=>{ SEATING.seats.forEach(s=>s.student=''); save(); render(); };
  body.querySelector('[data-pairs]').onclick=()=>openPairsManager();

  /* Ranked-preference editor. Each student picks up to three classmates, ranked.
     Flagging (🚩 keep-apart) still applies and is shown here too. */
  function openPrefsManager(){
    const ov=document.createElement('div'); ov.className='modal-overlay';
    ov.innerHTML=`<div class="modal" style="width:min(620px,96vw)">
      <div class="modal-head">⭐ Seating preferences <span class="muted" style="font-weight:700;margin-left:auto;font-size:12px">who each student would like to sit near</span></div>
      <div class="modal-body">
        <div class="hint" style="margin-bottom:10px">Each child can nominate up to three classmates, ranked. <b>1st</b> choice pulls hardest, then 2nd, then 3rd. Auto-seat (in ⭐ Preferences mode) tries to place people beside their higher picks. 🚩 keep-apart still wins over any preference.</div>
        <div class="pref-list" data-preflist></div>
      </div>
      <div class="modal-foot"><button class="btn ghost sm" data-close>Done</button></div>
    </div>`;
    document.body.appendChild(ov);
    const list=ov.querySelector('[data-preflist]');
    function optionsFor(self, chosen){
      return '<option value="">—</option>'+STUDENTS.filter(s=>s!==self)
        .map(s=>`<option value="${esc(s)}"${chosen===s?' selected':''}>${esc(s)}</option>`).join('');
    }
    function draw(){
      list.innerHTML='';
      if(!STUDENTS.length){ list.innerHTML='<div class="empty">Add a class list first.</div>'; return; }
      STUDENTS.forEach(name=>{
        const picks=SEATING.prefs[name.toLowerCase()]||[];
        const flagged=isFlagged(name);
        const row=document.createElement('div'); row.className='pref-row';
        row.innerHTML=`<div class="pref-name">${esc(name)}${flagged?' <span class="pref-flag">🚩</span>':''}</div>
          <select class="field sm" data-r="0">${optionsFor(name,picks[0]||'')}</select>
          <select class="field sm" data-r="1">${optionsFor(name,picks[1]||'')}</select>
          <select class="field sm" data-r="2">${optionsFor(name,picks[2]||'')}</select>`;
        row.querySelectorAll('select').forEach(sel=>sel.onchange=()=>{
          const arr=[0,1,2].map(i=>row.querySelector(`[data-r="${i}"]`).value);
          // dedupe: a child can't pick the same person twice
          const seen=new Set(); const clean=arr.map(v=>{ const k=v.toLowerCase(); if(!v||seen.has(k))return''; seen.add(k); return v; });
          if(clean.some(Boolean)) SEATING.prefs[name.toLowerCase()]=clean; else delete SEATING.prefs[name.toLowerCase()];
          save();
          // reflect dedupe back into the selects
          [0,1,2].forEach(i=>{ row.querySelector(`[data-r="${i}"]`).value=clean[i]||''; });
        });
        list.appendChild(row);
      });
    }
    draw();
    ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{ ov.remove(); render(); });
    ov.addEventListener('mousedown',e=>{ if(e.target===ov){ ov.remove(); render(); } });
  }
  /* The always-available home for links and flags. The per-chip 🔗/🚩 buttons only
     appear on UNSEATED names in the pool, so once a class is fully seated there's
     nowhere to manage them — this modal lists the whole class either way. */
  function openPairsManager(){
    const ov=document.createElement('div'); ov.className='modal-overlay';
    ov.innerHTML=`<div class="modal" style="width:min(560px,95vw)">
      <div class="modal-head">🔗 Link & 🚩 separate students <span class="muted" style="font-weight:700;margin-left:auto;font-size:12px">who sits together — and who doesn't</span></div>
      <div class="modal-body">
        <div class="hint" style="margin-bottom:10px">🔗 <b>Link</b> two names to seat them side by side. 🚩 <b>Separate</b> two names to keep them apart. Both work in pairs — pick one, then pick the other.</div>
        <div class="pm-pick" data-pick></div>
        <div data-list></div>
      </div>
      <div class="modal-foot"><span style="flex:1"></span><button class="btn primary" data-close>Done</button></div>
    </div>`;
    document.body.appendChild(ov);
    let pick=null;       // first name in the LINK flow
    let apartPick=null;  // first name in the SEPARATE flow
    const pickEl=ov.querySelector('[data-pick]'), listEl=ov.querySelector('[data-list]');
    function draw(){
      pickEl.innerHTML = pick
        ? `<div class="pm-arming">🔗 Linking <b>${esc(pick)}</b> with… <button class="btn sm ghost" data-cancel>cancel</button></div>`
        : apartPick
        ? `<div class="pm-arming">🚩 Keeping <b>${esc(apartPick)}</b> apart from… <button class="btn sm ghost" data-cancel>cancel</button></div>`
        : `<div class="pm-arming muted">🔗 <b>+ Link</b> or 🚩 to pair students together / apart.</div>`;
      const c=pickEl.querySelector('[data-cancel]'); if(c) c.onclick=()=>{ pick=null; apartPick=null; draw(); };
      listEl.innerHTML='';
      if(!STUDENTS.length){ listEl.innerHTML='<div class="hint">No class list yet.</div>'; return; }
      STUDENTS.forEach(name=>{
        const mates=partnersOf(name), foes=apartMatesOf(name);
        const flagArmed = apartPick===name;
        const row=document.createElement('div'); row.className='pm-row'+(pick===name?' arming':'')+(flagArmed?' arming-apart':'');
        row.innerHTML=`
          <button class="pm-flag${foes.length?' on':''}" title="Keep ${esc(name)} apart from another student">🚩${foes.length?`<span class="pm-foenum">${foes.length}</span>`:''}</button>
          <span class="pm-name">${esc(name)}</span>
          <span class="pm-mates">${mates.map(m=>`<span class="pm-mate" data-mate="${esc(m)}" title="Click to unlink">🔗 ${esc(m)} ✕</span>`).join('')}${foes.map(f=>`<span class="pm-foe" data-foe="${esc(f)}" title="Click to allow again">🚩 ${esc(f)} ✕</span>`).join('')}</span>
          <button class="pm-link" title="Link ${esc(name)} with another student">${pick===name?'…':'＋ Link'}</button>`;
        // 🚩 = pairwise separate flow (mirrors the link flow)
        row.querySelector('.pm-flag').onclick=()=>{
          pick=null;
          if(apartPick===name){ apartPick=null; }
          else if(apartPick){ apartPair(apartPick, name); apartPick=null; }
          else { apartPick=name; }
          draw();
        };
        row.querySelector('.pm-link').onclick=()=>{
          apartPick=null;
          if(pick===name){ pick=null; }
          else if(pick){ linkPair(pick, name); pick=null; }
          else { pick=name; }
          draw();
        };
        row.querySelectorAll('.pm-mate').forEach(m=>m.onclick=()=>{ unlinkPair(name, m.dataset.mate); draw(); });
        row.querySelectorAll('.pm-foe').forEach(f=>f.onclick=()=>{ unApartPair(name, f.dataset.foe); draw(); });
        // clicking a row while arming completes the current pairing
        row.onclick=e=>{ if(e.target.closest('button')||e.target.closest('.pm-mate')||e.target.closest('.pm-foe'))return;
          if(pick && pick!==name){ linkPair(pick,name); pick=null; draw(); }
          else if(apartPick && apartPick!==name){ apartPair(apartPick,name); apartPick=null; draw(); } };
        listEl.appendChild(row);
      });
    }
    ov.querySelector('[data-close]').onclick=()=>{ ov.remove(); render(); };
    ov.addEventListener('mousedown',e=>{ if(e.target===ov){ ov.remove(); render(); } });
    draw();
  }
  const kidBtn=body.querySelector('[data-kid]');
  function paintKid(){ kidBtn.classList.toggle('on', kidMode());
    kidBtn.textContent = kidMode() ? '🙈 Flags hidden' : '🙈 Kid-friendly'; }
  kidBtn.onclick=()=>{ SETTINGS.seatKidMode=!SETTINGS.seatKidMode; saveSettings(); paintKid(); render(); };
  paintKid();
  body.querySelector('[data-clear]').onclick=e=>{
    const btn=e.currentTarget;
    if(btn.dataset.armed){ SEATING.seats=[]; save(); render(); }
    else { btn.dataset.armed='1'; btn.textContent='Clear desks?'; setTimeout(()=>{ if(btn){btn.textContent='Clear desks'; delete btn.dataset.armed;} },2200); }
  };
  render();
}

GUIDES.seating = {
  what:'Arrange your room, then seat the class — safely.',
  how:[
    'Drag <b>desks</b> (by the ⠿ grip) to match your actual room layout. <b>Lasso</b> a group of desks by dragging on empty floor, then drag any selected desk to move them all together.',
    'Drag <b>names</b> from the list onto desks. Drag a seated name onto another desk to <b>swap</b>, or off the floor to unseat.',
    'Flag students who <b>shouldn\'t sit together</b> with 🚩 — click 🚩 on one name, then click the student they must stay apart from (just like linking, but the opposite). Each keep-apart pair is independent: flagging A-with-B and C-with-D won\'t stop A sitting next to D.',
    'Two ways to seat people <i>together</i>: <b>🔗 Links</b> mode (pick two who should pair up) or <b>⭐ Preferences</b> mode (each child ranks up to three classmates; 1st choice pulls hardest). Switch with the toggle. 🚩 keep-apart always wins over either.',
    '<b>🎲 Auto-seat</b> reseats the class for the current mode, keeping flagged students apart. Only students sitting <b>side by side</b> count as together — sitting behind someone doesn\'t.'
  ],
  tip:'Projecting the chart? Turn on <b>🙈 Kid-friendly</b> — the flags vanish from the screen but still drive auto-seat and the warnings.',
  coach:'Drag the <b>⠿ grip</b> to move a desk. Drag a <b>name</b> to move the student. 🚩 flags who shouldn\'t sit together; 🔗 Links or ⭐ Preferences seat friends together.'
};
