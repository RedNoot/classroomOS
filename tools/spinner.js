/* ============================================================
   APP: SPINNER
   The chocolate wheel from the school fete: pegs round the rim and a flapper that clicks past them.
   ============================================================ */
function drawFeteWheel(canvas, items){
  const x=canvas.getContext('2d'), S=canvas.width=canvas.height=1100, r=S/2, N=items.length||1, ang=2*Math.PI/N, rim=r-46;
  const css=getComputedStyle(canvas), v=n=>css.getPropertyValue(n).trim(), cols=['--pink','--yellow','--blue','--green','--orange','--violet','--teal','--coral'].map(v), ink=v('--onc'), font=css.fontFamily;
  const disc=(R,c)=>{ x.beginPath(); x.arc(r,r,R,0,7); x.fillStyle=c; x.fill(); };
  disc(r-2,ink);
  if(!items.length) disc(rim,v('--line'));
  items.forEach((it,i)=>{
    const a=i*ang-Math.PI/2; x.beginPath(); x.moveTo(r,r); x.arc(r,r,rim,a,a+ang); x.closePath(); x.fillStyle=cols[(i===N-1&&N>1&&N%8===1)?3:i%8]; x.fill();
    x.save(); x.translate(r,r); x.rotate(a+ang/2);
    let t=String(it), f=Math.min(120,N<3?120:rim*ang*.62); const room=rim-130, wide=()=>{ x.font=`800 ${f}px ${font}`; return x.measureText(t).width; };
    if(wide()>room){ f=Math.max(30,f*room/wide()); while(t.length>4&&wide()>room+4) t=t.slice(0,-2)+'…'; }
    x.fillStyle=ink; x.textAlign='right'; x.textBaseline='middle'; x.fillText(t,rim-26,f*.04); x.restore();
  });
  // a peg between every two slices, and more in between when there are only a few
  const pegs=N*Math.max(1,Math.round(24/N)); for(let i=0;i<pegs;i++){ const a=i*2*Math.PI/pegs-Math.PI/2; x.beginPath(); x.arc(r+Math.cos(a)*(r-24),r+Math.sin(a)*(r-24),12,0,7); x.fillStyle=v('--yellow'); x.fill(); }
  disc(74,ink); disc(50,v('--yellow')); return pegs;
}
function buildSpinner(body, win){
  body.dataset.nofit='1';
  body.innerHTML=`<div class="spinner">
      <div class="spin-main"><div class="spin-pair">
        <button class="spin-wheel" data-tap aria-label="Spin the wheel"><i class="spin-flap" data-flap></i><canvas class="wheel" data-wheel></canvas></button>
        <b class="spin-got" data-result role="status"></b></div></div>
      <div class="spin-edit" data-editor hidden><label for="sp-${win.dataset.key}">What goes on the wheel? One on each line, or commas between.</label>
        <textarea class="field" id="sp-${win.dataset.key}" data-entries placeholder="Red&#10;Blue&#10;Green"></textarea>
        <div class="row"><button class="btn primary" data-save>Save</button><button class="btn" data-cancel>Cancel</button></div></div>
      <div class="row spin-foot"><button class="btn primary" data-spin>Spin</button><button class="btn" data-edit>${I('pencil')}Edit list</button></div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.spinner'), cv=$('[data-wheel]'), res=$('[data-result]'), flap=$('[data-flap]'), ed=$('[data-editor]'), ta=$('[data-entries]'), btn=$('[data-spin]');
  let busy=false, pegs=1;
  // --w: how wide the longest word is, in letter heights (measured small, where this font is widest), so the answer is as big as it can be without splitting a word
  const pen=document.createElement('canvas').getContext('2d');
  const wordWidth=t=>{ pen.font='800 20px '+getComputedStyle(res).fontFamily; return Math.max(1,...t.split(/\s+/).map(w=>pen.measureText(w).width/20)); };
  const say=t=>{ res.textContent=t; res.style.setProperty('--n',Math.max(5,t.length)); res.style.setProperty('--w',wordWidth(t).toFixed(2)); root.classList.toggle('won',!!t); };
  function render(){ pegs=drawFeteWheel(cv,SPINNER); btn.disabled=!SPINNER.length; }
  function edit(on){ ed.hidden=!on; root.classList.toggle('editing',on); if(on){ ta.value=SPINNER.join('\n'); ta.focus({preventScroll:true}); } }
  // the flapper is knocked by each peg that goes past, read from where the wheel really is
  function clack(){
    if(!busy||!root.isConnected||still()){ flap.style.transform=''; return; }
    const m=new DOMMatrix(getComputedStyle(cv).transform), a=(Math.atan2(m.b,m.a)*180/Math.PI+360)%360, part=(a%(360/pegs))/(360/pegs);
    flap.style.transform=`rotate(${-24*Math.max(0,1-part*1.6)}deg)`; requestAnimationFrame(clack);
  }
  function go(){
    if(busy||!SPINNER.length) return;
    busy=true; btn.disabled=true; say(''); const list=[...SPINNER];
    cv.style.transition='none'; cv.style.transform=`rotate(${(parseFloat((cv.style.transform.match(/-?[\d.]+/)||[0])[0])||0)%360}deg)`; void cv.offsetWidth;   // start from where it stopped
    spinWheel(cv,list,w=>{ busy=false; if(!root.isConnected) return; btn.disabled=false; say(w); tone('chime'); party($('[data-tap]')); });
    requestAnimationFrame(clack);
  }
  btn.onclick=$('[data-tap]').onclick=go;
  $('[data-edit]').onclick=()=>{ if(!busy) edit(ed.hidden); }; $('[data-cancel]').onclick=()=>edit(false);
  $('[data-save]').onclick=()=>{ SPINNER=parseCSV(ta.value); Store.set('spinner',SPINNER); cv.style.transform=''; say(''); render(); edit(false); };
  win.moreMenu=()=>hiddenRows(body,[['[data-edit]','pencil','Edit list']]);
  render(); document.fonts?.ready.then(()=>{ if(root.isConnected) render(); }); if(!SPINNER.length) edit(true);
}

GUIDES.spinner = {
  what:'A wheel for anything you want left to chance: teams, topics, brain breaks, who chooses.',
  how:[
    '<b>Edit list</b> puts your own words on the wheel.',
    'Tap the wheel, or press <b>Spin</b>. The answer comes up big.'
  ],
  tip:'To pick a student, use the Name picker: it has your class in it already and gives everyone a turn.'
};
