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
    return {apartViol, splitViol, total:apartViol*10+splitViol};
  };
  const partnersOf = s => K.filter(p=>p[0]===s.toLowerCase()||p[1]===s.toLowerCase())
                           .map(p=>p[0]===s.toLowerCase()?p[1]:p[0]);
  let best=null, bestScore={total:Infinity,apartViol:0,splitViol:0};
  for(let attempt=0; attempt<restarts && bestScore.total>0; attempt++){
    const order=students.slice().sort(()=>Math.random()-.5);
    const groups=Array.from({length:groupCount},()=>[]);
    const cap = mode==='size' ? Math.max(1,n) : Math.ceil(total/groupCount);
    const placed=new Set();
    const put=(s,gi)=>{ groups[gi].push(s); placed.add(s.toLowerCase()); };
    const scoreGroupFor=(s,gi)=>{
      const g=groups[gi], gl=g.map(x=>x.toLowerCase());
      let sc=0;
      if(g.some(x=>areApart(s,x))) sc+=100;                                       // a keep-apart partner here
      if(gl.some(x=>K.some(([p,q])=>(p===s.toLowerCase()&&q===x)||(q===s.toLowerCase()&&p===x)))) sc-=50; // a partner here
      sc += g.length>=cap ? g.length*2 : 0;                                       // gentle balance
      return sc + Math.random();
    };
    const placeBest=s=>{
      if(placed.has(s.toLowerCase())) return;
      let bestGi=0, bestSc=Infinity;
      groups.forEach((g,gi)=>{ const sc=scoreGroupFor(s,gi); if(sc<bestSc){ bestSc=sc; bestGi=gi; } });
      put(s,bestGi);
      // pull not-yet-placed partners in — but NOT if it would put a keep-apart
      // partner of theirs in the group (keep-apart outranks keep-together)
      for(const m of partnersOf(s)){
        if(placed.has(m)) continue;
        const mm=students.find(x=>x.toLowerCase()===m); if(!mm) continue;
        if(groups[bestGi].some(x=>areApart(mm,x))) continue;   // would clash — leave for its own turn
        put(mm,bestGi);
      }
    };
    order.forEach(placeBest);
    const sc=score(groups);
    if(sc.total<bestScore.total){ bestScore=sc; best=groups.map(g=>g.slice()); }
  }
  return {groups:best||[], apartViol:bestScore.apartViol, splitViol:bestScore.splitViol};
}

function buildGroups(body){
  const anyConstraints=()=>seatPairs().length||seatApartPairs().length;
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div class="row">
        <span class="muted">Make</span>
        <div class="seg" data-by><button data-b="size" class="on">By group size</button><button data-b="num">By # of groups</button></div>
      </div>
      <div class="row"><input type="number" class="field" data-n value="2" min="1" style="width:90px"><span class="muted" data-unit>per group</span>
        <button class="btn primary" data-go style="margin-left:auto">Shuffle</button></div>
      <label class="row gp-respect" data-respectrow style="gap:6px"><input type="checkbox" data-respect checked>
        <span class="muted">Respect seating links (🔗 together, 🚩 apart)</span></label>
      <div data-warn class="gp-warn" style="display:none"></div>
      <div data-out class="list" style="flex:1;overflow:auto"></div>
      <div class="hint" data-src>Uses your class list.</div>
    </div>`;
  let by='size';
  const out=body.querySelector('[data-out]'), unit=body.querySelector('[data-unit]');
  const warn=body.querySelector('[data-warn]'), respectRow=body.querySelector('[data-respectrow]');
  const respectEl=body.querySelector('[data-respect]');
  // only show the "respect links" control when there ARE links to respect
  respectRow.style.display = anyConstraints()?'flex':'none';
  body.querySelectorAll('[data-by] button').forEach(b=>b.onclick=()=>{
    body.querySelectorAll('[data-by] button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    by=b.dataset.b; unit.textContent=by==='size'?'per group':'groups';});
  body.querySelector('[data-src]').textContent = STUDENTS.length?`Uses your class list (${STUDENTS.length} students).`:'No class list yet — add students in the Name Picker.';
  body.querySelector('[data-go]').onclick=()=>{
    if(!STUDENTS.length){out.innerHTML='<div class="empty">Add students first 🙂</div>';return;}
    const n=Math.max(1,+body.querySelector('[data-n]').value);
    const respect=respectEl.checked && anyConstraints();
    let groups, apartViol=0, splitViol=0;
    if(respect){
      const r=groupStudents({students:STUDENTS, mode:by, n, kept:seatPairs(), apart:seatApartPairs()});
      groups=r.groups; apartViol=r.apartViol; splitViol=r.splitViol;
    } else {
      const sh=[...STUDENTS].sort(()=>Math.random()-.5);
      if(by==='size'){groups=[];for(let i=0;i<sh.length;i+=n)groups.push(sh.slice(i,i+n));}
      else{groups=Array.from({length:Math.max(1,Math.min(n,sh.length))},()=>[]);sh.forEach((s,i)=>groups[i%groups.length].push(s));}
    }
    // warning line, mirroring the seating chart's "couldn't satisfy" surfacing
    const msgs=[];
    if(apartViol) msgs.push(`⚠ ${apartViol} keep-apart pair${apartViol>1?'s':''} had to share a group`);
    if(splitViol) msgs.push(`💛 ${splitViol} preferred pair${splitViol>1?'s':''} couldn't be grouped together`);
    if(msgs.length){ warn.style.display=''; warn.innerHTML=msgs.join(' &nbsp;·&nbsp; '); }
    else warn.style.display='none';
    out.innerHTML='';
    groups.forEach((g,i)=>{
      const d=document.createElement('div');d.className='list-item';
      d.style.flexDirection='column';d.style.alignItems='flex-start';
      // colour each name: green if it shares its group with a linked partner,
      // red if it shares with a keep-apart clash (so the teacher can see at a glance)
      const gl=g.map(x=>x.toLowerCase());
      const names=g.map(s=>{
        const kept = respect && partnersList(s).some(m=>gl.includes(m.toLowerCase()));
        const clash= respect && g.some(o=>o!==s && isApart(s,o));
        const cls = clash?'gp-clash':(kept?'gp-kept':'');
        return `<span class="${cls}">${esc(s)}</span>`;
      }).join(' · ');
      d.innerHTML=`<span class="tag" style="background:var(--accent);color:var(--accent-ink)">Group ${i+1}</span><div class="gp-names">${names}</div>`;
      out.appendChild(d);
    });
  };
}

GUIDES.groups = {
  what:'Split the class into teams, fairly and instantly.',
  how:[
    'Choose how many groups (or how many per group).',
    'Hit shuffle — everyone is dealt out at random.',
    'Reshuffle until you\'re happy, then leave it on the board.',
    'If you\'ve linked (🔗) or flagged (🚩) students in the <b>Seating</b> chart, groups will keep linked kids together and flagged kids apart — toggle it off for a fully random shuffle.'
  ],
  tip:'Great for rotations: make the groups, then press <b>L</b> to put a timer beside them.',
  coach:'Pick the number of groups, then shuffle. Reshuffle as many times as you like.'
};
