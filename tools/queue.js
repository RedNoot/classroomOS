/* ============================================================
   APP: QUEUE (turn-taking / hands up)
   ============================================================ */
function buildQueue(body, win){
  // The line stays with this window: a redraw keeps it, a different class starts its own. Nothing here is saved.
  const cls=(demoMode?'demo:':'')+MyApps.className();
  const st=win.queue&&win.queue.cls===cls?win.queue:(win.queue={cls,q:[],adding:false,was:null});
  st.q=st.q.filter(x=>!x.kid||STUDENTS.includes(x.n));   // someone who has left the class; names typed in by hand stay
  st.was=null;
  body.innerHTML=`<div class="queue">
      <div class="queue-ask" data-ask hidden><b>Who’s next?</b><form data-form><input class="field" data-in placeholder="Someone else" aria-label="Add someone who isn’t on the list" autocomplete="off"><button class="btn" data-add>Add</button></form></div>
      <div class="queue-list queue-kids" data-kids hidden></div>
      <div class="queue-list queue-line" data-list></div>
      <div class="queue-foot"><button class="btn" data-names></button><button class="btn" data-all>Whole class</button><button class="btn" data-shuf>Shuffle</button><button class="btn ghost" data-clear></button><p data-count role="status"></p></div>
    </div>`;
  const $=s=>body.querySelector(s), list=$('[data-list]'), kids=$('[data-kids]'), inp=$('[data-in]'), root=$('.queue');
  // each student on the list, and their place in the line (two students can share a name)
  const places=()=>{ const used=new Set(); return studentList().map(n=>{ const i=st.q.findIndex((x,i)=>x.kid&&x.n===n&&!used.has(i)); if(i>=0) used.add(i); return {n,i}; }); };
  // the name whose turn it is: as big as its ticket allows, on one line if it can be
  function fitNow(){ const n=list.querySelector('.now .nm'); if(!n) return; n.style.fontSize=''; const least=parseFloat(getComputedStyle(root).getPropertyValue('--ns')||1)*22; let f=parseFloat(getComputedStyle(n).fontSize); n.style.whiteSpace='nowrap'; while(f>least&&n.scrollWidth>n.clientWidth) n.style.fontSize=(f=Math.max(least,f-2))+'px'; n.style.whiteSpace=''; }
  const fit=()=>st.adding?fitNames(kids,{cell:'.queue-kid',min:158}):(fitNames(list,{cell:'.list-item:not(.now)',min:250}),fitNow());
  function render(moved){
    const q=st.q, at=list.scrollTop, kat=kids.scrollTop, who=places();
    $('[data-ask]').hidden=kids.hidden=!st.adding; list.hidden=st.adding;
    list.classList.toggle('moved',!!moved);
    list.innerHTML=q.length?'':`<div class="empty">${I('queue')}<b>No one is waiting</b><p>Add names as hands go up, and everyone can see whose turn is next.</p></div>`;
    q.forEach((x,i)=>{ const d=document.createElement('div'); d.className='list-item'+(i?'':' now');
      d.innerHTML=i?`<span class="queue-stub">${i+1}</span><span class="nm">${esc(x.n)}</span><button class="x" data-up title="Take out" aria-label="Take ${esc(x.n)} out of the queue"></button>`
        :`<span class="queue-stub">${I('queue')}</span><span class="nm" style="--n:${Math.max(7,x.n.length)}">${esc(x.n)}</span><button class="btn queue-done" data-up aria-label="${esc(x.n)} is done">${I('tick')}<span>Done</span></button>`;
      d.querySelector('[data-up]').onclick=()=>{ st.q.splice(i,1); st.was=null; if(!i) tone('blip'); render(!i); };
      list.append(d); });
    if(st.adding){
      kids.innerHTML=''; if(!STUDENTS.length) kids.append(noClassYet('queue','No class list yet','Type a name above, or add your class once and tap names from then on.'));
      who.forEach(({n,i})=>{ const b=document.createElement('button'); b.className='queue-kid'; b.setAttribute('aria-pressed',i>=0); b.innerHTML=`<span class="nm">${esc(n)}</span><em>${i>=0?i+1:''}</em>`;
        b.onclick=()=>{ if(i>=0) st.q.splice(i,1); else{ st.q.push({n,kid:true}); tone('blip'); } st.was=null; render(); }; kids.append(b); });
    }
    const names=$('[data-names]'); names.innerHTML=st.adding?`${I('tick')}Finished`:`${I('plus')}Add names`; names.classList.toggle('primary',st.adding||!q.length);
    $('[data-all]').disabled=!who.some(w=>w.i<0); $('[data-shuf]').disabled=q.length<2;
    const c=$('[data-clear]'); c.textContent=st.was?'Put them back':'Clear'; c.disabled=!q.length&&!st.was;
    $('[data-count]').textContent=q.length>1?`${q.length-1} more waiting`:q.length?'Last one':'';
    fit(); list.scrollTop=at; kids.scrollTop=kat;
  }
  $('[data-names]').onclick=()=>{ st.adding=!st.adding; render(); };
  $('[data-form]').onsubmit=e=>{ e.preventDefault(); const v=inp.value.trim(); if(!v) return; const w=places().find(w=>w.i<0&&w.n.toLowerCase()===v.toLowerCase()); st.q.push(w?{n:w.n,kid:true}:{n:v}); st.was=null; inp.value=''; render(); };
  $('[data-all]').onclick=()=>{ st.q.push(...places().filter(w=>w.i<0).map(w=>({n:w.n,kid:true}))); st.adding=false; st.was=null; render(); };
  $('[data-shuf]').onclick=()=>{ const a=st.q; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } render(true); };
  $('[data-clear]').onclick=()=>{ const was=st.was; st.was=was?null:st.q; st.q=was||[]; render(); };
  win.moreMenu=()=>hiddenRows(body,[['[data-all]','groups','Add the whole class'],['[data-shuf]','names','Shuffle'],['[data-clear]',st.was?'undo':'trash',st.was?'Put them back':'Clear the queue']]);
  watchFit(root,fit); render();
}

GUIDES.queue = {
  what:'Whose turn is it? A line everyone can see.',
  how:[
    '<b>Add names</b> shows your class. Tap names in the order hands go up, and tap again to take one out. You can type someone who isn’t on the list.',
    'The big ticket is whose turn it is now. <b>Done</b> brings up the next one.',
    '<b>Whole class</b> adds everyone who isn’t waiting yet, and <b>Shuffle</b> mixes up the order.'
  ],
  tip:'Cleared it by mistake? The same button puts everyone back. The queue isn’t saved: it’s gone when you close the window.'
};
