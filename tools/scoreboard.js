/* ============================================================
   APP: SCOREBOARD
   ============================================================ */
const SCORE_COLORS=['#3a8dde','#27ae60','#f1a23b','#e2574c','#8e6cef','#16b5b5','#e85aa0','#6aa84f'];
function buildScoreboard(body){
  if(!SCOREBOARD.length){
    SCOREBOARD=[{id:1,name:'Red',score:0,color:'#e2574c'},{id:2,name:'Blue',score:0,color:'#3a8dde'}];
    Store.set('scoreboard',SCOREBOARD);
  }
  const save=()=>Store.set('scoreboard',SCOREBOARD);
  function render(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:8px">
        <div class="sb-wrap" data-wrap></div>
        <div class="row" style="align-items:center">
          <button class="btn sm" data-add>＋ Team</button>
          <button class="btn sm" data-reset>Reset</button>
          <span class="hint" style="flex:1;text-align:right">Tap a team to score · − to undo</span>
        </div>
      </div>`;
    const wrap=body.querySelector('[data-wrap]');
    function refresh(){
      const max=Math.max(...SCOREBOARD.map(t=>t.score));
      const tied=SCOREBOARD.filter(t=>t.score===max).length===SCOREBOARD.length;
      [...wrap.children].forEach((panel,i)=>{ const t=SCOREBOARD[i]; if(!t)return;
        panel.querySelector('.sb-score').textContent=t.score;
        panel.classList.toggle('leading', t.score===max && max>0 && !tied);
      });
    }
    SCOREBOARD.forEach(t=>{
      const panel=document.createElement('div'); panel.className='sb-panel'; panel.style.background=t.color;
      panel.innerHTML=`<span class="sb-crown">👑</span>
        <input class="sb-name" value="${esc(t.name)}" placeholder="Team">
        <div class="sb-score">${t.score}</div>
        <div class="sb-ctrls">
          <button class="sb-minus" title="Undo">−</button>
          ${SCOREBOARD.length>2?'<button class="sb-remove" title="Remove team">✕</button>':''}
        </div>`;
      panel.onclick=()=>{ t.score++; save(); refresh(); panel.classList.remove('pulse'); void panel.offsetWidth; panel.classList.add('pulse'); tone('blip'); };
      const nm=panel.querySelector('.sb-name');
      nm.onclick=e=>e.stopPropagation(); nm.onmousedown=e=>e.stopPropagation();
      nm.oninput=e=>{ t.name=e.target.value; save(); };
      panel.querySelector('.sb-minus').onclick=e=>{ e.stopPropagation(); t.score=Math.max(0,t.score-1); save(); refresh(); };
      const rm=panel.querySelector('.sb-remove'); if(rm) rm.onclick=e=>{ e.stopPropagation(); SCOREBOARD=SCOREBOARD.filter(x=>x.id!==t.id); save(); render(); };
      wrap.appendChild(panel);
    });
    refresh();
    body.querySelector('[data-add]').onclick=()=>{ SCOREBOARD.push({id:Date.now(),name:'Team '+(SCOREBOARD.length+1),score:0,color:SCORE_COLORS[SCOREBOARD.length%SCORE_COLORS.length]}); save(); render(); };
    body.querySelector('[data-reset]').onclick=()=>{ SCOREBOARD.forEach(t=>t.score=0); save(); render(); };
  }
  render();
}
