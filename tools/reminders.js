function buildReminders(body){
  const soundOpts=Object.entries(SOUND_PRESETS).map(([k,v])=>`<option value="${k}">${esc(v.label)}</option>`).join('');
  body.innerHTML=`
    <div class="big-tool">
      <div class="row" data-newbar>
        <button class="btn primary sm" data-new>➕ New reminder</button>
      </div>
      <div data-form style="display:none;flex-direction:column;gap:10px">
        <input class="field" data-label placeholder="Reminder (e.g. Return Books)">
        <div class="row">
          <input type="time" class="field" data-time style="width:auto">
          <select class="field" data-sound style="width:auto">${soundOpts}</select>
          <button class="btn sm ghost" data-preview title="Hear this sound">🔊</button>
          <label class="row" style="gap:5px;margin-left:auto"><input type="checkbox" data-dismiss> <span class="muted">Auto-dismiss</span></label>
        </div>
        <div>
          <div class="row" style="margin-bottom:5px">
            <span class="muted">Repeat on:</span>
            <button class="btn sm ghost" data-preset="once">Once</button>
            <button class="btn sm ghost" data-preset="daily">Daily</button>
            <button class="btn sm ghost" data-preset="week">Weekdays</button>
          </div>
          <div class="dow-row" data-dow></div>
        </div>
        <div class="row" style="gap:8px">
          <button class="btn primary sm" data-add style="flex:1">Add reminder</button>
          <button class="btn sm ghost" data-cancel>Cancel</button>
        </div>
      </div>
      <div class="rm-vol">
        <span title="Volume for all reminder sounds">🔉</span>
        <input type="range" min="0" max="100" data-vol style="flex:1">
        <span class="muted" data-volnum style="width:38px;text-align:right"></span>
        <button class="btn sm ghost" data-voltest title="Test volume">▶</button>
      </div>
      <div class="big-list wide" data-list></div>
      <div class="hint">Reminders fire while this tab is open. Leave all days off for a one-time reminder today.</div>
    </div>`;

  const list=body.querySelector('[data-list]'), dowWrap=body.querySelector('[data-dow]');
  const labelEl=body.querySelector('[data-label]'), timeEl=body.querySelector('[data-time]');
  const soundEl=body.querySelector('[data-sound]'), dismissEl=body.querySelector('[data-dismiss]');
  const addBtn=body.querySelector('[data-add]'), cancelBtn=body.querySelector('[data-cancel]');
  let selDays=new Set(), editId=null;
  // build day chips (Mon-first)
  DOW_DISPLAY.forEach(d=>{
    const b=document.createElement('button');b.className='dow';b.textContent=DOW_SHORT[d][0];
    b.title=DOW_SHORT[d];
    b.onclick=()=>{ if(selDays.has(d))selDays.delete(d); else selDays.add(d); b.classList.toggle('on'); };
    dowWrap.appendChild(b);
  });
  function setDays(arr){ selDays=new Set(arr);
    [...dowWrap.children].forEach((b,i)=>b.classList.toggle('on',selDays.has(DOW_DISPLAY[i]))); }
  body.querySelector('[data-preset="once"]').onclick=()=>setDays([]);
  body.querySelector('[data-preset="daily"]').onclick=()=>setDays([0,1,2,3,4,5,6]);
  body.querySelector('[data-preset="week"]').onclick=()=>setDays([1,2,3,4,5]);
  body.querySelector('[data-preview]').onclick=()=>tone(soundEl.value);

  // volume slider — global, drives every reminder + preview
  const volEl=body.querySelector('[data-vol]'), volNum=body.querySelector('[data-volnum]');
  function syncVol(){ const v=Math.round(soundVol()*100); volEl.value=v; volNum.textContent=v+'%'; }
  volEl.oninput=()=>{ SETTINGS.soundVolume=(+volEl.value)/100; volNum.textContent=volEl.value+'%'; saveSettings(); };
  volEl.onchange=()=>tone(soundEl.value);                 // hear the level when you let go
  body.querySelector('[data-voltest]').onclick=()=>tone(soundEl.value);
  syncVol();

  // The form is a drawer, not the default view — the list of existing reminders is.
  // It opens only for an explicit "new" or an edit, and closes again on save/cancel.
  const formWrap=body.querySelector('[data-form]'), newBar=body.querySelector('[data-newbar]');
  function openForm(){ formWrap.style.display='flex'; newBar.style.display='none'; labelEl.focus(); }
  function closeForm(){ formWrap.style.display='none'; newBar.style.display=''; }
  function clearForm(){
    editId=null; labelEl.value=''; timeEl.value=''; dismissEl.checked=false; setDays([]);
    addBtn.textContent='Add reminder';
  }
  body.querySelector('[data-new]').onclick=()=>{ clearForm(); openForm(); render(); };

  // enter "edit" mode: load a reminder back into the form
  function beginEdit(r){
    editId=r.id;
    labelEl.value=r.label; timeEl.value=r.time; soundEl.value=r.sound||'ding';
    dismissEl.checked=!!r.dismiss; setDays(r.days||[]);
    addBtn.textContent='Save changes';
    openForm(); render();
  }
  function endEdit(){ clearForm(); closeForm(); render(); }
  cancelBtn.onclick=endEdit;

  function render(){
    if(!REMINDERS.length){ list.innerHTML='<div class="empty">No reminders set yet.<br>Tap ➕ New reminder to make one.</div>'; return; }
    const now=new Date();
    const sorted=[...REMINDERS].sort((a,b)=>nextFire(a,now)-nextFire(b,now));
    list.innerHTML='<div class="muted" style="margin:2px 0 6px;font-weight:800">Upcoming</div>';
    sorted.forEach(r=>{
      const repeating=r.days&&r.days.length>0;
      const d=document.createElement('div');d.className='list-item'+(r.id===editId?' editing':'');
      d.innerHTML=`<span class="nm">${esc(r.label)}<small><b>${nextLabel(r)}</b> · ${repeating?'🔁 ':'📌 '}${recurLabel(r.days)} · ${esc((SOUND_PRESETS[r.sound]||SOUND_PRESETS.ding).label)}</small></span>
        <button class="btn sm ghost" data-edit title="Edit">✎</button>
        <button class="btn sm ghost" data-test title="Test now">▶</button><button class="x" title="Delete">✕</button>`;
      d.querySelector('[data-edit]').onclick=()=>beginEdit(r);
      d.querySelector('.x').onclick=()=>{REMINDERS=REMINDERS.filter(x=>x.id!==r.id);Store.set('reminders',REMINDERS);if(editId===r.id)endEdit();render();};
      d.querySelector('[data-test]').onclick=()=>fireReminder(r);
      list.appendChild(d);
    });
  }
  addBtn.onclick=()=>{
    const label=labelEl.value.trim();
    const time=timeEl.value;
    if(!label||!time)return;
    const fields={label,time,sound:soundEl.value,dismiss:dismissEl.checked,days:[...selDays].sort()};
    if(editId!=null){
      const r=REMINDERS.find(x=>x.id===editId);
      if(r){ Object.assign(r,fields); r._fired=''; }   // clear fired flag so an edited time can fire again today
      endEdit();
    } else {
      REMINDERS.push({id:Date.now(),...fields,_fired:''});
      clearForm(); closeForm();
    }
    Store.set('reminders',REMINDERS);
    render();
  };
  render();
}

GUIDES.reminders = {
  what:'Nudges that fire on the days you choose.',
  how:[
    'Write the reminder and pick a time.',
    'Choose <b>which weekdays</b> it should fire on — library day, assembly, sport.',
    'It pops up as a notification when the time comes.'
  ],
  tip:'Perfect for the recurring things you always forget: "send the sports notes home", "swap the readers".',
  coach:'Set a time, then pick <b>which weekdays</b> it repeats on — not just a one-off alarm.'
};
