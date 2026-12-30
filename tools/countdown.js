/* ============================================================
   APP: EVENT COUNTDOWN
   ============================================================ */
function buildCountdown(body){
  body.innerHTML=`
    <div class="center-col">
      <input class="field" data-label placeholder="Event name (e.g. Excursion!)" style="text-align:center;font-weight:900">
      <input type="date" class="field" data-date style="width:auto">
      <div class="big-num" data-days style="font-size:74px">—</div>
      <div class="muted" data-sub>days to go</div>
    </div>`;
  const lab=body.querySelector('[data-label]'),dt=body.querySelector('[data-date]'),days=body.querySelector('[data-days]'),sub=body.querySelector('[data-sub]');
  Store.get('countdown',{label:'',date:''}).then(d=>{lab.value=d.label;dt.value=d.date;upd();});
  function upd(){
    Store.set('countdown',{label:lab.value,date:dt.value});
    if(!dt.value){days.textContent='—';sub.textContent='pick a date';return;}
    const today=new Date();today.setHours(0,0,0,0);
    const target=new Date(dt.value+'T00:00:00');
    const diff=Math.round((target-today)/86400000);
    days.textContent=Math.abs(diff);
    sub.textContent = diff>0?`days until ${lab.value||'the event'}`: diff===0?`${lab.value||'It'} is today! 🎉`:`days since ${lab.value||'the event'}`;
  }
  lab.oninput=upd; dt.oninput=upd;
}
