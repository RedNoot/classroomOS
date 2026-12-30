/* ============================================================
   APP: DICE
   ============================================================ */
const DICE_PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function diceFace(v, sides){
  if(sides===6){ const set=new Set(DICE_PIPS[v]||[]);
    return `<div class="die d6">`+Array.from({length:9},(_,i)=>`<span class="pip ${set.has(i)?'on':''}"></span>`).join('')+`</div>`; }
  return `<div class="die dn">${v}</div>`;
}
function buildDice(body){
  let count=2, sides=6, rolling=false;
  Store.get('dice',{count:2,sides:6}).then(d=>{ count=d.count||2; sides=d.sides||6; init(); });
  function init(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:12px">
        <div class="row" style="justify-content:center;gap:12px">
          <div class="row" style="gap:4px"><span class="muted">Dice</span>
            <button class="btn sm" data-minus>−</button><span class="pill" data-count>${count}</span><button class="btn sm" data-plus>＋</button></div>
          <select class="field" data-sides style="width:auto">
            ${[6,4,8,10,12,20].map(s=>`<option value="${s}" ${s===sides?'selected':''}>D${s}</option>`).join('')}
          </select>
        </div>
        <div class="dice-tray" data-tray></div>
        <div class="center-col" style="height:auto;gap:2px">
          <div class="big-num" data-total style="font-size:38px">—</div><div class="muted">total</div>
        </div>
        <button class="btn primary" data-roll>🎲 Roll</button>
      </div>`;
    const tray=body.querySelector('[data-tray]'), total=body.querySelector('[data-total]'), cnt=body.querySelector('[data-count]');
    const save=()=>Store.set('dice',{count,sides});
    function show(vals){ tray.innerHTML=vals.map(v=>diceFace(v,sides)).join(''); }
    show(Array.from({length:count},()=>1));
    body.querySelector('[data-minus]').onclick=()=>{ count=Math.max(1,count-1); cnt.textContent=count; save(); show(Array.from({length:count},()=>1)); total.textContent='—'; };
    body.querySelector('[data-plus]').onclick=()=>{ count=Math.min(8,count+1); cnt.textContent=count; save(); show(Array.from({length:count},()=>1)); total.textContent='—'; };
    body.querySelector('[data-sides]').onchange=e=>{ sides=+e.target.value; save(); show(Array.from({length:count},()=>1)); total.textContent='—'; };
    body.querySelector('[data-roll]').onclick=()=>{
      if(rolling)return; rolling=true; let ticks=0;
      const iv=setInterval(()=>{
        const vals=Array.from({length:count},()=>1+Math.floor(Math.random()*sides));
        show(vals);
        if(++ticks>11){ clearInterval(iv); rolling=false; total.textContent=vals.reduce((a,b)=>a+b,0); tone('blip'); }
      },55);
    };
  }
}
