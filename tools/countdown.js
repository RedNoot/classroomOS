/* ============================================================
   APP: EVENT COUNTDOWN
   A tear-off calendar with a paper chain under it: one link for each day to go, and one comes off every morning.
   ============================================================ */
let countdownCheered='';     // the event that has already had its confetti, so a redraw doesn't throw it again
function buildCountdown(body, win){
  body.dataset.nofit='1';
  body.innerHTML=`<div class="cd"><div class="cd-main" data-main></div>
      <form class="cd-form" data-form hidden novalidate>
        <label><span>What are you looking forward to?</span><input class="field" data-label maxlength="80" placeholder="Such as: zoo excursion"></label>
        <label><span>When is it?</span><input type="date" class="field" data-date></label>
        <div class="row"><button class="btn primary">Start counting</button><button type="button" class="btn" data-cancel>Cancel</button></div></form></div>`;
  const $=q=>body.querySelector(q), root=$('.cd'), main=$('[data-main]'), form=$('[data-form]'), lab=$('[data-label]'), dt=$('[data-date]');
  let d={label:'',date:''}, shown='', firstTime=true;
  const whole=v=>/^[12]\d{3}-\d\d-\d\d$/.test(v||'');            // a year that's half typed is 0002, 0020…
  const midnight0=()=>{ const t=new Date(); t.setHours(0,0,0,0); return t; };
  const spell=n=>{ const w=Math.floor(n/7), r=n%7; return n<14?'':`${w} weeks${r?` and ${r} day${r>1?'s':''}`:''}`; };
  function edit(on){ form.hidden=!on; main.hidden=on; $('[data-cancel]').hidden=!whole(d.date); form.querySelector('.primary').textContent=whole(d.date)?'Save':'Start counting';
    if(on){ lab.value=win.cdDraft?.label??d.label; dt.value=win.cdDraft?.date??d.date; check(); if(!isPhone()) lab.focus({preventScroll:true}); } else win.cdDraft=null; }
  function check(){ win.cdDraft={label:lab.value,date:dt.value}; form.querySelector('.primary').disabled=!whole(dt.value); }
  function draw(){
    if(!whole(d.date)) return edit(true);
    const target=new Date(d.date+'T00:00:00'), n=Math.round((target-midnight0())/864e5), name=d.label.trim(), key=[d.date,name,n].join();
    if(key===shown) return; shown=key;
    const when=target.toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long'}), big=n?String(Math.abs(n)):'Today';
    // one row hangs like a real chain; more than 20 links make two rows. --x runs -1 to 1 along the row and sets how far each link sags
    const rows=n>0&&n<=40?n>20?[Math.ceil(n/2),Math.floor(n/2)]:[n]:[], most=(rows[0]||0)+(rows.length===1&&!still()?1:0);
    const links=rows.map((c,r)=>`<span>${Array.from({length:c},(_,i)=>`<i style="--x:${c>1?(i/(c-1)*2-1).toFixed(3):0};--k:var(--${['timer','names','groups','queue','noise'][(i+r*rows[0])%5]})"></i>`).join('')}${firstTime&&!still()&&r===rows.length-1?'<i class="off" style="--x:1;--k:var(--countdown)"></i>':''}</span>`).join('');
    main.innerHTML=`<button class="cd-page${n?'':' today'}" title="Change it"><span class="cd-top"><b class="cd-name">${esc(name||'The big day')}</b></span>
        <span class="cd-num${n?'':' word'}" style="--n:${n?big.length:4}"><b>${big}</b></span>
        <span class="cd-sub">${n>0?`day${n>1?'s':''} to go`:n?`day${n<-1?'s':''} ago`:'It’s here!'}<small>${when}${n>13?`. ${spell(n)}`:''}</small></span></button>
      ${links?`<div class="cd-chain" style="--most:${Math.max(6,most)};--rows:${rows.length}" role="img" aria-label="A paper chain with ${n} link${n>1?'s':''} left">${links}</div>`:''}
      <button class="btn sm cd-edit" data-edit title="Change it" aria-label="Change it">${I('pencil')}</button>`;
    main.querySelector('.cd-page').onclick=main.querySelector('[data-edit]').onclick=()=>edit(true);
    if(!n&&countdownCheered!==d.date+name){ countdownCheered=d.date+name; setTimeout(()=>{ if(root.isConnected) party(main.querySelector('.cd-page')); },350); }
    firstTime=false;
  }
  lab.oninput=dt.oninput=check;
  $('[data-cancel]').onclick=()=>edit(false);
  form.onkeydown=e=>{ if(e.key==='Escape'&&whole(d.date)){ e.stopPropagation(); edit(false); } };
  form.onsubmit=e=>{ e.preventDefault(); if(!whole(dt.value)) return; d={label:lab.value.trim(),date:dt.value}; Store.set('countdown',d); edit(false); shown=''; firstTime=true; draw(); };
  win.moreMenu=()=>hiddenRows(body,[['[data-edit]','pencil','Change it']]);
  Store.get('countdown',d).then(v=>{ if(!root.isConnected) return; d={label:v?.label||'',date:v?.date||''}; draw(); if(win.cdDraft) edit(true); });
  const tick=setInterval(()=>{ if(!root.isConnected) return clearInterval(tick); if(form.hidden) draw(); },20000);     // past midnight, a link comes off
}

GUIDES.countdown = {
  what:'How many days until something worth waiting for.',
  how:[
    'Say what it is and pick the date.',
    'In the last 40 days a paper chain hangs under it: <b>one link for each day</b> left, and one comes off every morning.',
    'Tap the page to change it.'
  ],
  tip:'Ask the class how many weeks it is before you look: the answer is under the number.',
  coach:'Pick a day to look forward to. In the last 40 days, a paper chain loses <b>one link every morning</b>.'
};
