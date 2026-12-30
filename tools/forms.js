function barChart(el, pairs){
  const max=Math.max(1,...pairs.map(p=>p.count));
  el.innerHTML=pairs.map(p=>`<div class="bar-row">
    <div class="row" style="justify-content:space-between"><span>${esc(p.label)}</span><b>${p.count}</b></div>
    <div class="bar-track"><div class="bar-fill" style="width:${(p.count/max*100)||0}%"></div></div></div>`).join('');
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

function buildForms(body){
  let view='list', draft=null, current=null, responses=[], revealed=false, pollTimer=null, qpoll=null;
  const POLL_COLORS=['#3a8dde','#e2574c','#33a06f','#e6a132','#8b5cf6','#e0518a','#15a2b8','#f0743a'];
  const stopPoll=()=>{ if(pollTimer){clearInterval(pollTimer);pollTimer=null;} };
  const back=()=>{ view='list'; current=null; render(); };
  // a code form's QR and results belong to the class it was made for, names and all. A form being written, or a poll, stays.
  body.onClassChange=()=>{ if(view==='present'||view==='results'){ responses=[]; back(); } };

  async function render(){
    stopPoll();
    if(view==='list') return renderList();
    if(view==='build') return renderBuild();
    if(view==='present') return renderPresent();
    if(view==='results') return renderResults();
    if(view==='poll') return renderPoll();
  }

  async function renderList(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row" style="justify-content:space-between">
          <b style="font-size:15px">📨 Forms & QR ${liteBadge()}</b>
          <div class="row"><button class="btn sm" data-poll>⚡ Quick poll</button><button class="btn primary sm" data-new>＋ New form</button></div>
        </div>
        ${liteNote('Forms and responses')}
        <div data-list style="flex:1;overflow:auto"></div>
      </div>`;
    body.querySelector('[data-new]').onclick=()=>{ draft={title:'',fields:[],meta:{identity:'anon',results:'shown'},roster:[]}; current=draft; view='build'; render(); };
    body.querySelector('[data-poll]').onclick=()=>{ qpoll=null; view='poll'; render(); };
    const list=body.querySelector('[data-list]');
    list.innerHTML='<div class="muted">Loading…</div>';
    let forms=[]; try{ forms=await FormsAPI.listForms(); }catch(e){ list.innerHTML='<div class="empty">Couldn’t reach the backend.<br>Check Settings or open in its own tab.</div>'; return; }
    const lib=forms.filter(f=>!f.temp), temps=forms.filter(f=>f.temp);
    list.innerHTML='';
    if(!lib.length && !temps.length){ list.innerHTML='<div class="empty">No forms yet.<br>Tap “＋ New form”.</div>'; }
    if(lib.length){
      const h=document.createElement('div'); h.className='muted'; h.style.cssText='font-weight:800;margin:2px 0 6px'; h.textContent='Your forms'; list.appendChild(h);
      lib.forEach(f=>list.appendChild(formRow(f,false)));
    }
    if(temps.length){
      const h=document.createElement('div'); h.className='muted'; h.style.cssText='font-weight:800;margin:10px 0 6px'; h.textContent='One-off (not saved)'; list.appendChild(h);
      temps.forEach(f=>list.appendChild(formRow(f,true)));
    }

    function formRow(f, isTemp){
      const idn={anon:'Anonymous',named:'Named',code:'Class code'}[f.meta?.identity||'anon'];
      const d=document.createElement('div'); d.className='form-li';
      d.innerHTML=`<div style="flex:1"><b>${esc(f.title||'Untitled')}</b>
        <div class="meta">${f.fields?.length||0} question(s) · ${idn} · results ${f.meta?.results==='hidden'?'hidden':'live'}</div></div>
        <button class="btn sm primary" data-present>Show QR</button>
        <button class="btn sm" data-results>Results</button>
        ${isTemp?'<button class="btn sm danger" data-del>Discard</button>'
                :'<button class="btn sm" data-edit>✎</button><button class="btn sm danger" data-del>🗑</button>'}`;
      d.querySelector('[data-present]').onclick=()=>{ current=f; view='present'; render(); };
      d.querySelector('[data-results]').onclick=()=>{ current=f; revealed=false; view='results'; render(); };
      const ed=d.querySelector('[data-edit]'); if(ed) ed.onclick=()=>{ draft=JSON.parse(JSON.stringify(f)); current=draft; view='build'; render(); };
      d.querySelector('[data-del]').onclick=async()=>{
        if(isTemp){ await FormsAPI.deleteForm(f.id); render(); return; }
        if(d.dataset.armed){ await FormsAPI.deleteForm(f.id); render(); }
        else { d.dataset.armed='1'; d.querySelector('[data-del]').textContent='Sure?'; setTimeout(()=>{ const b=d.querySelector('[data-del]'); if(b)b.textContent='🗑'; delete d.dataset.armed; },2200); }
      };
      return d;
    }
  }

  function renderBuild(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn sm ghost" data-back>← Back</button><b style="flex:1">Build form</b></div>
        <input class="field" data-title placeholder="Form title (e.g. Exit ticket)" value="${esc(draft.title)}" style="font-weight:800">
        <div class="row"><span class="muted">Who answers:</span>
          <div class="seg" data-identity><button data-v="anon">Anonymous</button><button data-v="named">Ask name</button><button data-v="code">Class code</button></div></div>
        <div class="row"><span class="muted">Results:</span>
          <div class="seg" data-results><button data-v="shown">Show live</button><button data-v="hidden">Hidden</button></div></div>
        <div data-code-note class="hint" style="display:none"></div>
        <div data-qs style="flex:1;overflow:auto"></div>
        <div class="row">
          <select class="field" data-addtype style="flex:1">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
          <button class="btn sm" data-add>＋ Add question</button>
        </div>
        <div class="row" data-savebar></div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    const setSeg=(sel,val)=>body.querySelectorAll(sel+' button').forEach(b=>b.classList.toggle('on',b.dataset.v===val));
    setSeg('[data-identity]',draft.meta.identity); setSeg('[data-results]',draft.meta.results);
    const codeNote=body.querySelector('[data-code-note]');
    function updNote(){ if(draft.meta.identity==='code'){ codeNote.style.display='block';
      codeNote.innerHTML = STUDENTS.length?`Each of your ${STUDENTS.length} students gets a unique 3-digit code to unlock their own protected answer.`:'⚠️ Add a class list in Settings first — code mode needs students.'; }
      else codeNote.style.display='none'; }
    updNote();
    body.querySelectorAll('[data-identity] button').forEach(b=>b.onclick=()=>{ draft.meta.identity=b.dataset.v; setSeg('[data-identity]',b.dataset.v); updNote(); });
    body.querySelectorAll('[data-results] button').forEach(b=>b.onclick=()=>{ draft.meta.results=b.dataset.v; setSeg('[data-results]',b.dataset.v); });
    body.querySelector('[data-title]').oninput=e=>draft.title=e.target.value;
    body.querySelector('[data-add]').onclick=()=>{ const t=body.querySelector('[data-addtype]').value;
      draft.fields.push({id:'q'+Date.now()+Math.floor(Math.random()*99),type:t,label:'',options:(t==='choice'||t==='checkbox')?['Option 1','Option 2']:[],max:5}); renderQs(); };
    const savebar=body.querySelector('[data-savebar]');
    if(draft.id){ savebar.innerHTML='<button class="btn primary" data-save style="flex:1">Save changes</button>';
      savebar.querySelector('[data-save]').onclick=()=>saveForm(false); }
    else { savebar.innerHTML='<button class="btn primary" data-save style="flex:1">Save to library</button><button class="btn" data-once>Present one-off</button>';
      savebar.querySelector('[data-save]').onclick=()=>saveForm(false);
      savebar.querySelector('[data-once]').onclick=()=>saveForm(true); }
    renderQs();

    function renderQs(){
      const wrap=body.querySelector('[data-qs]'); wrap.innerHTML='';
      if(!draft.fields.length){ wrap.innerHTML='<div class="empty" style="height:auto;padding:20px">No questions yet — add one below.</div>'; return; }
      draft.fields.forEach((q,i)=>{
        const c=document.createElement('div'); c.className='q-card';
        c.innerHTML=`<div class="row"><b>Q${i+1}</b>
            <select class="field" data-type style="flex:1">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}"${k===q.type?' selected':''}>${v}</option>`).join('')}</select>
            <button class="btn sm danger ghost" data-rm>✕</button></div>
          <input class="field" data-label placeholder="Question text" value="${esc(q.label)}" style="margin-top:6px">
          <div data-extra style="margin-top:6px"></div>`;
        const extra=c.querySelector('[data-extra]');
        function renderExtra(){
          if(q.type==='choice'||q.type==='checkbox'){
            extra.innerHTML=`<textarea class="field" data-opts placeholder="One option per line">${esc((q.options||[]).join('\n'))}</textarea>`;
            extra.querySelector('[data-opts]').oninput=e=>q.options=e.target.value.split('\n').map(s=>s.trim()).filter(Boolean);
          } else if(q.type==='scale'){
            extra.innerHTML=`<div class="row"><span class="muted">Top of scale:</span><input type="number" class="field" data-max value="${q.max||5}" min="2" max="10" style="width:80px"></div>`;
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
      if(!draft.title.trim()){ alert('Give your form a title.'); return; }
      if(!draft.fields.length){ alert('Add at least one question.'); return; }
      if(draft.fields.some(f=>!f.label.trim())){ alert('Every question needs text.'); return; }
      if(draft.meta.identity==='code'){ if(!STUDENTS.length){ alert('Add a class list first (Settings) to use code mode.'); return; } if(!draft.roster||!draft.roster.length) { draft.roster=genRoster(STUDENTS); if(!demoMode) MyApps.tagRoster(draft); } }
      else draft.roster=[];
      draft.temp = !!asTemp;
      let saved;
      try{ saved = draft.id ? await FormsAPI.updateForm(draft) : await FormsAPI.createForm(draft); }
      catch(e){ alert('Could not save: '+e.message); return; }
      if(asTemp){ current = (saved&&saved.id)?saved:draft; revealed=false; view='present'; render(); }
      else back();
    }
  }

  function renderPresent(){
    const link = SETTINGS.formPage ? (SETTINGS.formPage.trim()+(SETTINGS.formPage.includes('?')?'&':'?')+'form='+encodeURIComponent(current.id)) : '';
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn sm ghost" data-back>← Back</button><b style="flex:1">${esc(current.title)}</b>
          <button class="btn sm" data-results>Results →</button></div>
        <div class="qr-box" style="flex:1;justify-content:center">
          ${link?'<div class="qr" data-qr></div>':'<div class="empty">Set your student-page URL in Settings ⚙️ to generate a scannable QR.<br>(You can still preview Results.)</div>'}
          ${link?`<div class="muted" style="word-break:break-all;max-width:280px">${esc(link)}</div>`:''}
          ${link?'<button class="btn sm" data-copy>Copy link</button>':''}
          <div class="pill" data-count>0 responses</div>
        </div>
        ${FormsAPI.live()?'':'<button class="btn sm" data-sim>＋ Simulate a response (preview)</button>'}
        ${current.temp?'<button class="btn sm danger ghost" data-discard>Discard this one-off form</button>':''}
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-results]').onclick=()=>{ revealed=false; view='results'; render(); };
    const disc=body.querySelector('[data-discard]'); if(disc) disc.onclick=async()=>{ await FormsAPI.deleteForm(current.id); back(); };
    if(link){ renderQR(body.querySelector('[data-qr]'), link);
      body.querySelector('[data-copy]').onclick=()=>{ try{navigator.clipboard.writeText(link);}catch(e){} body.querySelector('[data-copy]').textContent='Copied ✓'; }; }
    const sim=body.querySelector('[data-sim]'); if(sim) sim.onclick=async()=>{ await simulate(current); refresh(); };
    const refresh=async()=>{ try{ responses=await FormsAPI.listResponses(current.id);
      const c=body.querySelector('[data-count]'); if(c)c.textContent=responses.length+(responses.length===1?' response':' responses'); }catch(e){} };
    refresh(); pollTimer=setInterval(()=>{ if(!document.contains(body)){stopPoll();return;} refresh(); },2000);
  }

  function renderResults(){
    const hidden = current.meta?.results==='hidden';
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn sm ghost" data-back>← Back</button><b style="flex:1">${esc(current.title)} — results</b>
          <button class="btn sm" data-present>QR →</button></div>
        <div class="pill" data-count>0 responses</div>
        ${hidden?'<button class="btn primary sm" data-reveal style="align-self:flex-start">👁 Reveal results</button>':''}
        <div data-out style="flex:1;overflow:auto"></div>
        ${FormsAPI.live()?'':'<button class="btn sm" data-sim>＋ Simulate a response (preview)</button>'}
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-present]').onclick=()=>{ view='present'; render(); };
    const rv=body.querySelector('[data-reveal]'); if(rv) rv.onclick=()=>{ revealed=true; rv.remove(); paint(); };
    const sim=body.querySelector('[data-sim]'); if(sim) sim.onclick=async()=>{ await simulate(current); refresh(); };
    function paint(){
      const out=body.querySelector('[data-out]'); if(!out)return;
      const hid = current.meta?.results==='hidden';
      if(hid && !revealed){ out.innerHTML='<div class="empty">Results are hidden.<br>Tap “Reveal results” when you’re ready.</div>'; return; }
      out.innerHTML='';
      if(current.meta?.identity==='code' && current.roster?.length){
        const answered=new Set(responses.map(r=>r.name));
        const done=current.roster.filter(s=>answered.has(s.name)).length;
        const g=document.createElement('div'); g.className='result-q';
        g.innerHTML=`<b>Completed: ${done} / ${current.roster.length}</b><div class="roster-grid" style="margin-top:8px">`+
          current.roster.map(s=>`<span class="roster-pill ${answered.has(s.name)?'done':''}">${esc(s.name)} <span class="code">${s.code}</span></span>`).join('')+`</div>`;
        out.appendChild(g);
      }
      current.fields.forEach(q=>{
        const card=document.createElement('div'); card.className='result-q';
        card.innerHTML=`<b>${esc(q.label)}</b>`;
        const vals=responses.map(r=>r.answers?.[q.id]).filter(v=>v!==undefined&&v!=='');
        if(q.type==='short'||q.type==='long'){
          const feed=document.createElement('div'); feed.className='ans-feed'; feed.style.marginTop='8px';
          feed.innerHTML = vals.length?vals.slice().reverse().map(v=>`<div class="ans-item">${esc(v)}</div>`).join(''):'<div class="muted">No answers yet</div>';
          card.appendChild(feed);
        } else {
          let opts;
          if(q.type==='yesno') opts=['Yes','No'];
          else if(q.type==='scale') opts=Array.from({length:q.max||5},(_,i)=>String(i+1));
          else opts=q.options||[];
          const counts=opts.map(o=>({label:o,count:0}));
          vals.forEach(v=>{ (Array.isArray(v)?v:[v]).forEach(x=>{ const c=counts.find(c=>c.label===String(x)); if(c)c.count++; }); });
          const chart=document.createElement('div'); chart.style.marginTop='8px'; barChart(chart,counts); card.appendChild(chart);
        }
        out.appendChild(card);
      });
    }
    const refresh=async()=>{ try{ responses=await FormsAPI.listResponses(current.id);
      const c=body.querySelector('[data-count]'); if(c)c.textContent=responses.length+(responses.length===1?' response':' responses'); paint(); }catch(e){} };
    refresh(); pollTimer=setInterval(()=>{ if(!document.contains(body)){stopPoll();return;} refresh(); },2000);
  }

  function renderPoll(){
    if(!qpoll) qpoll={q:'',opts:[{label:'',count:0},{label:'',count:0}],live:false};
    if(qpoll.live) renderPollLive(); else renderPollEdit();
  }
  function renderPollEdit(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn sm ghost" data-back>← Back</button><b style="flex:1">⚡ Quick poll</b></div>
        <div class="hint">Instant in-room tally — no devices needed. Ask a question, then tap an option to count each vote or show of hands. Big live bars update on screen.</div>
        <input class="field" data-q placeholder="Poll question (e.g. Which story next?)" value="${esc(qpoll.q)}" style="font-weight:800;font-size:15px">
        <div data-opts style="display:flex;flex-direction:column;gap:6px"></div>
        <button class="btn sm" data-addopt style="align-self:flex-start">＋ Add option</button>
        <div class="row" style="margin-top:auto"><button class="btn primary" data-start style="flex:1">▶ Start poll</button></div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-q]').oninput=e=>qpoll.q=e.target.value;
    const opts=body.querySelector('[data-opts]');
    function renderOpts(){
      opts.innerHTML='';
      qpoll.opts.forEach((o,i)=>{
        const r=document.createElement('div'); r.className='row';
        r.innerHTML=`<span class="poll-dot" style="background:${POLL_COLORS[i%POLL_COLORS.length]}"></span>
          <input class="field" data-o placeholder="Option ${i+1}" value="${esc(o.label)}" style="flex:1">
          <button class="x" title="Remove" ${qpoll.opts.length<=2?'style="visibility:hidden"':''}>✕</button>`;
        r.querySelector('[data-o]').oninput=e=>o.label=e.target.value;
        r.querySelector('.x').onclick=()=>{ if(qpoll.opts.length>2){ qpoll.opts.splice(i,1); renderOpts(); } };
        opts.appendChild(r);
      });
    }
    renderOpts();
    body.querySelector('[data-addopt]').onclick=()=>{ if(qpoll.opts.length<10){ qpoll.opts.push({label:'',count:0}); renderOpts(); } };
    body.querySelector('[data-start]').onclick=()=>{
      const kept=qpoll.opts.filter(o=>o.label.trim());
      if(kept.length<2){ alert('Add at least two options.'); return; }
      qpoll.opts=kept; if(!qpoll.q.trim()) qpoll.q='Quick poll';
      qpoll.live=true; renderPoll();
    };
  }
  function renderPollLive(){
    const total=qpoll.opts.reduce((s,o)=>s+o.count,0);
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:12px">
        <div class="row"><button class="btn sm ghost" data-edit>✎ Edit</button>
          <b style="flex:1;font-size:17px;text-align:center">${esc(qpoll.q)}</b>
          <button class="btn sm ghost" data-done>✓ Done</button></div>
        <div data-bars style="flex:1;display:flex;flex-direction:column;gap:10px;justify-content:center"></div>
        <div class="row" style="justify-content:center"><span class="pill" data-total>${total} vote${total===1?'':'s'}</span>
          <button class="btn sm" data-reset>↺ Reset counts</button></div>
        <div class="row" style="justify-content:center;gap:6px;border-top:1px solid var(--line);padding-top:8px">
          <span class="hint" style="margin-right:2px">Save results:</span>
          <button class="btn sm" data-x-csv>⬇ CSV</button>
          <button class="btn sm" data-x-copy>📋 Copy</button>
          <button class="btn sm" data-x-pin>📌 Pin to board</button>
        </div>
      </div>`;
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
    const flash=(btn,msg)=>{ const old=btn.textContent; btn.textContent=msg; btn.disabled=true;
      setTimeout(()=>{ btn.textContent=old; btn.disabled=false; },1400); };
    body.querySelector('[data-x-csv]').onclick=e=>{
      downloadText(`poll-${slug}.csv`, asCSV(), 'text/csv'); flash(e.currentTarget,'✓ Saved'); };
    body.querySelector('[data-x-copy]').onclick=async e=>{
      const btn=e.currentTarget, txt=asText();
      try{ await navigator.clipboard.writeText(txt); flash(btn,'✓ Copied'); }
      catch(err){ const ta=document.createElement('textarea'); ta.value=txt; ta.style.position='fixed'; ta.style.opacity='0';
        document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); flash(btn,'✓ Copied'); }catch(e2){ flash(btn,'✕ Failed'); }
        ta.remove(); } };
    body.querySelector('[data-x-pin]').onclick=e=>{
      const n=CORK.length;
      CORK.push({id:Date.now()+Math.floor(Math.random()*99), text:asText(),
        color:CORK_COLORS[n%CORK_COLORS.length], x:26+(n%6)*36, y:26+(n%6)*28, rot:(Math.random()*8-4)});
      Store.set('cork',CORK); refreshOpen(['cork']); flash(e.currentTarget,'✓ Pinned'); };
    const bars=body.querySelector('[data-bars]');
    function paintCounts(){
      const tot=qpoll.opts.reduce((s,o)=>s+o.count,0);
      const max=Math.max(1,...qpoll.opts.map(o=>o.count));
      [...bars.children].forEach((b,i)=>{
        const o=qpoll.opts[i], share=tot?Math.round(o.count/tot*100):0;
        b.querySelector('.poll-fill').style.width=Math.round(o.count/max*100)+'%';
        b.querySelector('.poll-num').textContent=o.count+(tot?' · '+share+'%':'');
        b.classList.toggle('lead', o.count>0 && o.count===max);
      });
      const t=body.querySelector('[data-total]'); if(t)t.textContent=tot+(tot===1?' vote':' votes');
    }
    function pulse(el){ el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
    qpoll.opts.forEach((o,i)=>{
      const col=POLL_COLORS[i%POLL_COLORS.length];
      const b=document.createElement('button'); b.className='poll-opt'; b.style.setProperty('--pc',col);
      b.innerHTML=`<span class="poll-fill"></span><span class="poll-lab">${esc(o.label)}</span>
        <span class="poll-num">0</span><button class="poll-minus" title="Subtract one">−</button>`;
      b.onclick=e=>{ if(e.target.closest('.poll-minus'))return; o.count++; tone('blip'); paintCounts(); pulse(b); };
      b.querySelector('.poll-minus').onclick=e=>{ e.stopPropagation(); if(o.count>0){ o.count--; paintCounts(); } };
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
  what:'Ask the class something — on their devices, or with no devices at all.',
  how:[
    '<b>⚡ Quick poll</b> needs no internet and no devices: type a question, then tap the bars to count hands.',
    '<b>Forms</b> build a proper questionnaire students open via a QR code (needs the Supabase setup in Settings).',
    'Results come back live, and can be exported to CSV or pinned to the corkboard.'
  ],
  tip:'For a show of hands, Quick poll is almost always the right tool — it works offline and takes 10 seconds.',
  coach:'For a fast show of hands, use <b>⚡ Quick poll</b> — no devices, no internet. Full forms need the QR setup.'
};
