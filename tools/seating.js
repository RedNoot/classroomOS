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

/* icons only Seating uses */
Object.assign(ICONS,{
  seatFlag:'<path d="M4 2h3v20H4zM8.5 3H21l-3.5 5L21 13H8.5z"/>',
  seatLink:'<path fill-rule="evenodd" d="M2 12a5.5 5.5 0 0 1 5.5-5.5H11v3H7.5a2.5 2.5 0 0 0 0 5H11v3H7.5A5.5 5.5 0 0 1 2 12Zm20 0a5.5 5.5 0 0 1-5.5 5.5H13v-3h3.5a2.5 2.5 0 0 0 0-5H13v-3h3.5A5.5 5.5 0 0 1 22 12ZM8 10.5h8v3H8Z"/>',
  seatHide:'<path fill-rule="evenodd" d="M12 5c5 0 8.7 3.6 10.5 7-1.8 3.4-5.5 7-10.5 7S3.3 15.4 1.5 12C3.3 8.6 7 5 12 5Zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m3.6 1.5 18.9 18.9-2.1 2.1L1.5 3.6z"/>',
});
const SEAT_W=108, SEAT_H=60;   // a desk as saved. Every saved x and y is in these units, whatever size the room is drawn
/* Ready-made rooms: where n desks go. `cols` is how many single desks fit across the window. */
const ROOMS={
  rows:{label:'Rows', at:(n,cols)=>Array.from({length:n},(_,i)=>[24+(i%cols)*120,56+Math.floor(i/cols)*92])},
  pairs:{label:'Pairs', at:(n,cols)=>{ const p=Math.max(2,Math.round(cols*120/260)); return Array.from({length:n},(_,i)=>{ const c=i%(p*2); return [24+Math.floor(c/2)*260+(c%2)*110,56+Math.floor(i/(p*2))*92]; }); }},
  tables:{label:'Tables of 4', at:(n,cols)=>{ const p=Math.max(2,Math.round(cols*120/270)); return Array.from({length:n},(_,i)=>{ const t=Math.floor(i/4), c=i%4; return [24+(t%p)*270+(c%2)*110,56+Math.floor(t/p)*172+(c>1?64:0)]; }); }},
  shoe:{label:'Horseshoe', at:(n,cols)=>{ const C=Math.max(5,Math.min(7,cols)), two=n>C+8, r=two?Math.max(2,Math.ceil((n-2*C+4)/4)):Math.max(1,Math.ceil((n-C)/2)), out=[];
    const u=(x0,x1,rows)=>{ for(let y=0;y<rows;y++) out.push([x0,y]); for(let x=x0;x<=x1;x++) out.push([x,rows]); for(let y=rows-1;y>=0;y--) out.push([x1,y]); };
    u(0,C-1,r); if(two) u(1,C-2,r-1); return out.slice(0,n).map(([x,y])=>[24+x*109,56+y*92]); }}
};
function buildSeating(body, win){
  const cls=(demoMode?'demo:':'')+MyApps.className();
  // what's picked up, selected or half way through belongs to this window, so an undo or a new font doesn't lose it
  const st=win.seat&&win.seat.cls===cls?win.seat:(win.seat={cls,pick:null,link:'',move:false,sel:new Set(),note:null,rooms:false});
  body.innerHTML=`<div class="seating">
      <div class="seat-area" data-area><div class="seat-front">Front of the room</div><div class="seat-say" data-say role="status"></div>
        <div class="seat-scroll" data-scroll><div class="seat-floor" data-floor><svg class="seat-links" aria-hidden="true"></svg></div></div>
        <div class="seat-start" data-start hidden></div></div>
      <div class="seat-pool" data-pool></div>
      <div class="seat-foot"><div class="seat-bar" data-bar role="status"></div><div class="seat-tools" data-strip="one">
        <button class="btn primary" data-fill>Seat everyone</button>
        <button class="btn" data-row data-drop="7">${I('plus')}Row</button><button class="btn" data-add data-drop="6">${I('plus')}Desk</button>
        <button class="btn" data-who data-drop="5">${I('seatLink')}Who sits with who</button>
        <button class="btn" data-move data-drop="8" aria-pressed="false">Move desks</button>
        <button class="btn" data-kid data-drop="4"></button>
        <button class="btn ghost" data-rooms data-drop="3">Room layouts</button>
        <button class="btn ghost" data-empty data-drop="2">Empty desks</button>
        <button class="btn ghost" data-clear data-drop="1">Remove desks</button>
      </div></div></div>`;
  const $=s=>body.querySelector(s), root=$('.seating'), floor=$('[data-floor]'), scroller=$('[data-scroll]'), poolEl=$('[data-pool]'), bar=$('[data-bar]'), svg=$('.seat-links'), start=$('[data-start]'), say=$('[data-say]');
  const layer=()=>document.fullscreenElement||document.body;
  const save=()=>Store.set('seating',SEATING), change=()=>{ st.note=null; save(); render(); };
  if(!SEATING.seats) SEATING.seats=[];
  if('flagged' in SEATING) delete SEATING.flagged;   // old flat list retired
  /* apartPairs = "keep apart", the mirror of pairs = "sit together". Both are [[a,b],…], in any order.
     prefs = ranked choices { student:[1st,2nd,3rd] }, used only when Seat everyone goes by choices. */
  if(!Array.isArray(SEATING.apartPairs)) SEATING.apartPairs=[];
  if(!Array.isArray(SEATING.pairs)) SEATING.pairs=[];
  if(!SEATING.prefs||typeof SEATING.prefs!=='object'||Array.isArray(SEATING.prefs)) SEATING.prefs={};
  const low=s=>s.toLowerCase(), key=(a,b)=>[a,b].map(low).sort().join('\u0000');
  const has=(list,a,b)=>!!a&&!!b&&list.some(p=>key(p[0],p[1])===key(a,b));
  const withWho=(list,n)=>list.filter(p=>low(p[0])===low(n)||low(p[1])===low(n)).map(p=>low(p[0])===low(n)?p[1]:p[0]);
  const addPair=(kind,a,b)=>{ const L=SEATING[kind]; if(!a||!b||a===b||has(L,a,b)) return; L.push([a,b]); save(); };
  const dropPair=(kind,a,b)=>{ SEATING[kind]=SEATING[kind].filter(p=>key(p[0],p[1])!==key(a,b)); save(); };
  { // links and choices that point at someone who has left the class
    const here=new Set(STUDENTS.map(low)), was=JSON.stringify([SEATING.pairs,SEATING.apartPairs,SEATING.prefs]);
    for(const k of ['pairs','apartPairs']) SEATING[k]=SEATING[k].filter(p=>here.has(low(p[0]))&&here.has(low(p[1])));
    for(const who of Object.keys(SEATING.prefs)){ const c=here.has(who)?(SEATING.prefs[who]||[]).map(p=>p&&here.has(low(p))?p:''):[]; if(c.some(Boolean)) SEATING.prefs[who]=c; else delete SEATING.prefs[who]; }
    if(JSON.stringify([SEATING.pairs,SEATING.apartPairs,SEATING.prefs])!==was) save();
  }
  const kids=()=>!!SETTINGS.seatKidMode, byPrefs=()=>SETTINGS.seatMode==='prefs';   // flags hidden from the room; they still count
  const seat=id=>SEATING.seats.find(s=>s.id===id), elOf=id=>floor.querySelector(`.seat[data-id="${id}"]`);
  const waiting=()=>{ const used=SEATING.seats.map(s=>s.student).filter(Boolean); return STUDENTS.filter(n=>{ const i=used.indexOf(n); if(i<0) return true; used.splice(i,1); return false; }); };
  const newId=()=>Math.max(Date.now(),...SEATING.seats.map(s=>s.id+1));

  /* ---- the whole room is always in view, drawn as big as the window allows. Names are 22 px or more when there's room for
     that and get smaller when there isn't, down to 11 px (a long name on a narrow screen a little less, so it doesn't push
     the others off the side); only then does the room scroll. v turns saved places into places on the screen. It's worked out when the room opens, grows or shrinks, not while
     a desk is being moved, so nothing jumps about under your hand. ---- */
  const v={kx:1.3,ky:1,ox:0,oy:0,small:()=>''};
  const px=s=>v.ox+s.x*v.kx, py=s=>v.oy+s.y*v.ky;
  /* the scale at which names are 22 px. Two ways to write them: a word to a line, or the whole name on one line, which needs a
     wider desk and a much lower one. In a wide, low window the second makes every name bigger. */
  function least(){
    const cs=getComputedStyle(root), ns=parseFloat(cs.getPropertyValue('--ns'))||1, fs=22*ns, m=document.createElement('span'); m.className='seat-measure'; root.append(m);
    const wide=list=>{ m.innerHTML=[...new Set(list)].map(w=>`<i>${esc(w)}</i>`).join(''); return Math.max(60,...[...m.children].map(i=>i.offsetWidth)); };
    const parts=n=>n.split(/\s+|(?<=-)/), word=wide(STUDENTS.flatMap(parts)), long={}; for(const n of STUDENTS) long[n]=0; for(const i of m.children) for(const n of STUDENTS) if(parts(n).includes(i.textContent)) long[n]=Math.max(long[n],i.offsetWidth);
    const name=wide(STUDENTS); m.remove();
    return {fs, long, x:Math.max(1.05,(word+7)/SEAT_W), y:(fs*2.06+17)/SEAT_H, x1:Math.max(1.05,(name+9)/SEAT_W), y1:(fs*1.12+17)/SEAT_H};
  }
  function layout(){
    const S=SEATING.seats, W=scroller.clientWidth, H=scroller.clientHeight; if(!W||!H||v.hold) return;
    const m=least(), x0=S.length?Math.min(...S.map(s=>s.x)):24, y0=S.length?Math.min(...S.map(s=>s.y)):56;
    const w=S.length?Math.max(...S.map(s=>s.x))-x0+SEAT_W:SEAT_W, h=S.length?Math.max(...S.map(s=>s.y))-y0+SEAT_H:SEAT_H, pad=10, low=18, roomX=(W-pad*2)/w, roomY=(H-pad-low)/h;
    const two=Math.min(1.9,roomX/m.x,roomY/m.y), one=Math.min(1.9,roomX/m.x1,roomY/m.y1), flat=one>two, mx=flat?m.x1:m.x, my=flat?m.y1:m.y, grow=Math.max(11/m.fs,flat?one:two);
    v.kx=Math.min(Math.max(roomX,mx*grow*(grow*m.fs<11.1&&!flat?.78:1)),mx*grow*1.25);
    v.small=n=>{ const room=SEAT_W*v.kx-7*Math.min(1,grow), need=(m.long[n]||0)*grow; return !flat&&need>room?m.fs*grow*room/need+'px':''; }; v.ky=Math.min(Math.max(roomY,my*grow),my*grow*1.35);
    const rw=w*v.kx, rh=h*v.ky;
    v.ox=Math.max(pad,(W-rw)/2)-x0*v.kx; v.oy=Math.max(pad,Math.min(40,(H-rh-low)/2))-y0*v.ky;
    floor.style.width=Math.max(W,rw+pad*2)+'px'; floor.style.height=Math.max(H,rh+pad+low)+'px';
    floor.style.setProperty('--w',SEAT_W*v.kx+'px'); floor.style.setProperty('--h',SEAT_H*v.ky+'px'); floor.style.setProperty('--sf',m.fs*grow+'px'); floor.style.setProperty('--u',Math.min(1,grow)); floor.classList.toggle('flat',flat);
    floor.classList.toggle('big',rw+pad*2>W+1||rh+pad+low>H+1);
    floor.querySelectorAll('.seat').forEach(put); lines();
  }
  const put=el=>{ const s=seat(+el.dataset.id); if(s){ el.style.left=px(s)+'px'; el.style.top=py(s)+'px'; const n=el.querySelector('.seat-name'); if(n) n.style.fontSize=v.small(s.student); } };
  const across=()=>Math.max(4,Math.min(7,Math.floor((scroller.clientWidth-20)/(120*least().x))));

  /* ---- one way to drag for a mouse, a finger or a pen. A press that goes nowhere is a tap. ---- */
  function press(e,{lift,move,drop,tap}){
    if(e.button>0) return; const x=e.clientX, y=e.clientY, id=e.pointerId; let on=false;
    const go=ev=>{ if(ev.pointerId!==id) return; if(!on){ if(Math.hypot(ev.clientX-x,ev.clientY-y)<6) return; on=true; lift&&lift(ev); } move&&move(ev,ev.clientX-x,ev.clientY-y); };
    const end=ev=>{ if(ev.pointerId!==id) return; for(const [t,f] of [['pointermove',go],['pointerup',end],['pointercancel',end]]) document.removeEventListener(t,f);
      if(on) drop&&drop(ev,ev.type==='pointercancel'); else if(ev.type==='pointerup') tap&&tap(ev); };
    for(const [t,f] of [['pointermove',go],['pointerup',end],['pointercancel',end]]) document.addEventListener(t,f);
  }
  /* a student in the hand: over a desk they sit or swap, anywhere off the floor they go back to the list */
  function carry(e,name,from,el,tap){
    let ghost; const under=ev=>{ const t=document.elementFromPoint(ev.clientX,ev.clientY); return {t, desk:t&&floor.contains(t)?t.closest('.seat'):null}; };
    const clear=()=>{ ghost&&ghost.remove(); el.classList.remove('lifting'); poolEl.classList.remove('live','hot'); floor.querySelectorAll('.over').forEach(x=>x.classList.remove('over')); };
    press(e,{tap,
      lift:()=>{ ghost=document.createElement('div'); ghost.className='seat-ghost'; ghost.textContent=name; layer().append(ghost); el.classList.add('lifting'); if(from) poolEl.classList.add('live'); },
      move:ev=>{ ghost.style.left=ev.clientX+'px'; ghost.style.top=ev.clientY+'px'; const {t,desk}=under(ev); floor.querySelectorAll('.over').forEach(x=>x!==desk&&x.classList.remove('over')); if(desk&&desk!==el) desk.classList.add('over'); poolEl.classList.toggle('hot',!!from&&!!t&&!!t.closest('.seat-pool')); },
      drop:(ev,off)=>{ const {t,desk}=under(ev); clear(); if(off) return; const to=desk&&seat(+desk.dataset.id);
        if(to){ if(to!==from) sit(name,from,to); } else if(from&&!(t&&floor.contains(t))){ from.student=''; st.pick=null; change(); } }});
  }
  function sit(name,from,to){ if(from) from.student=to.student||''; to.student=name; st.pick=null; tone('blip'); change(); }
  function moveDesk(e,s,el,tap){
    const group=(st.sel.has(s.id)?SEATING.seats.filter(x=>st.sel.has(x.id)):[s]).map(x=>({s:x,el:elOf(x.id),x:x.x,y:x.y}));
    const lim=(d,k,a,lo,hi)=>Math.max(...group.map(g=>lo-g[a]),Math.min(...group.map(g=>hi-g[a]),d/k));
    press(e,{tap,
      lift:()=>{ v.hold=true; group.forEach(g=>g.el.classList.add('dragging')); },   // nothing re-fits while a desk is held
      move:(ev,dx,dy)=>{ const mx=lim(dx,v.kx,'x',Math.max(0,-v.ox/v.kx),(floor.clientWidth-v.ox)/v.kx-SEAT_W*.25), my=lim(dy,v.ky,'y',Math.max(0,-v.oy/v.ky),(floor.clientHeight-v.oy-14)/v.ky);
        group.forEach(g=>{ g.s.x=g.x+mx; g.s.y=g.y+my; put(g.el); }); lines(); },
      drop:(ev,off)=>{ v.hold=false; const out=!off&&group.some(({s})=>px(s)+SEAT_W*v.kx>floor.clientWidth||py(s)+SEAT_H*v.ky+14>floor.clientHeight);   // past the edge: the room grows to fit
        group.forEach(g=>{ g.el.classList.remove('dragging'); if(off){ g.s.x=g.x; g.s.y=g.y; put(g.el); } }); if(off) lines(); else{ st.note=null; save(); paintBar(); if(out){ layout(); showSeat(s); } } }});
  }
  /* drag across bare floor to choose several desks, then move them as one. A finger scrolls a big room instead,
     unless Move desks is on. Holding Shift adds to what's chosen. */
  floor.addEventListener('pointerdown',e=>{
    if(e.target.closest('.seat')||e.button>0||(e.pointerType==='touch'&&!st.move&&floor.classList.contains('big'))) return;
    const b=floor.getBoundingClientRect(), x0=e.clientX-b.left, y0=e.clientY-b.top, base=e.shiftKey?new Set(st.sel):new Set(); let box;
    press(e,{tap:()=>{ if(st.pick||st.sel.size||st.link){ st.pick=null; st.link=''; st.sel.clear(); render(); } },
      lift:()=>{ st.pick=null; st.link=''; box=document.createElement('div'); box.className='seat-lasso'; floor.append(box); },
      move:ev=>{ const b=floor.getBoundingClientRect(), x1=ev.clientX-b.left, y1=ev.clientY-b.top, l=Math.min(x0,x1), t=Math.min(y0,y1), w=Math.abs(x1-x0), h=Math.abs(y1-y0);
        Object.assign(box.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px'}); st.sel=new Set(base);
        SEATING.seats.forEach(s=>{ if(px(s)<l+w&&px(s)+SEAT_W*v.kx>l&&py(s)<t+h&&py(s)+SEAT_H*v.ky>t) st.sel.add(s.id); }); paintSel(); },
      drop:()=>{ box.remove(); render(); }});
  });
  const paintSel=()=>floor.querySelectorAll('.seat').forEach(el=>el.classList.toggle('sel',st.sel.has(+el.dataset.id)));

  /* ---- tapping works too: tap someone, then tap where they go ---- */
  function tapped(name,s){   // a name in the list (s is null) or a desk, which may be empty
    const p=st.pick;
    if(st.link){ if(name&&p&&name!==p.name){ addPair(st.link,p.name,name); st.link=''; st.pick=null; } else if(name) st.link=''; else return; change(); return; }
    if(p&&(s?p.id===s.id:p.id==null&&p.name===name)){ st.pick=null; render(); return; }   // the same one again puts it down
    if(p&&p.name&&s){ sit(p.name,p.id!=null?seat(p.id):null,s); return; }
    if(p&&!p.name&&name){ sit(name,s,seat(p.id)); return; }   // an empty desk first, then who sits there
    st.sel.clear(); st.pick={name:name||'',id:s?s.id:null}; render();
  }
  function takeDesks(ids){ SEATING.seats=SEATING.seats.filter(s=>!ids.has(s.id)); st.sel.clear(); st.pick=null; change(); layout(); }
  function makeSeat(s,k){
    const el=document.createElement('div'), n=s.student, flag=n&&!kids()&&isFlaggedAny(n), name=n||'Empty';
    el.className='seat'+(n?' filled':''); el.dataset.id=s.id; el.tabIndex=0; el.setAttribute('role','button'); el.style.setProperty('--k',k);
    el.setAttribute('aria-label',n?`${n}’s desk`:'Empty desk'); if(st.pick&&st.pick.id===s.id) el.classList.add('picked');
    el.innerHTML=`<span class="seat-grip" title="Drag to move the desk"></span><span class="seat-name">${esc(name)}</span>${flag?`<span class="seat-flag" title="Kept apart from ${esc(withWho(SEATING.apartPairs,n).join(', '))}">${I('seatFlag')}</span>`:''}<button class="seat-x" tabindex="-1" title="${n?'Take '+esc(n)+' out':'Remove this desk'}" aria-label="${n?'Take '+esc(n)+' out':'Remove this desk'}"></button>`;
    el.querySelector('.seat-x').onclick=ev=>{ ev.stopPropagation(); if(s.student){ s.student=''; st.pick=null; change(); } else takeDesks(new Set([s.id])); };
    el.addEventListener('pointerdown',e=>{ if(e.target.closest('.seat-x')) return; e.preventDefault(); el.focus({preventScroll:true});
      const tap=()=>{ if(st.move||e.shiftKey){ st.sel.has(s.id)?st.sel.delete(s.id):st.sel.add(s.id); st.pick=null; render(); } else tapped(s.student,s); };
      if(st.move||st.sel.has(s.id)||!s.student||e.target.closest('.seat-grip')) moveDesk(e,s,el,tap); else carry(e,s.student,s,el,tap); });
    el.addEventListener('keydown',e=>{ if(e.target===el&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); tapped(s.student,s); const again=elOf(s.id); again&&again.focus(); } });
    return el;
  }

  /* ---- side by side counts, in front or behind doesn't (seatsAdjacent) ---- */
  const buildAdj=S=>S.map((a,i)=>S.map((_,j)=>j).filter(j=>j!==i&&seatsAdjacent(a.x,a.y,S[j].x,S[j].y,SEAT_W,SEAT_H)));
  function check(){
    const S=SEATING.seats, adj=buildAdj(S), at={}, clash=[], kept=[], split=[]; S.forEach((s,i)=>{ if(s.student) at[low(s.student)]=i; });
    adj.forEach((a,i)=>a.forEach(j=>{ if(j>i&&has(SEATING.apartPairs,S[i].student,S[j].student)) clash.push([S[i],S[j]]); }));
    for(const [a,b] of SEATING.pairs){ const i=at[low(a)], j=at[low(b)]; if(i==null||j==null) continue; (adj[i].includes(j)?kept:split).push([S[i],S[j]]); }
    return {clash,kept,split};
  }
  function lines(){
    const {clash,kept,split}=check(), show=!kids(), hx=SEAT_W*v.kx/2, hy=SEAT_H*v.ky/2, bad=new Set(clash.flat().map(s=>s.id)), good=new Set(kept.flat().map(s=>s.id));
    const line=([a,b],c)=>`<line class="${c}" x1="${px(a)+hx}" y1="${py(a)+hy}" x2="${px(b)+hx}" y2="${py(b)+hy}"/>`;
    svg.innerHTML=show?kept.map(p=>line(p,'keep')).join('')+clash.map(p=>line(p,'bad')).join(''):'';
    floor.querySelectorAll('.seat').forEach(el=>{ const id=+el.dataset.id; el.classList.toggle('clash',show&&bad.has(id)); el.classList.toggle('linked',show&&good.has(id)&&!bad.has(id)); });
    const k=$('[data-kid]'); k.classList.toggle('has-clash',!show&&clash.length>0);   // a quiet dot only the teacher will notice
    k.title=show?'Hide the flags and links from the room. They still count.':clash.length?`Flags hidden. ${clash.length} pair${clash.length>1?'s':''} who should be apart ${clash.length>1?'are':'is'} side by side`:'Flags are hidden from the room';
    return {clash,split};
  }

  /* ---- what's in your hand takes the place of the buttons, so the room never changes size while you work.
     How the seating is going sits in the corner of the room. ---- */
  function paintBar(){
    const p=st.pick, {clash,split}=check(), s=x=>x===1?'':'s', b=(k,t,c='')=>`<button class="btn sm ${c}" data-do="${k}">${t}</button>`; let h='';
    if(st.sel.size) h=`<b>${st.sel.size} desk${st.sel.size>1?'s':''} chosen</b><span class="more">Drag one to move them all</span>${b('delete','Remove')}${b('off','Done')}`;
    else if(st.link) h=`<b>${st.link==='pairs'?'Who sits beside':'Who stays apart from'} ${esc(p.name)}?</b><span class="more">Tap their name</span>${b('off','Cancel')}`;
    else if(p&&p.name) h=`<b>${esc(p.name)}</b><span class="more">${SEATING.seats.length?'Tap a desk':''}</span>${kids()?'':b('pairs',`${I('seatLink')}Sit beside`)+b('apartPairs',`${I('seatFlag')}Keep apart`)}${p.id!=null?b('out','Take out'):''}${b('off','Cancel')}`;
    else if(p) h=`<b>Empty desk</b><span class="more">Tap a name to seat them here</span>${b('delete','Remove desk')}${b('off','Cancel')}`;
    else if(st.move) h=`<b>Moving desks</b><span class="more">Drag across the floor to choose several</span>${b('row',`${I('plus')}Row`)}${b('add',`${I('plus')}Desk`)}${b('done','Done','primary')}`;
    bar.innerHTML=h; root.classList.toggle('busy',!!h);
    say.innerHTML=st.note?`<span>${esc(st.note.say)}</span><button class="btn sm" data-do="back">${I('undo')}Put them back</button>`:kids()?'':(clash.length?`<b class="bad" data-warn title="These students should be kept apart but are side by side">${I('seatFlag')}${clash.length} pair${s(clash.length)} too close</b>`:'')+(split.length?`<b data-warn title="Linked students who aren’t side by side">${I('seatLink')}${split.length} link${s(split.length)} apart</b>`:'');
  }
  bar.onclick=say.onclick=e=>{ const b=e.target.closest('[data-do]'); if(!b) return; const k=b.dataset.do, p=st.pick;
    if(k==='pairs'||k==='apartPairs'){ st.link=k; render(); }
    else if(k==='out'){ seat(p.id).student=''; st.pick=null; change(); }
    else if(k==='delete') takeDesks(st.sel.size?new Set(st.sel):new Set([p.id]));
    else if(k==='row'||k==='add') $(`[data-${k}]`).click();
    else if(k==='done') $('[data-move]').click();
    else if(k==='back'){ SEATING.seats=JSON.parse(st.note.was); change(); layout(); }
    else{ st.pick=null; st.link=''; st.sel.clear(); render(); } };

  function makeChip(name){
    const c=document.createElement('button'); c.className='seat-chip'; const foes=withWho(SEATING.apartPairs,name), mates=withWho(SEATING.pairs,name);
    if(st.pick&&st.pick.id==null&&st.pick.name===name) c.classList.add('picked');
    c.innerHTML=`<span>${esc(name)}</span>${kids()?'':(mates.length?`<i class="on-link" title="Sits beside ${esc(mates.join(', '))}">${I('seatLink')}</i>`:'')+(foes.length?`<i class="on-flag" title="Kept apart from ${esc(foes.join(', '))}">${I('seatFlag')}</i>`:'')}`;
    c.addEventListener('pointerdown',e=>carry(e,name,null,c,null));
    c.onclick=()=>{ if(!c.classList.contains('lifting')) tapped(name,null); };
    return c;
  }
  function render(pop){
    const ids=new Set(SEATING.seats.map(s=>s.id)); [...st.sel].forEach(id=>{ if(!ids.has(id)) st.sel.delete(id); });
    if(st.pick&&(st.pick.id!=null?!ids.has(st.pick.id)||seat(st.pick.id).student!==st.pick.name:!STUDENTS.includes(st.pick.name))){ st.pick=null; st.link=''; }
    floor.querySelectorAll('.seat').forEach(s=>s.remove()); floor.classList.toggle('dealt',!!pop&&!still());
    const nth=[...SEATING.seats].sort((a,b)=>a.y-b.y||a.x-b.x);   // dealt out from the front
    SEATING.seats.forEach(s=>{ const el=makeSeat(s,nth.indexOf(s)); put(el); floor.append(el); }); paintSel();
    root.classList.toggle('moving',st.move); root.classList.toggle('picking',!!st.pick&&!!st.pick.name); $('[data-move]').setAttribute('aria-pressed',st.move);
    $('[data-kid]').innerHTML=`${I('seatHide')}${kids()?'Show flags':'Hide flags'}`;
    const none=!SEATING.seats.length; for(const k of ['move','empty','clear','rooms']) $(`[data-${k}]`).disabled=none; $('[data-fill]').disabled=!STUDENTS.length;
    const left=waiting(), at=poolEl.scrollLeft; poolEl.innerHTML=left.length?`<b>${left.length} to seat</b>`:''; poolEl.append(...left.map(makeChip)); poolEl.scrollLeft=at; poolEl.classList.toggle('none',!left.length);
    poolEl.dataset.say='Drop here to take them out'; paintBar(); lines(); paintStart();
  }

  /* ---- setting out the room ---- */
  function paintStart(){
    const none=!SEATING.seats.length, on=none||st.rooms; start.hidden=!on; root.classList.toggle('choosing',on); if(!on) return;
    if(!STUDENTS.length&&none){ start.replaceChildren(noClassYet('seating','No one to seat yet','Add your class once, then set out the room and seat everyone in one tap.')); return; }
    const n=STUDENTS.length||24;
    start.innerHTML=`<b>How is your room set out?</b><div class="seat-rooms">${Object.entries(ROOMS).map(([k,r])=>{ const P=r.at(k==='rows'?15:k==='pairs'?12:k==='tables'?16:13,k==='shoe'?5:k==='tables'?5:5), w=Math.max(...P.map(p=>p[0]))+SEAT_W-24, h=Math.max(...P.map(p=>p[1]))+SEAT_H-56;
      return `<button data-room="${k}"><svg viewBox="-4 -4 ${w+8} ${h+8}" aria-hidden="true">${P.map(p=>`<rect x="${p[0]-24}" y="${p[1]-56}" width="${SEAT_W}" height="${SEAT_H}" rx="9"/>`).join('')}</svg>${r.label}</button>`; }).join('')}</div>
      <p>${none?`You get ${n} desks, and you can move any of them. Or start bare with <b>Row</b> and <b>Desk</b>.`:'This sets the desks out again. Everyone who has a desk keeps one.'}</p>${none?'':'<button class="btn" data-keep>Keep my room</button>'}`;
    start.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>setRoom(b.dataset.room)); const k=start.querySelector('[data-keep]'); if(k) k.onclick=()=>{ st.rooms=false; render(); };
  }
  function setRoom(kind){
    const was=JSON.stringify(SEATING.seats), had=SEATING.seats.length, who=[...SEATING.seats].sort((a,b)=>a.y-b.y||a.x-b.x).map(s=>s.student).filter(Boolean), id=newId();
    SEATING.seats=ROOMS[kind].at(Math.max(STUDENTS.length||24,who.length),across()).map(([x,y],i)=>({id:id+i,x,y,student:who[i]||''}));
    st.rooms=false; st.pick=null; st.sel.clear(); st.note=had?{say:`Set out as ${ROOMS[kind].label.toLowerCase()}`,was}:null; save(); render(true); layout(); scroller.scrollTop=0;
  }
  function showSeat(s){ v.keep=s; const x=px(s), y=py(s); if(y+SEAT_H*v.ky+20>scroller.scrollTop+scroller.clientHeight||y<scroller.scrollTop) scroller.scrollTop=Math.max(0,y+SEAT_H*v.ky+20-scroller.clientHeight); if(x+SEAT_W*v.kx+12>scroller.scrollLeft+scroller.clientWidth||x<scroller.scrollLeft) scroller.scrollLeft=Math.max(0,x+SEAT_W*v.kx+12-scroller.clientWidth); }
  $('[data-add]').onclick=()=>{   // the first free spot, left to right, front to back
    const cols=Math.max(6,across()), S=SEATING.seats; let i=0,x,y; do{ x=24+(i%cols)*120; y=56+Math.floor(i/cols)*92; i++; }while(S.some(s=>Math.abs(s.x-x)<SEAT_W&&Math.abs(s.y-y)<SEAT_H));
    const s={id:newId(),x,y,student:''}; S.push(s); change(); layout(); showSeat(s); };
  $('[data-row]').onclick=()=>{ const S=SEATING.seats, y=S.length?Math.max(...S.map(s=>s.y))+92:56, id=newId(); for(let i=0;i<5;i++) S.push({id:id+i,x:24+i*120,y,student:''}); change(); layout(); showSeat(S[S.length-5]); };
  $('[data-fill]').onclick=()=>{
    if(!SEATING.seats.length) setRoom('rows');
    const seats=SEATING.seats, n=seats.length, adj=buildAdj(seats), o={n,adj,students:STUDENTS,apart:SEATING.apartPairs}, total=Object.values(SEATING.prefs).reduce((a,l)=>a+(Array.isArray(l)?l.filter(Boolean).length:0),0);
    const r=byPrefs()?seatingByPreference({...o,prefs:SEATING.prefs}):seatingAutoAssign({...o,pairs:SEATING.pairs});
    seats.forEach((s,i)=>{ s.student=r.assign[i]||''; }); st.pick=null; st.link=''; st.sel.clear(); st.rooms=false; st.note=null; save(); render(true); tone('chime');
    const {clash,split}=check(), c=seats.filter(s=>s.student).length, all=`Seated ${c} student${c===1?'':'s'}`;   // with flags hidden, the message says nothing about them either
    flash(kids()?all:clash.length?`${all}, but ${clash.length} pair${clash.length>1?'s':''} couldn’t be kept apart`:byPrefs()?(total?`${all}. ${r.satisfied} of ${total} choices are side by side`:`${all}. No choices added yet`):split.length?`${all}. ${split.length} linked pair${split.length>1?'s':''} couldn’t fit together`:SEATING.pairs.length?`${all}, with every linked pair together`:all);
  };
  $('[data-move]').onclick=()=>{ st.move=!st.move; st.pick=null; st.link=''; st.sel.clear(); render(); };
  $('[data-kid]').onclick=()=>{ SETTINGS.seatKidMode=!SETTINGS.seatKidMode; if(kids()) st.link=''; saveSettings(); render(); refreshOpen(['groups']); };
  $('[data-rooms]').onclick=()=>{ st.rooms=!st.rooms; render(); };
  $('[data-empty]').onclick=()=>{ const was=JSON.stringify(SEATING.seats); if(!SEATING.seats.some(s=>s.student)) return; SEATING.seats.forEach(s=>{ s.student=''; }); st.pick=null; save(); st.note={say:'Every desk is empty',was}; render(); };
  $('[data-clear]').onclick=()=>{ const was=JSON.stringify(SEATING.seats); SEATING.seats=[]; st.pick=null; st.move=false; save(); st.note={say:'The desks are gone',was}; render(); layout(); };
  $('[data-who]').onclick=()=>openWho();

  /* ---- who sits with who: links and flags, or each student's own ranked choices ---- */
  function openWho(){
    const ov=document.createElement('div'); ov.className='modal-overlay seat-who'; let pick=null, kind='';
    ov.innerHTML=`<div class="modal"><div class="modal-head">Who sits with who<button class="x" data-close aria-label="Close" style="margin-left:auto"></button></div>
      <div class="modal-body"><div class="seg" data-seatmode><button data-sm="links">You decide</button><button data-sm="prefs">They choose</button></div><p class="seat-whohelp" data-help role="status"></p><div class="seat-wholist" data-list></div></div>
      <div class="modal-foot"><button class="btn primary" data-close>Done</button></div></div>`;
    layer().append(ov); const q=s=>ov.querySelector(s), list=q('[data-list]'), shut=()=>{ ov.remove(); render(); };
    function draw(){
      const prefs=byPrefs(), top=list.scrollTop; ov.querySelectorAll('[data-sm]').forEach(b=>b.classList.toggle('on',(b.dataset.sm==='prefs')===prefs));
      q('[data-help]').innerHTML=pick?`<b>${kind==='pairs'?'Who sits beside':'Who stays apart from'} ${esc(pick)}?</b> Tap their name. <button class="btn sm" data-stop>Cancel</button>`:prefs?'Each student names up to three classmates. A first choice counts most. Keeping apart always wins.':'<b>Seat everyone</b> puts linked pairs side by side and keeps flagged pairs apart. Groups follow this too.';
      const stop=q('[data-stop]'); if(stop) stop.onclick=()=>{ pick=null; draw(); };
      if(!STUDENTS.length){ list.innerHTML='<p>Add your class first, then come back here.</p>'; return; }
      list.innerHTML=studentList().map(n=>{ const N=esc(n), foes=withWho(SEATING.apartPairs,n), mates=withWho(SEATING.pairs,n), c=SEATING.prefs[low(n)]||[];
        if(prefs) return `<div class="seat-whorow pref" data-n="${N}"><span class="nm">${N}</span>${[0,1,2].map(i=>`<select class="field" data-r="${i}" aria-label="${N}: choice ${i+1}"><option value="">${['First','Second','Third'][i]}</option>${STUDENTS.filter(s=>s!==n).map(s=>`<option value="${esc(s)}"${c[i]===s?' selected':''}>${esc(s)}</option>`).join('')}</select>`).join('')}</div>`;
        const tag=(k,m)=>`<button class="seat-tag ${k==='pairs'?'on-link':'on-flag'}" data-un="${k}" data-m="${esc(m)}" title="Remove this" aria-label="${k==='pairs'?'Stop linking':'Stop keeping apart'} ${N} and ${esc(m)}">${I(k==='pairs'?'seatLink':'seatFlag')}${esc(m)}${I('x')}</button>`;
        return `<div class="seat-whorow${pick===n?' picked':''}" data-n="${N}"><button class="nm" data-name ${pick&&pick!==n?'':'tabindex="-1"'}>${N}</button><span class="tags">${mates.map(m=>tag('pairs',m)).join('')}${foes.map(m=>tag('apartPairs',m)).join('')}</span>${pick?'':`<button class="btn sm" data-k="pairs">${I('seatLink')}Beside</button><button class="btn sm" data-k="apartPairs">${I('seatFlag')}Apart</button>`}</div>`; }).join('');
      list.classList.toggle('choosing',!!pick); list.scrollTop=top;
    }
    list.onclick=e=>{ const row=e.target.closest('[data-n]'), b=e.target.closest('button'); if(!row||byPrefs()) return; const n=row.dataset.n;
      if(b&&b.dataset.un) dropPair(b.dataset.un,n,b.dataset.m); else if(b&&b.dataset.k){ pick=n; kind=b.dataset.k; } else if(pick){ if(pick!==n) addPair(kind,pick,n); pick=null; } else return; draw(); };
    list.onchange=e=>{ const row=e.target.closest('[data-n]'); if(!row||e.target.dataset.r===undefined) return; const seen=new Set();   // no one can be chosen twice by the same student
      const c=[0,1,2].map(i=>row.querySelector(`[data-r="${i}"]`).value).map(x=>{ if(!x||seen.has(low(x))) return ''; seen.add(low(x)); return x; }), k=low(row.dataset.n);
      if(c.some(Boolean)) SEATING.prefs[k]=c; else delete SEATING.prefs[k]; save(); [0,1,2].forEach(i=>{ row.querySelector(`[data-r="${i}"]`).value=c[i]; }); };
    ov.querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{ SETTINGS.seatMode=b.dataset.sm; saveSettings(); pick=null; draw(); });
    ov.querySelectorAll('[data-close]').forEach(b=>b.onclick=shut); ov.addEventListener('mousedown',e=>{ if(e.target===ov) shut(); }); ov.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.stopPropagation(); shut(); } });
    draw(); q('.modal-foot .btn').focus();
  }
  win.moreMenu=()=>hiddenRows(body,[['[data-row]','plus','Add a row of desks'],['[data-add]','plus','Add a desk'],['[data-who]','seatLink','Who sits with who'],['[data-move]','tidy','Move desks'],['[data-kid]','seatHide',kids()?'Show flags':'Hide flags'],['[data-rooms]','grid','Room layouts'],['[data-empty]','groups','Empty every desk'],['[data-clear]','trash','Remove every desk']]);
  watchFit(root,layout); const ro=new ResizeObserver(()=>{ if(scroller.isConnected){ layout(); if(v.keep&&SEATING.seats.includes(v.keep)) showSeat(v.keep); } else ro.disconnect(); }); ro.observe(scroller);
  ['pointerdown','wheel'].forEach(t=>scroller.addEventListener(t,()=>{ v.keep=null; },{passive:true}));   // until then, a desk just added stays in view
  render(); layout();
}

GUIDES.seating = {
  what:'Set out your room, then seat the class in one tap.',
  how:[
    'Choose a room to start with, or add desks with <b>Row</b> and <b>Desk</b>. Press <b>Move desks</b> to drag them where they really are. Drag across the floor to choose several and move them together.',
    '<b>Seat everyone</b> fills the desks. Drag a name onto another desk to swap, or down to the list to take them out. Tapping works too: tap a name, then tap a desk.',
    '<b>Who sits with who</b> links students who work well together and flags pairs to keep apart. You can also tap a name and choose <b>Sit beside</b> or <b>Keep apart</b>.',
    'Rather let them choose? In <b>Who sits with who</b>, pick <b>They choose</b> and add up to three choices each. Keeping apart always wins.',
    'Only students <b>side by side</b> count as together. Sitting behind someone doesn’t.'
  ],
  tip:'Showing the room to the class? <b>Hide flags</b> takes the flags and links off the screen. They still count when you seat everyone.',
  coach:'Press <b>Seat everyone</b>, then drag a <b>name</b> to another desk to swap. <b>Move desks</b> lets you drag the desks.'
};
