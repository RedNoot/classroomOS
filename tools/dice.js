/* ============================================================
   APP: DICE
   Paper dice as big as the tray allows, and the sum written out underneath.
   ============================================================ */
const DICE_PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
/* a six-sided die has dots; the others are the shape of their real face, with a number */
function diceFace(v, sides){
  const set=new Set(DICE_PIPS[v]||[]);
  return `<div class="die ${sides===6?'d6':'dn s'+sides}" role="img" aria-label="${v}">${sides===6?Array.from({length:9},(_,i)=>`<span class="pip ${set.has(i)?'on':''}"></span>`).join(''):`<b>${v}</b>`}</div>`;
}
function buildDice(body, win){
  body.dataset.nofit='1';
  Store.get('dice',{count:2,sides:6}).then(d=>{ if(win.isConnected) init(d.count||2, d.sides||6); });
  function init(count, sides){
    let rolling=0, vals=win.dice&&win.dice.length===count&&win.diceSides===sides?win.dice:null;   // the last roll is still there after a redraw
    const KINDS=[4,6,8,10,12,20];
    body.innerHTML=`<div class="dice">
        <button class="dice-tray" data-tray aria-label="Roll the dice"></button>
        <p class="dice-sum" data-total role="status"></p>
        <div class="row dice-foot" data-strip>
          <div class="dice-count"><button class="btn sm" data-minus aria-label="One less">${I('min')}</button><b data-count></b><button class="btn sm" data-plus aria-label="One more">${I('plus')}</button></div>
          <button class="btn primary" data-roll>Roll</button>
          <div class="seg dice-kinds" data-sides data-drop="1">${KINDS.map(s=>`<button data-s="${s}" aria-label="${s} sides"><i class="s${s}"></i>${s}</button>`).join('')}</div>
        </div></div>`;
    const $=s=>body.querySelector(s), root=$('.dice'), tray=$('[data-tray]'), total=$('[data-total]');
    const save=()=>Store.set('dice',{count,sides}), roll=()=>Array.from({length:count},()=>1+Math.floor(Math.random()*sides));
    const lay=()=>{ if(!tray.clientHeight) return; const g=Math.max(10,tray.clientWidth*.03), {cols,size}=bestCols(count,tray.clientWidth-24,tray.clientHeight-24,1,g);
      tray.style.setProperty('--cols',cols); tray.style.setProperty('--gap',g+'px'); tray.style.setProperty('--d',Math.floor(size*.94)+'px'); };
    function show(v){ [...tray.children].length===v.length&&tray.dataset.s==sides?[...tray.children].forEach((h,i)=>h.innerHTML=diceFace(v[i],sides)):tray.innerHTML=v.map((n,i)=>`<span class="die-hold" style="--i:${i}">${diceFace(n,sides)}</span>`).join(''); tray.dataset.s=sides; }
    function sum(v){
      if(!v){ total.innerHTML=''; total.append('Tap the dice to roll'); total.className='dice-sum wait'; return; }
      const s=v.reduce((a,b)=>a+b,0); total.className='dice-sum'+(v.length>4?' many':''); total.innerHTML=(v.length>1?`<span>${v.join(' + ')} =</span> `:'')+`<b>${s}</b>`; total.style.setProperty('--n',total.textContent.length);
    }
    function settings(fresh){
      $('[data-count]').innerHTML=`${count}<small> ${count===1?'die':'dice'}</small>`; $('[data-minus]').disabled=count<=1; $('[data-plus]').disabled=count>=8;
      root.querySelectorAll('[data-s]').forEach(b=>{ b.classList.toggle('on',+b.dataset.s===sides); b.setAttribute('aria-pressed',+b.dataset.s===sides); });
      if(fresh){ clearInterval(rolling); rolling=0; tray.classList.remove('rolling'); vals=win.dice=null; save(); }
      show(vals||Array.from({length:count},(_,i)=>sides===6?[5,3,6,2,4,1,5,3][i]:sides)); sum(vals); lay();
    }
    function go(){
      if(rolling) return;
      const land=roll(), end=()=>{ clearInterval(rolling); rolling=0; tray.classList.remove('rolling'); if(!root.isConnected) return; vals=win.dice=land; win.diceSides=sides; show(land); sum(land); tone('blip'); };
      if(still()) return end();
      total.textContent=''; tray.classList.remove('rolling'); void tray.offsetWidth; tray.classList.add('rolling');
      let n=0; rolling=setInterval(()=>{ if(!root.isConnected){ clearInterval(rolling); return; } if(++n>10) return end(); show(roll()); },65);
    }
    $('[data-minus]').onclick=()=>{ count=Math.max(1,count-1); settings(true); };
    $('[data-plus]').onclick=()=>{ count=Math.min(8,count+1); settings(true); };
    root.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ sides=+b.dataset.s; settings(true); });
    tray.onclick=$('[data-roll]').onclick=go;
    win.moreMenu=()=>{
      const el=hiddenRows(body,[['[data-minus]','min','One less'],['[data-plus]','plus','One more'],...KINDS.map(s=>[`[data-s="${s}"]`,'dice',s+' sides'])]); return el; };
    settings(); new ResizeObserver(lay).observe(tray);
  }
}

GUIDES.dice = {
  what:'Up to eight dice, with the adding-up shown underneath.',
  how:[
    'Tap the dice, or press <b>Roll</b>.',
    'Use the minus and plus for how many, and pick how many sides they have: 4, 6, 8, 10, 12 or 20.'
  ],
  tip:'Cover the bottom of the window with another tool and ask the class for the total first.'
};
