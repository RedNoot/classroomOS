/* ============================================================
   APP: QUEUE (turn-taking / hands up)
   ============================================================ */
function buildQueue(body){
  body.innerHTML=`
    <div class="big-tool">
      <div class="row" style="flex-wrap:nowrap"><input class="field" data-in style="min-width:0" placeholder="Add a name to the queue…"><button class="btn primary" data-add>Add</button></div>
      <div class="row"><button class="btn sm" data-all>Add whole class</button><button class="btn sm" data-shuf>Shuffle</button><button class="btn sm danger" data-clear>Clear</button></div>
      <div class="big-list" data-list></div>
    </div>`;
  let q=[];
  const list=body.querySelector('[data-list]'), inp=body.querySelector('[data-in]');
  function render(){
    const at=list.scrollTop;
    list.innerHTML = q.length?'':'<div class="empty">Queue is empty.<br>Add names or the whole class.</div>';
    q.forEach((name,i)=>{const d=document.createElement('div');d.className='list-item';
      d.innerHTML=`<span class="tag" style="background:var(--surface-2);border:1px solid var(--line)">${i+1}</span><span class="nm">${esc(name)}</span>
        <button class="btn sm ghost" data-up title="Mark done" aria-label="${esc(name)} is done">✓</button><button class="x" title="Take out" aria-label="Take ${esc(name)} out">✕</button>`;
      d.querySelector('.x').onclick=()=>{q.splice(i,1);render();};
      d.querySelector('[data-up]').onclick=()=>{q.splice(i,1);render();};
      list.appendChild(d);});
    list.scrollTop=at;
  }
  const add=()=>{const v=inp.value.trim();if(v){q.push(v);inp.value='';render();}};
  body.querySelector('[data-add]').onclick=add; inp.onkeydown=e=>e.key==='Enter'&&add();
  body.querySelector('[data-all]').onclick=()=>{q=[...q,...studentList()];render();};
  body.querySelector('[data-shuf]').onclick=()=>{q.sort(()=>Math.random()-.5);render();};
  body.querySelector('[data-clear]').onclick=()=>{q=[];render();};
  render();
}
