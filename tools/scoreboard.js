/* ============================================================
   APP: SCOREBOARD
   The flip cards from the gym: tap a team's side and its card flips over.
   ============================================================ */
const SCORE_COLORS=['#3a8dde','#27ae60','#f1a23b','#e2574c','#8e6cef','#16b5b5','#e85aa0','#6aa84f'];
/* How many columns make n boxes biggest in this space, if each looks best at `shape` (width ÷ height)? Dice uses it too. */
function bestCols(n, w, h, shape, gap){
  let best=1, size=0;
  for(let c=1;c<=n;c++){ const r=Math.ceil(n/c), W=(w-gap*(c-1))/c, H=(h-gap*(r-1))/r, s=Math.min(W/shape,H); if(s>size+.5){ size=s; best=c; } }
  return { cols:best, rows:Math.ceil(n/best), size };
}
function buildScoreboard(body, win){
  body.dataset.nofit='1';
  if(!SCOREBOARD.length){
    SCOREBOARD=[{id:1,name:'Red',score:0,color:'#e2574c'},{id:2,name:'Blue',score:0,color:'#3a8dde'}];
    Store.set('scoreboard',SCOREBOARD);
  }
  let back=null;       // the scores "Reset" cleared (or the team just removed), until something else changes
  const save=()=>Store.set('scoreboard',SCOREBOARD);
  const card=n=>`<b>${n}</b>`;
  function render(){
    body.innerHTML=`<div class="sb">
        <div class="sb-wrap" data-wrap></div>
        <div class="row sb-foot"><button class="btn" data-add>${I('plus')}Team</button><button class="btn" data-reset></button><span class="sb-tip">Tap a team to give it a point</span></div>
      </div>`;
    const wrap=body.querySelector('[data-wrap]'), reset=body.querySelector('[data-reset]');
    const lay=()=>{ if(wrap.clientHeight){ const n=SCOREBOARD.length; wrap.style.setProperty('--cols',Math.max(1,Math.min(bestCols(n,wrap.clientWidth,wrap.clientHeight,1.05,10).cols,Math.floor((wrap.clientWidth+10)/145)))); } };
    function refresh(){
      const max=Math.max(...SCOREBOARD.map(t=>t.score)), tied=SCOREBOARD.filter(t=>t.score===max).length===SCOREBOARD.length;
      [...wrap.children].forEach((p,i)=>{ const t=SCOREBOARD[i]; if(!t) return;
        p.classList.toggle('leading', t.score===max && max>0 && !tied); p.querySelector('.sb-minus').disabled=!t.score;
        p.querySelector('.sb-hit').setAttribute('aria-label',`${t.name||'Team'}: ${t.score}. Add a point`); });
      reset.innerHTML=back?I('undo')+'Put back':I('again')+'Reset'; reset.disabled=!back&&!SCOREBOARD.some(t=>t.score);
    }
    function flip(p, from, to){
      const s=p.querySelector('.sb-score'); s.style.setProperty('--n',String(to).length); s.dataset.now=to;
      if(still()||from===to){ s.innerHTML=card(to); return; }
      // the top half of the old card falls and shows the new one behind it
      s.innerHTML=`<span class="sb-half top">${card(to)}</span><span class="sb-half low">${card(from)}</span><span class="sb-half top fall">${card(from)}</span><span class="sb-half low land">${card(to)}</span>`;
      clearTimeout(s.t); s.t=setTimeout(()=>{ s.innerHTML=card(to); },430);
    }
    SCOREBOARD.forEach((t,i)=>{
      const p=document.createElement('div'); p.className='sb-panel'; p.style.setProperty('--team',t.color);
      p.innerHTML=`<button class="sb-hit"></button><div class="sb-in">
        <input class="sb-name" value="${esc(t.name)}" placeholder="Team" aria-label="Team name" maxlength="40" spellcheck="false">
        <div class="sb-flip"><i></i><i></i><div class="sb-score"></div><span class="sb-crown">${I('scoreboard')}<u>Leading</u></span></div>
        <div class="sb-ctrls"><button class="sb-minus" title="Take a point off" aria-label="Take a point off">${I('min')}</button>${SCOREBOARD.length>2?`<button class="sb-remove" title="Remove this team" aria-label="Remove this team">${I('x')}</button>`:''}</div></div>`;
      flip(p,t.score,t.score);
      const add=d=>{ const was=t.score; t.score=Math.max(0,was+d); if(t.score===was) return; back=null; save(); refresh(); flip(p,was,t.score); };
      p.querySelector('.sb-hit').onclick=()=>{ add(1); tone('blip'); p.classList.remove('pulse'); void p.offsetWidth; p.classList.add('pulse'); };
      p.querySelector('.sb-minus').onclick=()=>add(-1);
      const nm=p.querySelector('.sb-name'), pen=document.createElement('canvas').getContext('2d');
      // how long the name really is: WOMBATS needs more room than Lillies
      const size=()=>{ const cs=getComputedStyle(body); pen.font='800 100px '+cs.fontFamily; nm.style.setProperty('--n',Math.max(5,(pen.measureText(nm.value).width/100+.7)/.58/(parseFloat(cs.getPropertyValue('--wide'))||1)).toFixed(2)); }; size();
      nm.oninput=()=>{ t.name=nm.value; back=null; size(); save(); }; nm.onkeydown=e=>{ if(e.key==='Enter') nm.blur(); };
      const rm=p.querySelector('.sb-remove'); if(rm) rm.onclick=()=>{ back=SCOREBOARD; SCOREBOARD=SCOREBOARD.filter(x=>x!==t); save(); render(); };
      wrap.append(p);
    });
    body.querySelector('[data-add]').onclick=()=>{ back=null; SCOREBOARD.push({id:Date.now(),name:'Team '+(SCOREBOARD.length+1),score:0,color:SCORE_COLORS[SCOREBOARD.length%SCORE_COLORS.length]}); save(); render(); wrapEnd(); };
    const wrapEnd=()=>{ const w=body.querySelector('[data-wrap]'); w.scrollTop=w.scrollHeight; };
    reset.onclick=()=>{ if(back){ SCOREBOARD=back; back=null; }else{ back=SCOREBOARD.map(t=>({...t})); SCOREBOARD.forEach(t=>t.score=0); } save(); render(); };
    refresh(); lay(); new ResizeObserver(lay).observe(wrap);
  }
  win.moreMenu=()=>hiddenRows(body,[['[data-add]','plus','Add a team'],['[data-reset]',back?'undo':'again',back?'Put back':'Reset scores']]);
  render();
}

GUIDES.scoreboard = {
  what:'Flip-card scores for games and quizzes.',
  how:[
    '<b>Tap a team’s side</b> to give it a point. The minus takes one off.',
    'Tap a team’s name to change it, and add as many teams as you need.',
    '<b>Reset</b> puts every score back to 0. Pressed it by mistake? The same button puts the scores back.'
  ],
  tip:'For the gym, open the three dots and choose Full screen.'
};
