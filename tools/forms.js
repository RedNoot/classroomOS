/* ============================================================
   APP: FORMS & QR, and the quick poll
   ============================================================ */
const POLL_COLOURS=['blue','coral','green','yellow','violet','pink','teal','orange','lemon','grey'];   // one each: a poll has ten options at most
const pollColour=i=>`var(--${POLL_COLOURS[i%POLL_COLOURS.length]})`;
function barChart(el, pairs){
  const max=Math.max(1,...pairs.map(p=>p.count)), all=pairs.reduce((n,p)=>n+p.count,0);
  el.innerHTML=pairs.map((p,i)=>`<div class="fm-bar" style="--c:${pollColour(i)}"><span>${esc(p.label)}</span><div class="fm-track"><i style="width:${(p.count/max*100)||0}%"></i></div><b>${p.count}</b><small>${all?Math.round(p.count/all*100)+'%':''}</small></div>`).join('');
}
function genRoster(students){
  const used=new Set(), roster=[];
  students.forEach(n=>{ let c; do{ c=String(Math.floor(100+Math.random()*900)); }while(used.has(c)); used.add(c); roster.push({name:n,code:c}); });
  return roster;
}
const Q_TYPES={short:'Short text',long:'Paragraph',choice:'Multiple choice',checkbox:'Checkboxes (multi)',scale:'Rating 1–5',yesno:'Yes / No'};

/* default form that seeds the library on first run (preview mode) */
const DEFAULT_WELLBEING = {
  id:'f-wellbeing',
  title:'How did you feel today?',
  meta:{identity:'named', results:'hidden'},
  roster:[],
  fields:[
    {id:'mood', type:'choice', label:'How are you feeling today?', options:['😄 Great','🙂 Good','😐 Okay','😟 Not great','😢 Tough day'], max:5},
    {id:'energy', type:'scale', label:'How much energy do you have right now?', options:[], max:5},
    {id:'note', type:'long', label:'Anything you’d like to tell me? (optional)', options:[], max:5}
  ]
};

function buildForms(body, win){
  body.dataset.nofit='1';
  let view='list', draft=null, current=null, responses=[], revealed=false, pollTimer=null, qpoll=null;
  const top=(title,right='')=>`<div class="fm-top"><button class="btn fm-back" data-back title="Back" aria-label="Back to forms">${I('back')}</button><h2>${title}</h2>${right}</div>`;
  const count=n=>`${n} ${n===1?'answer':'answers'}`;
  // a message in the window, where a pop-up box used to be
  const say=msg=>{ const el=body.querySelector('[data-say]'); el.textContent=msg; el.hidden=false; el.scrollIntoView({block:'nearest'}); };
  const canCode=()=>STUDENTS.length?'':'Class codes need a class list first. Add one in Settings, then come back.';
  const stopPoll=()=>{ if(pollTimer){clearInterval(pollTimer);pollTimer=null;} };
  const back=()=>{ view='list'; current=null; render(); };
  // a code form's QR and results belong to the class it was made for, names and all. A form being written, or a poll, stays.
  body.onClassChange=()=>{ if(view==='present'||view==='results'){ responses=[]; back(); } };

  async function render(){
    stopPoll(); win.moreMenu=null;
    if(view==='list') return renderList();
    if(view==='build') return renderBuild();
    if(view==='present') return renderPresent();
    if(view==='results') return renderResults();
    if(view==='poll') return renderPoll();
  }

  async function renderList(){
    body.innerHTML=`<div class="fm">
        <div class="fm-doors">
          <button class="fm-door" data-poll style="--c:var(--pink)">${I('queue')}<span><b>Quick poll</b><small>Count hands. No devices needed.</small></span></button>
          <button class="fm-door" data-new style="--c:var(--blue)">${I('forms')}<span><b>New form</b><small>Students answer on their own devices.</small></span></button>
        </div>
        <div class="fm-list" data-list></div>
        ${backendLive()?'':`<p class="fm-lite">${I('help')}<span>Forms work on <b>this device only</b> until a database is added in Settings.</span></p>`}
      </div>`;
    body.querySelector('[data-new]').onclick=()=>{ draft={title:'',fields:[],meta:{identity:'anon',results:'shown'},roster:[]}; current=draft; view='build'; render(); };
    body.querySelector('[data-poll]').onclick=()=>{ qpoll=null; view='poll'; render(); };
    const list=body.querySelector('[data-list]');
    list.innerHTML='<p class="fm-soft">Getting your forms…</p>';
    let forms=[]; try{ forms=await FormsAPI.listForms(); }catch(e){ list.innerHTML=`<div class="empty">${I('forms')}<b>Your forms didn’t load</b><p>Check the internet, or the database in Settings.</p><button class="btn primary">Try again</button></div>`; list.querySelector('button').onclick=render; return; }
    const lib=forms.filter(f=>!f.temp), temps=forms.filter(f=>f.temp);
    list.innerHTML='';
    if(!lib.length && !temps.length){ list.innerHTML=`<div class="empty">${I('forms')}<b>No forms yet</b><p>Make one for an exit ticket or a quiz, or run a quick poll right now.</p></div>`; }
    if(lib.length){
      const h=document.createElement('h3'); h.textContent='Your forms'; list.appendChild(h);
      lib.forEach(f=>list.appendChild(formRow(f,false)));
    }
    if(temps.length){
      const h=document.createElement('h3'); h.textContent='Just for today'; list.appendChild(h);
      temps.forEach(f=>list.appendChild(formRow(f,true)));
    }

    function formRow(f, isTemp){
      const idn={anon:'No names',named:'Asks for a name',code:'Class codes'}[f.meta?.identity||'anon'], q=f.fields?.length||0;
      const d=document.createElement('div'); d.className='form-li';
      d.innerHTML=`<div class="fm-what"><b>${esc(f.title||'Untitled')}</b><small>${q} ${q===1?'question':'questions'} · ${idn} · Results ${f.meta?.results==='hidden'?'hidden':'showing'}</small></div>
        <div class="fm-do"><button class="btn sm" data-present>${I('forms')}Show QR</button><button class="btn sm" data-results>Results</button>
        ${isTemp?'':`<button class="btn sm icon" data-edit title="Edit" aria-label="Edit ${esc(f.title||'form')}">${I('pencil')}</button>`}<button class="btn sm icon danger" data-del title="${isTemp?'Throw away':'Delete'}" aria-label="Delete ${esc(f.title||'form')}">${I('trash')}</button></div>`;
      d.querySelector('[data-present]').onclick=()=>{ current=f; view='present'; render(); };
      d.querySelector('[data-results]').onclick=()=>{ current=f; revealed=false; view='results'; render(); };
      const ed=d.querySelector('[data-edit]'); if(ed) ed.onclick=()=>{ draft=JSON.parse(JSON.stringify(f)); current=draft; view='build'; render(); };
      d.querySelector('[data-del]').onclick=async()=>{
        const b=d.querySelector('[data-del]');
        if(isTemp||d.dataset.armed){ await FormsAPI.deleteForm(f.id); render(); return; }
        d.dataset.armed='1'; b.textContent='Delete?'; setTimeout(()=>{ if(b.isConnected){ b.innerHTML=I('trash'); delete d.dataset.armed; } },3000);
      };
      return d;
    }
  }

  function renderBuild(){
    body.innerHTML=`<div class="fm">
        ${top(draft.id?'Edit form':'New form')}
        <div class="fm-scroll">
          <input class="field fm-name" data-title placeholder="Name it: Exit ticket, Book quiz…" aria-label="Form name" value="${esc(draft.title)}">
          <div class="fm-opts">
            <div><span>Who is answering</span><div class="seg" data-identity><button data-v="anon">No names</button><button data-v="named">Ask name</button><button data-v="code">Class code</button></div></div>
            <div><span>Results on screen</span><div class="seg" data-results><button data-v="shown">Show live</button><button data-v="hidden">Hide</button></div></div>
          </div>
          <p class="fm-note" data-code-note hidden></p>
          <div data-qs></div>
          <div class="fm-addq"><select class="field" data-addtype aria-label="Kind of question">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><button class="btn" data-add>${I('plus')}Add question</button></div>
        </div>
        <p class="fm-say" data-say role="alert" hidden></p>
        <div class="row fm-foot" data-savebar></div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    const setSeg=(sel,val)=>body.querySelectorAll(sel+' button').forEach(b=>b.classList.toggle('on',b.dataset.v===val));
    setSeg('[data-identity]',draft.meta.identity); setSeg('[data-results]',draft.meta.results);
    const codeNote=body.querySelector('[data-code-note]');
    function updNote(){ codeNote.hidden=draft.meta.identity!=='code';
      codeNote.textContent=canCode()||`Each of your ${STUDENTS.length} students gets their own 3-digit code, so their answer is theirs.`; }
    updNote();
    body.querySelectorAll('[data-identity] button').forEach(b=>b.onclick=()=>{ draft.meta.identity=b.dataset.v; setSeg('[data-identity]',b.dataset.v); updNote(); });
    body.querySelectorAll('[data-results] button').forEach(b=>b.onclick=()=>{ draft.meta.results=b.dataset.v; setSeg('[data-results]',b.dataset.v); });
    body.querySelector('[data-title]').oninput=e=>draft.title=e.target.value;
    body.querySelector('[data-add]').onclick=()=>{ const t=body.querySelector('[data-addtype]').value;
      draft.fields.push({id:'q'+Date.now()+Math.floor(Math.random()*99),type:t,label:'',options:(t==='choice'||t==='checkbox')?['Option 1','Option 2']:[],max:5}); renderQs(); body.querySelector('.q-card:last-child [data-label]').focus(); };
    const savebar=body.querySelector('[data-savebar]');
    if(draft.id){ savebar.innerHTML='<button class="btn primary" data-save>Save changes</button>';
      savebar.querySelector('[data-save]').onclick=()=>saveForm(false); }
    else { savebar.innerHTML='<button class="btn primary" data-save>Save form</button><button class="btn" data-once title="Show its code now, without keeping it in your list">Use once</button>';
      savebar.querySelector('[data-save]').onclick=()=>saveForm(false);
      savebar.querySelector('[data-once]').onclick=()=>saveForm(true); }
    renderQs();

    function renderQs(){
      const wrap=body.querySelector('[data-qs]'); wrap.innerHTML='';
      if(!draft.fields.length){ wrap.innerHTML='<p class="fm-soft">No questions yet. Choose a kind below and add your first.</p>'; return; }
      draft.fields.forEach((q,i)=>{
        const c=document.createElement('div'); c.className='q-card';
        c.innerHTML=`<b class="fm-num">${i+1}</b><div class="fm-q"><input class="field" data-label placeholder="Type the question" aria-label="Question ${i+1}" value="${esc(q.label)}">
            <div class="fm-kind"><select class="field" data-type aria-label="Kind of question">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}"${k===q.type?' selected':''}>${v}</option>`).join('')}</select>
            <button class="btn icon danger" data-rm title="Remove this question" aria-label="Remove question ${i+1}">${I('trash')}</button></div>
          <div data-extra></div></div>`;
        const extra=c.querySelector('[data-extra]');
        function renderExtra(){
          if(q.type==='choice'||q.type==='checkbox'){
            extra.innerHTML=`<textarea class="field" data-opts rows="4" aria-label="Choices, one on each line" placeholder="One choice on each line">${esc((q.options||[]).join('\n'))}</textarea>`;
            extra.querySelector('[data-opts]').oninput=e=>q.options=e.target.value.split('\n').map(s=>s.trim()).filter(Boolean);
          } else if(q.type==='scale'){
            extra.innerHTML=`<label class="fm-max">Goes up to <input type="number" class="field" data-max value="${q.max||5}" min="2" max="10"></label>`;
            extra.querySelector('[data-max]').oninput=e=>q.max=Math.max(2,Math.min(10,+e.target.value||5));
          } else extra.innerHTML='';
        }
        c.querySelector('[data-type]').onchange=e=>{ q.type=e.target.value; if((q.type==='choice'||q.type==='checkbox')&&!(q.options&&q.options.length))q.options=['Option 1','Option 2']; renderExtra(); };
        c.querySelector('[data-label]').oninput=e=>q.label=e.target.value;
        c.querySelector('[data-rm]').onclick=()=>{ draft.fields.splice(i,1); renderQs(); };
        wrap.appendChild(c); renderExtra();
      });
    }
    async function saveForm(asTemp){
      if(!draft.title.trim()){ body.querySelector('[data-title]').focus(); say('Give the form a name first.'); return; }
      if(!draft.fields.length){ say('Add at least one question.'); return; }
      if(draft.fields.some(f=>!f.label.trim())){ say('One of the questions has no words yet.'); return; }
      if(draft.meta.identity==='code'){ if(!STUDENTS.length){ say(canCode()); return; } if(!draft.roster||!draft.roster.length) { draft.roster=genRoster(STUDENTS); if(!demoMode) MyApps.tagRoster(draft); } }
      else draft.roster=[];
      draft.temp = !!asTemp;
      let saved;
      try{ saved = draft.id ? await FormsAPI.updateForm(draft) : await FormsAPI.createForm(draft); }
      catch(e){ say('That didn’t save: '+e.message); return; }
      if(asTemp){ current = (saved&&saved.id)?saved:draft; revealed=false; view='present'; render(); }
      else back();
    }
  }

  function renderPresent(){
    const link = SETTINGS.formPage ? (SETTINGS.formPage.trim()+(SETTINGS.formPage.includes('?')?'&':'?')+'form='+encodeURIComponent(current.id)) : '';
    body.innerHTML=`<div class="fm fm-present">
        ${top(esc(current.title),`<button class="btn" data-results>Results</button>`)}
        ${link?`<div class="fm-qr"><div class="qr" data-qr></div></div><p class="fm-link">${esc(link)}</p>`
          :`<div class="empty">${I('forms')}<b>No code to scan yet</b><p>Add your student page link in Settings, and the code shows here. You can still look at the results.</p><button class="btn primary" data-set>Open Settings</button></div>`}
        <div class="row fm-foot"><b class="fm-count" data-count>${count(0)}</b><span class="sp"></span>
          ${current.temp?`<button class="btn danger" data-discard>${I('trash')}<span>Throw away</span></button>`:''}
          ${FormsAPI.live()?'':'<button class="btn" data-sim title="Adds a made-up answer, so you can see how the results look">Try an answer</button>'}
          ${link?`<button class="btn" data-copy>${I('link')}<span>Copy link</span></button>`:''}</div>
      </div>`;
    const set=body.querySelector('[data-set]'); if(set) set.onclick=()=>openSettings('adv');
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-results]').onclick=()=>{ revealed=false; view='results'; render(); };
    const disc=body.querySelector('[data-discard]'); if(disc) disc.onclick=async()=>{ await FormsAPI.deleteForm(current.id); back(); };
    if(link){ renderQR(body.querySelector('[data-qr]'), link);
      body.querySelector('[data-copy]').onclick=()=>{ try{navigator.clipboard.writeText(link);}catch(e){} flash('Link copied'); }; }
    const sim=body.querySelector('[data-sim]'); if(sim) sim.onclick=async()=>{ await simulate(current); refresh(); };
    const refresh=async()=>{ try{ responses=await FormsAPI.listResponses(current.id);
      const c=body.querySelector('[data-count]'); if(c)c.textContent=count(responses.length); }catch(e){} };
    refresh(); pollTimer=setInterval(()=>{ if(!document.contains(body)){stopPoll();return;} refresh(); },2000);
  }

  function renderResults(){
    body.innerHTML=`<div class="fm">
        ${top(esc(current.title),`<button class="btn" data-present>${I('forms')}Show QR</button>`)}
        <div class="fm-scroll" data-out></div>
        <div class="row fm-foot"><b class="fm-count" data-count>${count(0)}</b><span class="sp"></span>${FormsAPI.live()?'':'<button class="btn" data-sim title="Adds a made-up answer, so you can see how the results look">Try an answer</button>'}</div>
      </div>`;
    let was='';
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-present]').onclick=()=>{ view='present'; render(); };
    const sim=body.querySelector('[data-sim]'); if(sim) sim.onclick=async()=>{ await simulate(current); refresh(); };
    function paint(){
      const out=body.querySelector('[data-out]'); if(!out)return;
      const hid = current.meta?.results==='hidden';
      if(hid && !revealed){ out.innerHTML=`<div class="empty">${I('lock')}<b>Results are hidden</b><p>Show them when everyone has answered.</p><button class="btn primary" data-reveal>Show results</button></div>`; out.querySelector('[data-reveal]').onclick=()=>{ revealed=true; paint(); }; return; }
      const at=out.scrollTop;
      out.innerHTML='';
      if(current.meta?.identity==='code' && current.roster?.length){
        const answered=new Set(responses.map(r=>r.name));
        const done=current.roster.filter(s=>answered.has(s.name)).length;
        const g=document.createElement('div'); g.className='result-q';
        g.innerHTML=`<h3>Completed: ${done} / ${current.roster.length}</h3><div class="roster-grid">`+
          current.roster.map(s=>`<span class="roster-pill ${answered.has(s.name)?'done':''}">${answered.has(s.name)?I('tick'):''}<b>${esc(s.name)}</b> <span class="code">${s.code}</span></span>`).join('')+`</div>`;
        out.appendChild(g);
      }
      current.fields.forEach(q=>{
        const card=document.createElement('div'); card.className='result-q';
        card.innerHTML=`<h3>${esc(q.label)}</h3>`;
        const vals=responses.map(r=>r.answers?.[q.id]).filter(v=>v!==undefined&&v!=='');
        if(q.type==='short'||q.type==='long'){
          const feed=document.createElement('div'); feed.className='ans-feed';
          feed.innerHTML = vals.length?vals.slice().reverse().map(v=>`<div class="ans-item">${esc(v)}</div>`).join(''):'<p class="fm-soft">No answers yet</p>';
          card.appendChild(feed);
        } else {
          let opts;
          if(q.type==='yesno') opts=['Yes','No'];
          else if(q.type==='scale') opts=Array.from({length:q.max||5},(_,i)=>String(i+1));
          else opts=q.options||[];
          const counts=opts.map(o=>({label:o,count:0}));
          vals.forEach(v=>{ (Array.isArray(v)?v:[v]).forEach(x=>{ const c=counts.find(c=>c.label===String(x)); if(c)c.count++; }); });
          const chart=document.createElement('div'); barChart(chart,counts); card.appendChild(chart);
        }
        out.appendChild(card);
      });
      out.scrollTop=at;
    }
    const refresh=async()=>{ try{ responses=await FormsAPI.listResponses(current.id);
      const c=body.querySelector('[data-count]'); if(c)c.textContent=count(responses.length); const now=JSON.stringify(responses); if(now!==was){ was=now; paint(); } }catch(e){} };
    paint(); refresh(); pollTimer=setInterval(()=>{ if(!document.contains(body)){stopPoll();return;} refresh(); },2000);
  }

  function renderPoll(){
    if(!qpoll) qpoll={q:'',opts:[{label:'',count:0},{label:'',count:0}],live:false};
    if(qpoll.live) renderPollLive(); else renderPollEdit();
  }
  function renderPollEdit(){
    body.innerHTML=`<div class="fm">
        ${top('Quick poll')}
        <div class="fm-scroll">
          <input class="field fm-name" data-q placeholder="Which story next?" aria-label="The question" value="${esc(qpoll.q)}">
          <div class="fm-polls" data-opts></div>
          <button class="btn" data-addopt>${I('plus')}Add a choice</button>
        </div>
        <p class="fm-say" data-say role="alert" hidden></p>
        <div class="row fm-foot"><button class="btn primary" data-start>${I('play')}Start poll</button><span class="fm-soft">Then tap a bar for each hand.</span></div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-q]').oninput=e=>qpoll.q=e.target.value;
    const opts=body.querySelector('[data-opts]');
    function renderOpts(){
      opts.innerHTML='';
      qpoll.opts.forEach((o,i)=>{
        const r=document.createElement('div'); r.className='row';
        r.className='fm-pollrow'; r.style.setProperty('--c',pollColour(i));
        r.innerHTML=`<i></i><input class="field" data-o placeholder="Choice ${i+1}" aria-label="Choice ${i+1}" value="${esc(o.label)}">
          <button class="btn icon" title="Remove" aria-label="Remove choice ${i+1}"${qpoll.opts.length<=2?' hidden':''}>${I('x')}</button>`;
        r.querySelector('[data-o]').oninput=e=>o.label=e.target.value;
        r.querySelector('button').onclick=()=>{ if(qpoll.opts.length>2){ qpoll.opts.splice(i,1); renderOpts(); } };
        opts.appendChild(r);
      });
      body.querySelector('[data-addopt]').disabled=qpoll.opts.length>=10;
    }
    renderOpts();
    body.querySelector('[data-addopt]').onclick=()=>{ if(qpoll.opts.length<10){ qpoll.opts.push({label:'',count:0}); renderOpts(); opts.lastChild.querySelector('input').focus(); } };
    body.querySelector('[data-start]').onclick=()=>{
      const kept=qpoll.opts.filter(o=>o.label.trim());
      if(kept.length<2){ say('Give the class at least two choices.'); return; }
      qpoll.opts=kept; if(!qpoll.q.trim()) qpoll.q='Quick poll';
      qpoll.live=true; renderPoll();
    };
  }
  function renderPollLive(){
    body.innerHTML=`<div class="fm fm-poll" style="--n:${qpoll.opts.length}">
        <h2 class="fm-ask">${esc(qpoll.q)}</h2>
        <div class="fm-bars" data-bars></div>
        <div class="row fm-foot"><b class="fm-count" data-total></b><span class="sp"></span>
          <button class="btn icon" data-edit title="Change the question or choices" aria-label="Change the question or choices">${I('pencil')}</button>
          <button class="btn icon" data-reset title="Start the count again" aria-label="Start the count again">${I('again')}</button>
          <button class="btn icon" data-x-copy title="Copy the results" aria-label="Copy the results">${I('copy')}</button>
          <button class="btn icon" data-x-csv title="Save as a spreadsheet (CSV)" aria-label="Save as a spreadsheet">${I('down')}</button>
          <button class="btn icon" data-x-pin title="Pin the results to the corkboard" aria-label="Pin to the corkboard">${I('cork')}</button>
          <button class="btn primary" data-done>Done</button></div>
      </div>`;
    win.moreMenu=()=>hiddenRows(body,[['[data-done]','tick','Done'],['[data-edit]','pencil','Change the poll'],['[data-reset]','again','Start the count again'],['[data-x-copy]','copy','Copy the results'],['[data-x-csv]','down','Save as a spreadsheet'],['[data-x-pin]','cork','Pin to the corkboard']]);
    body.querySelector('[data-edit]').onclick=()=>{ qpoll.live=false; renderPoll(); };
    body.querySelector('[data-done]').onclick=back;
    body.querySelector('[data-reset]').onclick=()=>{ qpoll.opts.forEach(o=>o.count=0); paintCounts(); };
    // ----- export helpers -----
    const stamp=()=>{ const d=new Date(); const p=n=>String(n).padStart(2,'0');
      return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); };
    const results=()=>{ const tot=qpoll.opts.reduce((s,o)=>s+o.count,0);
      return qpoll.opts.map(o=>({label:o.label, count:o.count, pct: tot?Math.round(o.count/tot*100):0, tot})); };
    const asText=()=>{ const r=results(), tot=r.length?r[0].tot:0;
      return `${qpoll.q}\n${stamp()} · ${tot} vote${tot===1?'':'s'}\n\n`
        + r.map(o=>`${o.label}: ${o.count} (${o.pct}%)`).join('\n'); };
    const csvCell=v=>`"${String(v).replace(/"/g,'""')}"`;
    const asCSV=()=>{ const r=results(), tot=r.length?r[0].tot:0;
      return [['Question','Recorded','Option','Votes','Percent','Total'].join(',')]
        .concat(r.map(o=>[qpoll.q, stamp(), o.label, o.count, o.pct+'%', tot].map(csvCell).join(','))).join('\n'); };
    const slug=(qpoll.q||'poll').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'poll';
    body.querySelector('[data-x-csv]').onclick=()=>{
      downloadText(`poll-${slug}.csv`, asCSV(), 'text/csv'); flash('Spreadsheet saved to your downloads'); };
    body.querySelector('[data-x-copy]').onclick=async()=>{
      const txt=asText();
      try{ await navigator.clipboard.writeText(txt); flash('Results copied'); }
      catch(err){ const ta=document.createElement('textarea'); ta.value=txt; ta.style.position='fixed'; ta.style.opacity='0';
        document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); flash('Results copied'); }catch(e2){ flash('Couldn’t copy the results'); }
        ta.remove(); } };
    body.querySelector('[data-x-pin]').onclick=()=>{
      const n=CORK.length;
      CORK.push({id:Date.now()+Math.floor(Math.random()*99), text:asText(),
        color:CORK_COLORS[n%CORK_COLORS.length], x:26+(n%6)*36, y:26+(n%6)*28, rot:(Math.random()*8-4)});
      Store.set('cork',CORK); refreshOpen(['cork']); flash('Pinned to the corkboard'); };
    const bars=body.querySelector('[data-bars]');
    function paintCounts(){
      const tot=qpoll.opts.reduce((s,o)=>s+o.count,0);
      const max=Math.max(1,...qpoll.opts.map(o=>o.count));
      [...bars.children].forEach((b,i)=>{
        const o=qpoll.opts[i], share=tot?Math.round(o.count/tot*100):0;
        b.querySelector('.poll-fill').style.width=Math.round(o.count/max*100)+'%';
        b.querySelector('.poll-num').textContent=o.count; b.querySelector('.poll-pct').textContent=tot?share+'%':''; b.querySelector('.poll-minus').disabled=!o.count;
        b.classList.toggle('lead', o.count>0 && o.count===max);
      });
      const t=body.querySelector('[data-total]'); if(t)t.textContent=tot?tot+(tot===1?' vote':' votes'):'Tap a bar for each hand';
    }
    function pulse(el){ el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
    qpoll.opts.forEach((o,i)=>{
      const b=document.createElement('div'); b.className='poll-opt'; b.style.setProperty('--c',pollColour(i));
      b.innerHTML=`<button class="poll-add"><span class="poll-fill"></span><span class="poll-lab">${esc(o.label)}</span><span class="poll-pct"></span><span class="poll-num">0</span></button><button class="poll-minus" title="Take one off" aria-label="Take one off ${esc(o.label)}">−</button>`;
      b.querySelector('.poll-add').onclick=()=>{ o.count++; tone('blip'); paintCounts(); pulse(b.querySelector('.poll-num')); };
      b.querySelector('.poll-minus').onclick=()=>{ if(o.count>0){ o.count--; paintCounts(); } };
      bars.appendChild(b);
    });
    paintCounts();
  }

  async function simulate(form){
    const names=['Tester','Sam','Riley','Jo','Alex','Max'];
    let name=null;
    if(form.meta.identity==='named') name=names[Math.floor(Math.random()*names.length)];
    if(form.meta.identity==='code' && form.roster?.length) name=form.roster[Math.floor(Math.random()*form.roster.length)].name;
    const answers={};
    form.fields.forEach(q=>{
      if(q.type==='short') answers[q.id]=['Great!','Not sure','I liked it','More please'][Math.floor(Math.random()*4)];
      else if(q.type==='long') answers[q.id]='This is a sample longer answer for preview.';
      else if(q.type==='yesno') answers[q.id]=Math.random()<.5?'Yes':'No';
      else if(q.type==='scale') answers[q.id]=String(1+Math.floor(Math.random()*(q.max||5)));
      else if(q.type==='choice') answers[q.id]=(q.options||['—'])[Math.floor(Math.random()*(q.options?.length||1))];
      else if(q.type==='checkbox'){ answers[q.id]=(q.options||[]).filter(()=>Math.random()<.5); if(!answers[q.id].length&&q.options?.length)answers[q.id]=[q.options[0]]; }
    });
    await FormsAPI.addResponse({form_id:form.id,name,answers});
  }

  render();
}

GUIDES.forms = {
  what:'Ask the class something, on their devices or with no devices at all.',
  how:[
    '<b>Quick poll</b> needs no internet and no devices. Type a question, then tap a bar for each hand.',
    '<b>New form</b> makes a set of questions students open by scanning a code. It needs a database set up in Settings.',
    'Answers come in live. A poll can be copied, saved as a spreadsheet, or pinned to the corkboard.'
  ],
  tip:'For a show of hands, Quick poll is almost always the right one. It takes ten seconds.',
  coach:'For a fast show of hands, use <b>Quick poll</b>. It needs no devices and no internet.'
};
