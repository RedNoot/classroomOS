/* ============================================================
   APP: REMINDERS
   What rings next is the big one at the top. The form takes over the window while you write one, and what you've typed
   stays on `win`: another reminder going off redraws this window.
   ============================================================ */
function buildReminders(body, win){
  const draft=win.remDraft;
  body.innerHTML=`<div class="big-tool rem"><div class="big-list wide" data-list></div>
      <div class="row rem-foot"><button class="btn primary" data-new>${I('plus')}New reminder</button><button class="btn" data-loud title="How loud reminders are">${I('noise')}<span>Volume</span></button></div></div>
    <form class="rem-form" data-form novalidate hidden></form>`;
  const $=q=>body.querySelector(q), root=$('.rem'), list=$('[data-list]'), form=$('[data-form]');
  const keep=()=>Store.set('reminders',REMINDERS);
  const day=(dt,now)=>{ const n=Math.round((new Date(dt).setHours(0,0,0,0)-new Date(now).setHours(0,0,0,0))/864e5); return n?n===1?'Tomorrow':n===7?'Next '+DOW_SHORT[dt.getDay()]:DOW_SHORT[dt.getDay()]:''; };
  const wait=(dt,now)=>{ const m=Math.ceil((dt-now)/6e4); return m<1?'any second now':m<60?`in ${m} min`:m<720&&!day(dt,now)?`in ${Math.floor(m/60)} h${m%60?' '+m%60:''}`:''; };
  const often=r=>{ const d=r.days||[]; return !d.length?'Just once':d.length===7?'Every day':d.length===5&&!d.includes(0)&&!d.includes(6)?'School days':'Every '+recurLabel(d); };

  function render(){
    const now=new Date(), top=list.scrollTop, l=REMINDERS.map(r=>({r,at:nextFire(r,now)})).sort((a,b)=>a.at-b.at);
    $('[data-new]').hidden=!l.length;
    if(!l.length){ list.innerHTML=`<div class="empty">${I('reminders')}<b>Nothing to remember</b><p>Library books, sport shoes, the bus. Set it once and it rings on the right days.</p><button class="btn primary">${I('plus')}New reminder</button></div>`; list.querySelector('button').onclick=()=>open(); return; }
    list.innerHTML='';
    l.forEach(({r,at},i)=>{
      const el=document.createElement('div'), d=day(at,now), w=wait(at,now); el.className='list-item'+(i?'':' next');
      el.innerHTML=`<span class="rem-when">${i?'':`<span class="rem-bell">${I('bell')}</span>`}<b>${esc(say12(r.time))}</b>${d?`<span>${d}</span>`:''}</span>
        <span class="nm">${esc(r.label)}<small>${i&&!w?esc(often(r)):`<b>${i?w[0].toUpperCase()+w.slice(1):('Next '+w).trim()}</b>, ${esc(often(r)[0].toLowerCase()+often(r).slice(1))}`}</small></span>
        <span class="rem-acts"><button class="btn sm ghost" data-test title="Try it now" aria-label="Try it now">${I('play')}</button><button class="btn sm ghost" data-edit title="Change it" aria-label="Change ${esc(r.label)}">${I('pencil')}</button><button class="x" title="Delete" aria-label="Delete ${esc(r.label)}"></button></span>`;
      el.querySelector('[data-edit]').onclick=()=>open(r);
      el.querySelector('[data-test]').onclick=()=>{ fireReminder(r); const b=list.querySelector('.rem-bell'); if(b&&!i&&!still()){ b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); } };
      el.querySelector('.x').onclick=()=>{ REMINDERS=REMINDERS.filter(x=>x.id!==r.id); keep(); render(); growLists(win); };
      list.append(el);
    });
    list.scrollTop=top;
  }

  /* d is the draft: {id,label,time,sound,dismiss,days} */
  function open(r, d){
    const redrawn=!!d;
    d=win.remDraft=d||{id:r?.id??null,label:r?.label||'',time:r?.time||'',sound:r?.sound||'ding',dismiss:!!r?.dismiss,days:[...(r?.days||[])]};
    const now=new Date(), soon=n=>{ const t=new Date(now.getTime()+n*6e4); return t.getDate()===now.getDate()?t.toTimeString().slice(0,5):''; };
    root.hidden=true; form.hidden=false;
    form.innerHTML=`<div class="rem-fields">
        <label class="rem-what"><span>What is it?</span><input class="field" data-label maxlength="120" placeholder="Such as: return library books" value="${esc(d.label)}"></label>
        <div class="rem-time"><label><span>When?</span><input type="time" class="field" data-time value="${esc(d.time)}"></label>${[5,10,30].filter(soon).map(n=>`<button type="button" class="btn sm" data-in="${soon(n)}">In ${n} min</button>`).join('')}</div>
        <div class="rem-days"><span>Which days?</span><div class="seg" data-presets><button type="button" data-p="">Just once</button><button type="button" data-p="1,2,3,4,5">School days</button><button type="button" data-p="0,1,2,3,4,5,6">Every day</button></div>
          <div class="rem-dow">${DOW_DISPLAY.map(n=>`<button type="button" class="dow" data-d="${n}">${DOW_SHORT[n]}</button>`).join('')}</div></div>
        <div class="rem-more">${soundPickerHTML(d.sound,'Sound')}<label class="opt-row"><input type="checkbox" data-stay ${d.dismiss?'checked':''}><b>Stay up until I close it</b></label></div>
      </div>
      <p class="rem-say" data-say role="status"></p>
      <div class="row rem-foot"><button class="btn primary">${d.id==null?'Add reminder':'Save changes'}</button><button type="button" class="btn" data-cancel>Cancel</button></div>`;
    const f=q=>form.querySelector(q), label=f('[data-label]'), time=f('[data-time]');
    function paint(){
      const k=d.days.join(); form.querySelectorAll('[data-d]').forEach(b=>{ const on=d.days.includes(+b.dataset.d); b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
      form.querySelectorAll('[data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===k));
      const gone=d.time&&!d.days.length&&d.time<=hmNow();
      f('[data-say]').textContent=gone?`${say12(d.time)} has already gone today. Pick a later time, or a day to repeat on.`:'It rings while Classroom OS is open.'; f('[data-say]').classList.toggle('bad',!!gone);
      f('.primary').disabled=!d.label.trim()||!d.time||gone;
    }
    label.oninput=()=>{ d.label=label.value; paint(); }; time.oninput=()=>{ d.time=time.value; paint(); };
    form.querySelectorAll('[data-in]').forEach(b=>b.onclick=()=>{ d.time=time.value=b.dataset.in; paint(); });
    form.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{ const n=+b.dataset.d; d.days=(d.days.includes(n)?d.days.filter(x=>x!==n):[...d.days,n]).sort(); paint(); });
    form.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ d.days=b.dataset.p?b.dataset.p.split(',').map(Number):[]; paint(); });
    wireSoundPicker(form,v=>d.sound=v); f('[data-stay]').onchange=e=>d.dismiss=e.target.checked;
    f('[data-cancel]').onclick=shut;
    form.onkeydown=e=>{ if(e.key==='Escape'){ e.stopPropagation(); shut(); } };
    form.onsubmit=e=>{ e.preventDefault(); paint(); if(f('.primary').disabled) return;
      const v={label:d.label.trim(),time:d.time,sound:d.sound,dismiss:d.dismiss,days:d.days}, was=REMINDERS.find(x=>x.id===d.id);
      if(was) Object.assign(was,v,{_fired:''}); else REMINDERS.push({id:Date.now(),...v,_fired:''});    // a changed time can ring again today
      keep(); shut(); };
    paint();
    // redrawn because another one rang: back to the box being typed in, and only if nothing else has been picked up since
    form.querySelectorAll('input,select').forEach((el,i)=>el.addEventListener('focus',()=>win.remAt=i));
    if(!redrawn){ win.remAt=0; label.focus({preventScroll:true}); }
    else if(document.activeElement===document.body&&win.remAt!=null) form.querySelectorAll('input,select')[win.remAt]?.focus({preventScroll:true});
  }
  function shut(){ win.remDraft=win.remAt=null; form.hidden=true; form.innerHTML=''; root.hidden=false; render(); growLists(win); }

  /* one volume for every sound the app makes */
  function volume(){
    const d=document.createElement('div'); d.className='rem-vol'; d.innerHTML=`<label><b>Volume</b><span data-n></span><input type="range" min="0" max="100"></label><p class="hint">For every sound in Classroom OS.</p>`;
    const v=d.querySelector('input'), n=d.querySelector('[data-n]'), say=()=>n.textContent=+v.value?v.value+'%':'Silent';
    v.value=Math.round(soundVol()*100); say(); v.oninput=()=>{ SETTINGS.soundVolume=v.value/100; say(); saveSettings(); }; v.onchange=()=>tone('ding'); return d;
  }
  win.moreMenu=volume;
  $('[data-loud]').onclick=e=>openPop(e.currentTarget,volume());
  $('[data-new]').onclick=()=>open();
  if(draft) open(null,draft); else render();
  const tick=setInterval(()=>{ if(!root.isConnected) return clearInterval(tick); if(!root.hidden&&!list.contains(document.activeElement)) render(); },20000);
}

GUIDES.reminders = {
  what:'Things you’d forget, rung at the right time on the right days.',
  how:[
    'Tap <b>New reminder</b>, say what it is, and pick a time.',
    'Choose the days: <b>just once</b>, <b>school days</b>, or only library day.',
    'The next one is always at the top. The <b>play</b> button tries it out, the <b>pencil</b> changes it.',
    '<b>Volume</b> changes how loud every sound is.'
  ],
  tip:'<b>In 5 min</b> makes a quick one: “check the oven” while the class is working.',
  coach:'What rings next is at the top. Tap <b>New reminder</b> to add one, then pick its days.'
};
