/* ============================================================
   APP: MORNING ACTIVITY / RIDDLE
   A deck of cards: today's is face up when the window opens, the answer is on the back, and none comes up twice until
   the whole deck has been through. Where the deck is up to stays with the window; nothing new is saved.
   ============================================================ */
const ACT_KINDS={'🧩':['Riddles','names'],'➗':['Maths','timer'],'✍':['Writing','spinner'],'🎨':['Drawing','noise'],'💭':['Thinking','groups']};
/* "🧩 Riddle: What has keys…? :: A piano" -> its kind, small heading, words and answer. Any line works, with or without them. */
function readActivity(line){
  const cut=line.indexOf('::'), front=(cut<0?line:line.slice(0,cut)).trim(), em=(front.match(/^(\p{Extended_Pictographic})\uFE0F?\s*/u)||[''])[0];
  const rest=front.slice(em.length), head=(rest.match(/^([^:?.!]{2,28}):\s+(?=\S)/)||[])[1]||'', kind=em.replace(/[\uFE0F\s]/g,'');
  return { emoji:em.trim(), kind, head:head||(ACT_KINDS[kind]||[''])[0], text:head?rest.slice(head.length+1).trim():rest||front, answer:cut<0?'':line.slice(cut+2).trim() };
}
function buildActivity(body, win){
  body.dataset.nofit='1';
  const st=win.act=win.act||{line:null,flip:false,seen:[],kind:'',draft:null};
  body.innerHTML=`<div class="act"><div class="act-main" data-main><button class="act-card" data-card></button>
        <div class="row act-foot"><button class="btn primary" data-new>${I('cards')}New card</button><button class="btn" data-reveal></button>
          <select class="field sm" data-kind aria-label="Which cards"></select><button class="btn ghost" data-edit title="Edit cards" aria-label="Edit cards">${I('pencil')}<span>Edit cards</span></button></div></div>
      <div class="act-edit" data-editor hidden><label for="act-${win.dataset.key}"><b>One card on each line</b><span class="hint">For an answer on the back, add <b>::</b> and then the answer. What has keys but opens no locks? <b>::</b> A piano</span></label>
        <textarea class="field" id="act-${win.dataset.key}" data-entries spellcheck="true"></textarea>
        <div class="row"><button class="btn primary" data-save>Save cards</button><button class="btn" data-cancel>Cancel</button><span class="muted" data-cnt></span></div></div></div>`;
  const $=q=>body.querySelector(q), card=$('[data-card]'), rev=$('[data-reveal]'), sel=$('[data-kind]'), ta=$('[data-entries]');
  const pool=()=>ACTIVITIES.filter(l=>!st.kind||readActivity(l).kind===st.kind);
  const lines=()=>ta.value.split('\n').map(s=>s.trim()).filter(Boolean);
  function kinds(){
    const have=[...new Set(ACTIVITIES.map(l=>readActivity(l).kind))].filter(k=>ACT_KINDS[k]);
    if(st.kind&&!have.includes(st.kind)) st.kind='';
    sel.innerHTML='<option value="">All cards</option>'+have.map(k=>`<option value="${k}">${ACT_KINDS[k][0]}</option>`).join(''); sel.value=st.kind; sel.hidden=have.length<2;
  }
  function draw(move){
    if(!ACTIVITIES.length){ $('[data-main]').innerHTML=`<div class="empty">${I('activity')}<b>No cards in the deck</b><p>Add riddles, sums or things to draw, one on each line.</p><button class="btn primary">${I('plus')}Add cards</button></div>`; $('.empty .btn').onclick=()=>edit(true); return; }
    const t=new Date(), day=t.toDateString(); if(!ACTIVITIES.includes(st.line)||st.day!==day){ st.day=day; st.line=ACTIVITIES[Math.floor(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/864e5)%ACTIVITIES.length]; st.flip=false; st.seen=[st.line]; }   // the same card all day, a new one tomorrow
    const a=readActivity(st.line), back=st.flip&&a.answer;
    card.style.setProperty('--k',`var(--${(ACT_KINDS[a.kind]||[,'activity'])[1]})`);
    card.classList.toggle('back',!!back); card.classList.toggle('flips',!!a.answer);
    card.innerHTML=`<span class="act-tab">${a.emoji?`<i>${esc(a.emoji)}</i>`:''}${esc(back?'The answer':a.head||'This morning')}</span>${back?`<span class="act-q">${esc(a.text)}</span>`:''}<span class="act-text" data-grow><span class="nm">${esc(back?a.answer:a.text)}</span></span>`;
    rev.innerHTML=back?`${I('back')}<span>Question</span>`:`${I('undo')}<span class="long">Show the answer</span><span class="short">Answer</span>`; rev.hidden=!a.answer;
    if(move&&!still()){ card.classList.remove('deal','turn'); void card.offsetWidth; card.classList.add(move); }
    growLists(win);
  }
  function next(){
    let left=pool().filter(l=>!st.seen.includes(l)); if(!left.length){ const p=pool(); st.seen=st.seen.filter(l=>!p.includes(l)); left=p.length>1?p.filter(l=>l!==st.line):p; }
    st.line=left[Math.floor(Math.random()*left.length)]; st.seen.push(st.line); st.flip=false; draw('deal'); tone('blip');
  }
  const flip=()=>{ if(!readActivity(st.line).answer) return; st.flip=!st.flip; draw('turn'); };
  function edit(on){
    $('[data-main]').hidden=on; $('[data-editor]').hidden=!on; if(!on){ st.draft=null; return; }
    ta.value=st.draft??ACTIVITIES.join('\n'); count(); ta.focus({preventScroll:true}); if(st.draft===null){ ta.setSelectionRange(0,0); ta.scrollTop=0; }
  }
  function count(){ const n=lines().length; $('[data-cnt]').textContent=`${n} card${n===1?'':'s'}`; }
  ta.oninput=()=>{ st.draft=ta.value; count(); };
  $('[data-new]').onclick=next; card.onclick=rev.onclick=flip; $('[data-edit]').onclick=()=>edit(true); $('[data-cancel]').onclick=()=>edit(false);
  sel.onchange=()=>{ st.kind=sel.value; if(st.kind&&readActivity(st.line).kind!==st.kind) next(); };
  $('[data-save]').onclick=()=>{ ACTIVITIES=lines(); Store.set('activities',ACTIVITIES); st.draft=null; body.innerHTML=''; buildActivity(body,win); };
  win.moreMenu=()=>{ const h=hiddenRows(body,[['[data-edit]','pencil','Edit cards']]); if(sel.offsetParent||sel.hidden||!$('[data-main]').offsetParent) return h;
    const d=h||document.createElement('div'); for(const o of sel.options){ const b=document.createElement('button'); b.className='menu-row'; b.innerHTML=`${I(o.selected?'tick':'cards')}<span>${esc(o.textContent)}</span>`; b.onclick=()=>{ closePop(); sel.value=o.value; sel.onchange(); }; d.append(b); } return d; };
  kinds(); draw(); if(st.draft!==null) edit(true);
  const root=$('.act'), tick=setInterval(()=>{ if(!root.isConnected) return clearInterval(tick); if(ACTIVITIES.length&&!$('[data-main]').hidden&&st.day!==new Date().toDateString()) draw(); },30000);   // a board left on overnight
}

GUIDES.activity = {
  what:'A deck of riddles, sums, drawing and thinking cards, ready for the board as the class walks in.',
  how:[
    'Today’s card is already face up. <b>New card</b> deals another, and none comes up twice until the deck runs out.',
    '<b>Show the answer</b> turns the card over. Tapping the card does the same.',
    'Want only maths, or only riddles? Choose the kind next to the buttons.',
    '<b>Edit cards</b> lets you add your own or take some out.'
  ],
  tip:'Pair it with a timer for a settled start that runs itself.',
  coach:'Today’s card is already up. Tap <b>New card</b> for another; the answers are on the back.'
};
