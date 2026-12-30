/* ============================================================
   APP: JOB WHEEL
   A card for each job with the student's name tag on it. Tap a card to choose who.
   ============================================================ */
function buildJobs(body, win){
  body.innerHTML=`<div class="big-tool jobs">
      <div class="big-list wide" data-list></div>
      <div class="jobs-edit" data-editor hidden><label for="jb-${win.dataset.key}">One job on each line. Start a line with an emoji to give it a picture.</label>
        <textarea class="field" id="jb-${win.dataset.key}" data-entries placeholder="Tech helper&#10;Line monitor&#10;Librarian"></textarea>
        <div class="row"><button class="btn primary" data-save>Save jobs</button><button class="btn" data-cancel>Cancel</button></div></div>
      <div class="row jobs-foot"><button class="btn primary" data-auto>${I('again')}Share out jobs</button><button class="btn" data-edit>${I('pencil')}Edit jobs</button><button class="btn ghost" data-clear></button></div>
    </div>`;
  const $=s=>body.querySelector(s), root=$('.jobs'), list=$('[data-list]'), ed=$('[data-editor]'), ta=$('[data-entries]');
  let back=null;       // what "Clear" took off, until something else changes
  const save=()=>Store.set('jobassign',JOBASSIGN);
  const who=job=>STUDENTS.includes(JOBASSIGN[job])?JOBASSIGN[job]:'';
  const longest=t=>Math.max(4,...String(t).split(/[\s-]+/).map(w=>w.length));   // so the longest word is never split
  function foot(){
    $('[data-auto]').disabled=!STUDENTS.length||!JOBS.length;
    $('[data-clear]').innerHTML=back?I('undo')+'Put them back':'Clear names'; $('[data-clear]').disabled=!back&&!JOBS.some(who);
  }
  function fill(card, job){
    const n=who(job), nm=card.querySelector('.nm'); card.classList.toggle('has',!!n);
    nm.textContent=n||(STUDENTS.length?'Choose someone':'Nobody yet'); nm.style.setProperty('--lw',longest(nm.textContent)); card.querySelector('select').value=n;
  }
  function render(deal){
    list.innerHTML='';
    if(!JOBS.length){ list.innerHTML=`<div class="empty">${I('jobs')}<b>No jobs yet</b><p>Type the jobs in your room once, then share them out each week.</p></div>`; foot(); return; }
    const names=studentList();
    JOBS.forEach((job,i)=>{
      // a job that starts with its own emoji wears it as its picture; the saved words don't change
      const own=job.match(/^(\p{Extended_Pictographic}[\u200d\ufe0f\p{Extended_Pictographic}\p{Emoji_Modifier}]*)\s*(.+)$/u), title=own?own[2]:job;
      const card=document.createElement('label'); card.className='list-item job'+(deal?' deal':''); card.style.setProperty('--i',i);
      card.innerHTML=`<span class="job-pic">${own?esc(own[1]):I('jobs')}</span><span class="job-words"><span class="job-name" style="--lw:${longest(title)}">${esc(title)}</span><b class="nm"></b></span><i class="job-more">${I('down')}</i>
        <select aria-label="Who does ${esc(title)}"><option value="">Nobody</option>${names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>`;
      const sel=card.querySelector('select'); sel.disabled=!STUDENTS.length;
      sel.onchange=()=>{ JOBASSIGN[job]=sel.value; back=null; save(); fill(card,job); foot(); growLists(win); };
      list.append(card); fill(card,job);
    });
    if(!STUDENTS.length){ const n=document.createElement('div'); n.className='hint jobs-none'; n.innerHTML='<span>Add your class to choose who does each job.</span><button class="btn sm">Add students</button>';
      n.querySelector('button').onclick=()=>MyApps.inClass()&&!demoMode?MyApps.editStudents():openApp('names'); list.append(n); }
    foot(); growLists(win);
  }
  function edit(on){ ed.hidden=!on; root.classList.toggle('editing',on); if(on){ ta.value=JOBS.join('\n'); ta.focus({preventScroll:true}); } else growLists(win); }
  $('[data-auto]').onclick=()=>{
    if(!STUDENTS.length||!JOBS.length) return;
    const pool=[...STUDENTS]; for(let i=pool.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
    JOBS.forEach((job,i)=>{ JOBASSIGN[job]=pool[i%pool.length]; });
    back=null; save(); render(true); tone('chime');
  };
  $('[data-clear]').onclick=()=>{ if(back){ JOBASSIGN=back; back=null; }else{ back=JOBASSIGN; JOBASSIGN={}; } save(); render(); };
  $('[data-edit]').onclick=()=>edit(ed.hidden); $('[data-cancel]').onclick=()=>edit(false);
  $('[data-save]').onclick=()=>{ JOBS=parseCSV(ta.value); Store.set('jobs',JOBS); render(); edit(false); };
  win.moreMenu=()=>hiddenRows(body,[['[data-edit]','pencil','Edit jobs'],['[data-clear]',back?'undo':'trash',$('[data-clear]').textContent]]);
  render(); if(!JOBS.length) edit(true);
}

GUIDES.jobs = {
  what:'Who does what this week, big enough to read from the back.',
  how:[
    '<b>Share out jobs</b> gives every job to a different student, at random.',
    'Tap any card to choose someone yourself.',
    '<b>Edit jobs</b> changes the list. Start a job with an emoji and it becomes that job’s picture.'
  ],
  tip:'With more jobs than students, some students get a second job.'
};
