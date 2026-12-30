/* ============================================================
   APP: JOB WHEEL
   ============================================================ */
function buildJobs(body){
  body.innerHTML=`
    <div class="big-tool">
      <div class="row"><button class="btn primary sm" data-auto>🎲 Auto-assign</button>
        <button class="btn sm" data-edit>Edit jobs</button>
        <button class="btn sm ghost" data-clear style="margin-left:auto">Clear</button></div>
      <div class="big-list wide" data-list></div>
      <div data-editor style="display:none">
        <textarea class="field" data-entries placeholder="One job per line — e.g. Tech helper, Line monitor, Librarian"></textarea>
        <div class="row"><button class="btn primary sm" data-save>Save jobs</button><span class="hint">Comma or new line</span></div>
      </div>
    </div>`;
  const list=body.querySelector('[data-list]'), ed=body.querySelector('[data-editor]'), ta=body.querySelector('[data-entries]');
  ta.value=JOBS.join('\n');
  const save=()=>Store.set('jobassign',JOBASSIGN);
  function render(){
    list.innerHTML = JOBS.length?'':'<div class="empty">No jobs yet — tap “Edit jobs”.</div>';
    JOBS.forEach(job=>{
      const row=document.createElement('div'); row.className='list-item';
      const opts=`<option value="">— unassigned —</option>`+studentList().map(n=>`<option ${JOBASSIGN[job]===n?'selected':''}>${esc(n)}</option>`).join('');
      row.innerHTML=`<span class="nm" style="font-weight:800">🧹 ${esc(job)}</span>
        <select class="field" aria-label="Who does ${esc(job)}">${opts}</select>`;
      row.querySelector('select').onchange=e=>{ JOBASSIGN[job]=e.target.value; save(); };
      list.appendChild(row);
    });
    if(!STUDENTS.length && JOBS.length){ const n=document.createElement('div'); n.className='hint'; n.style.marginTop='6px'; n.textContent='Add a class list (Class ▸ Students) to pick who does each job.'; list.appendChild(n); }
  }
  body.querySelector('[data-auto]').onclick=()=>{
    if(!STUDENTS.length||!JOBS.length)return;
    const pool=[...STUDENTS].sort(()=>Math.random()-.5);
    JOBS.forEach((job,i)=>{ JOBASSIGN[job]=pool.length?pool[i%pool.length]:''; });
    save(); render(); tone('chime');
  };
  body.querySelector('[data-clear]').onclick=()=>{ JOBASSIGN={}; save(); render(); };
  body.querySelector('[data-edit]').onclick=()=>ed.style.display=ed.style.display==='none'?'block':'none';
  body.querySelector('[data-save]').onclick=()=>{ JOBS=parseCSV(ta.value); Store.set('jobs',JOBS); ed.style.display='none'; render(); };
  render();
}
