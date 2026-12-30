/* ============================================================
   APP: MORNING ACTIVITY / RIDDLE
   ============================================================ */
function buildActivity(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div class="center-col" style="flex:1;gap:12px">
        <div data-card style="font-size:22px;font-weight:800;text-align:center;padding:6px">Tap "New" for today's activity 🧩</div>
        <button class="btn" data-reveal style="display:none">💡 Reveal answer</button>
        <div data-answer style="display:none;font-size:18px;font-weight:900;color:var(--accent);text-align:center"></div>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-new>New activity</button>
        <button class="btn sm" data-edit>Edit list</button>
      </div>
      <div data-editor style="display:none">
        <div class="hint" style="margin-bottom:6px">One activity per line. To give it an answer, add <b>::</b> then the answer — e.g. <i>What has keys but opens no locks? :: A piano</i></div>
        <textarea class="field" data-entries placeholder="One activity per line…" style="min-height:130px"></textarea>
        <div class="row"><button class="btn primary sm" data-save>Save list</button><span class="hint" data-cnt></span></div>
      </div>
    </div>`;
  const card=body.querySelector('[data-card]'),ed=body.querySelector('[data-editor]'),ta=body.querySelector('[data-entries]'),cnt=body.querySelector('[data-cnt]');
  const revealBtn=body.querySelector('[data-reveal]'), answerEl=body.querySelector('[data-answer]');
  ta.value=ACTIVITIES.join('\n'); cnt.textContent=`${ACTIVITIES.length} saved`;
  body.querySelector('[data-edit]').onclick=()=>ed.style.display=ed.style.display==='none'?'block':'none';
  body.querySelector('[data-save]').onclick=()=>{
    ACTIVITIES = ta.value.split('\n').map(s=>s.trim()).filter(Boolean);
    Store.set('activities',ACTIVITIES);cnt.textContent=`${ACTIVITIES.length} saved`;ed.style.display='none';
  };
  function show(text){
    const idx=text.indexOf('::');
    answerEl.style.display='none';
    if(idx>-1){
      card.textContent=text.slice(0,idx).trim();
      answerEl.textContent='💡 '+text.slice(idx+2).trim();
      revealBtn.style.display='inline-block';
      revealBtn.onclick=()=>{ answerEl.style.display='block'; revealBtn.style.display='none'; };
    }else{
      card.textContent=text;
      revealBtn.style.display='none';
    }
  }
  body.querySelector('[data-new]').onclick=()=>{
    if(!ACTIVITIES.length){card.textContent='Add some activities first 🙂';revealBtn.style.display='none';answerEl.style.display='none';return;}
    show(ACTIVITIES[Math.floor(Math.random()*ACTIVITIES.length)]);tone('blip');
  };
}

GUIDES.activity = {
  what:'50 ready-to-go morning prompts, riddles and quick challenges.',
  how:[
    'Hit next for a fresh activity — they\'re already loaded, nothing to write.',
    'Add your own to the list, or remove any you don\'t like.',
    'Put it on the board as students walk in.'
  ],
  tip:'Pair it with a timer for a settled, self-running start to the day.',
  coach:'50 activities are already loaded — just hit next. You can add your own too.'
};
