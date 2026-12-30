/* ============================================================
   APP: FORMS & QR, and the quick poll
   ============================================================ */
const POLL_COLOURS=['blue','coral','green','yellow','violet','pink','teal','orange','lemon','grey'];   // one each: a poll has ten options at most
const pollColour=i=>`var(--${POLL_COLOURS[i%POLL_COLOURS.length]})`;
function barChart(el, pairs){
  const max=Math.max(1,...pairs.map(p=>p.count)), all=pairs.reduce((n,p)=>n+p.count,0);
  el.innerHTML=pairs.map((p,i)=>`<div class="fm-bar" style="--c:${pollColour(i)}"><span>${esc(p.label)}</span><div class="fm-track"><i style="width:${(p.count/max*100)||0}%"></i></div><b>${p.count}</b><small>${all?Math.round(p.count/all*100)+'%':''}</small></div>`).join('');
}
const Q_TYPES={short:'Short answer',long:'Long answer',choice:'Pick one',checkbox:'Pick any',scale:'Rating',yesno:'Yes or no'};
const EXIT_TICKET={title:'Exit ticket',named:false,hide:false,fields:[
  {type:'scale',label:'How well do you get it?',options:[],max:5},
  {type:'long',label:'What was the most important thing you learnt?',options:[],max:5},
  {type:'short',label:'What are you still stuck on?',options:[],max:5}]};

/* Everything about forms is on our server (worker/forms.js), and nothing about them is saved on this computer.
   The sample class has a pretend one, in memory only. Each showing of a form to a class is a "round". */
const FormsAPI={
  ready:()=>demoMode||MyApps.signedIn(),
  classId:()=>demoMode?'sample':MyApps.classId(),
  names:()=>demoMode?new Map(STUDENTS.map(n=>[n,n])):MyApps.names(),
  call:(what,body={})=>demoMode?pretendForms(what,body):MyApps.forms(what,body),
};
const PRETEND={forms:null,rounds:new Map()};
function pretendAnswers(fields){
  const pick=l=>l[Math.floor(Math.random()*l.length)], a={};
  fields.forEach(q=>{ a[q.id]=q.type==='short'?pick(['Nothing now','The last one','Carrying the ten','Which one is bigger']):q.type==='long'?pick(['You can check it by working backwards.','A fraction is just sharing something fairly.','Drawing it first makes it easier.'])
    :q.type==='yesno'?pick(['Yes','Yes','No']):q.type==='scale'?String(Math.max(1,q.max-Math.floor(Math.random()*3))):q.type==='choice'?pick(q.options):q.options.filter(()=>Math.random()<.5); if(!a[q.id].length) a[q.id]=[q.options[0]]; });
  return a;
}
async function pretendForms(what,b){
  const P=PRETEND, num=f=>f.fields.map((q,i)=>({...q,id:'q'+(i+1)})), out=r=>({...r,answers:undefined,fields:r.fields}), id=()=>'p'+Date.now()+Math.floor(Math.random()*1e4), R=P.rounds.get(b.id);
  if(!P.forms) P.forms=[{...EXIT_TICKET,id:'exit',fields:num(EXIT_TICKET)}];
  if(what==='list') return {forms:P.forms.map(f=>({...f,rounds:[...P.rounds.values()].filter(r=>r.form===f.id).reverse().map(r=>({id:r.id,class:r.class,at:r.at,open:!!r.link,n:r.answers.length}))}))};
  if(what==='save'){ const f={...b.form,id:b.id||id(),fields:num(b.form)}, i=P.forms.findIndex(x=>x.id===f.id); i<0?P.forms.unshift(f):P.forms[i]=f; return {id:f.id}; }
  if(what==='delete'){ P.forms=P.forms.filter(f=>f.id!==b.id); for(const r of [...P.rounds.values()]) if(r.form===b.id) P.rounds.delete(r.id); return {}; }
  if(what==='start'){
    const f=P.forms.find(x=>x.id===b.id), was=[...P.rounds.values()].find(r=>r.form===f.id&&r.link); if(was&&!b.another) return {round:out(was)}; if(was) was.link=null;
    const r={id:id(),form:f.id,class:'sample',title:f.title,fields:f.fields,named:!!f.named,hide:!!f.hide,at:Date.now(),goes:Date.now()+30*864e5,link:'sample-class-only',until:Date.now()+864e5,answers:[]}; P.rounds.set(r.id,r); return {round:out(r)};
  }
  if(!R) throw Object.assign(new Error('no-round'),{code:'no-round',words:'Those answers have gone.'});
  if(what==='link'){ R.link=b.open?'sample-class-only':null; return {round:out(R)}; }
  if(what==='answers') return {round:out(R),mark:String(R.answers.length)+R.id,answers:R.answers};
  if(what==='drop') R.answers=R.answers.filter(a=>a.id!==b.answer);
  if(what==='forget') P.rounds.delete(R.id);
  if(what==='pretend'){ const left=STUDENTS.filter(n=>!R.answers.some(a=>a.student===n)); if(R.named&&!left.length) return {}; const who=R.named?left[Math.floor(Math.random()*left.length)]:null; R.answers.push({id:who||id(),student:who,answers:b.answers||pretendAnswers(R.fields)}); }
  return {};
}

function buildForms(body, win){
  body.dataset.nofit='1';
  let view='list', draft=null, form=null, round=null, answers=[], mark='', revealed=false, timer=null, qpoll=null, turn=0;
  const top=(title,right='')=>`<div class="fm-top"><button class="btn fm-back" data-back title="Back" aria-label="Back to forms">${I('back')}</button><h2>${title}</h2>${right}</div>`;
  const count=n=>`${n} ${n===1?'answer':'answers'}`;
  const when=t=>new Date(t).toLocaleString('en-AU',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
  const today=t=>new Date(t).toDateString()===new Date().toDateString();
  const say=msg=>{ const el=body.querySelector('[data-say]'); if(!el) return flash(msg); el.textContent=msg; el.hidden=false; el.scrollIntoView({block:'nearest'}); };
  const oops=x=>say(x.words||'That didn’t work. Try again.');
  const stop=()=>{ clearTimeout(timer); timer=null; };
  const back=()=>{ view='list'; form=round=null; answers=[]; mark=''; render(); };
  // two taps for anything that can't be undone
  const sure=(b,words,go)=>{ const was=b.innerHTML; b.onclick=()=>{ if(b.dataset.armed) return go(); if(!b.offsetParent){ if(confirm(words)) go(); return; }   /* tapped through the three-dot menu */ b.dataset.armed='1'; b.classList.add('fm-sure'); b.textContent=words; setTimeout(()=>{ if(b.isConnected){ b.innerHTML=was; b.classList.remove('fm-sure'); delete b.dataset.armed; } },3500); }; };
  // a round belongs to the class it was shown to. A form being written, or a poll, stays.
  body.onClassChange=()=>{ if(view!=='build'&&view!=='poll') back(); };

  function render(){
    stop(); turn++; win.moreMenu=null;
    ({list:renderList,build:renderBuild,again:renderAgain,present:renderPresent,results:renderResults,poll:renderPoll})[view]();
  }

  /* ---------- the list ---------- */
  async function renderList(){
    const mine=turn, ready=FormsAPI.ready();
    body.innerHTML=`<div class="fm">
        <div class="fm-doors">
          <button class="fm-door" data-poll style="--c:var(--pink)">${I('queue')}<span><b>Quick poll</b><small>Count hands. No devices needed.</small></span></button>
          <button class="fm-door" data-new style="--c:var(--blue)">${I('forms')}<span><b>New form</b><small>Students scan a code and answer.</small></span></button>
        </div>
        <div class="fm-list" data-list></div><p class="fm-say" data-say role="alert" hidden></p>
      </div>`;
    const list=body.querySelector('[data-list]');
    body.querySelector('[data-poll]').onclick=()=>{ qpoll=null; view='poll'; render(); };
    const write=f=>{ draft=JSON.parse(JSON.stringify(f)); view='build'; render(); };
    body.querySelector('[data-new]').onclick=()=>ready?write({title:'',named:false,hide:false,fields:[]}):MyApps.signIn();
    if(!ready){
      list.innerHTML=`<div class="empty">${I('forms')}<b>Sign in to use forms</b><p>Students scan a code, and their answers come straight to your screen. Nothing to set up. Quick poll works without signing in.</p>${MyApps.possible()?'<button class="btn primary">Sign in with My apps</button>':'<p>Open classroomos.robmakes.app to sign in.</p>'}</div>`;
      const b=list.querySelector('button'); if(b) b.onclick=()=>MyApps.signIn(); return;
    }
    list.innerHTML='<p class="fm-soft">Getting your forms…</p>';
    let forms; try{ ({forms}=await FormsAPI.call('list')); }
    catch(x){ if(mine!==turn) return; list.innerHTML=`<div class="empty">${I('forms')}<b>Your forms didn’t load</b><p>${esc(x.words||'')}</p><button class="btn primary">Try again</button></div>`; list.querySelector('button').onclick=render; return; }
    if(mine!==turn) return;
    list.innerHTML='';
    const old=await oldForms(); if(mine!==turn) return;
    if(old.length){
      const d=document.createElement('div'); d.className='fm-old';
      d.innerHTML=`<span>This computer has ${old.length===1?'a form':old.length+' forms'} from before. Copy the questions into your account?</span><button class="btn primary">Copy ${old.length===1?'it':'them'}</button><button class="btn" data-no>No thanks</button>`;
      d.querySelector('.primary').onclick=async e=>{ e.target.disabled=true; let bad=0; for(const f of old) try{ await FormsAPI.call('save',{form:f}); }catch(x){ if(x.code!=='bad-form'){ e.target.disabled=false; return oops(x); } bad++; } await Store.set('forms_moved',true); render(); if(bad) flash(bad===1?'One had no questions, so it was left':bad+' had no questions, so they were left'); };
      d.querySelector('[data-no]').onclick=async()=>{ await Store.set('forms_moved',true); d.remove(); };
      list.appendChild(d);
    }
    if(!forms.length){
      const d=document.createElement('div'); d.className='empty'; d.innerHTML=`${I('forms')}<b>No forms yet</b><p>Start with an exit ticket and change the questions to suit.</p><button class="btn primary">Make an exit ticket</button>`;
      d.querySelector('button').onclick=()=>write(EXIT_TICKET); list.appendChild(d); return;
    }
    for(const [title,some] of [['Your forms',forms.filter(f=>!f.once)],['Used once',forms.filter(f=>f.once)]]) if(some.length){
      const h=document.createElement('h3'); h.textContent=title; list.appendChild(h); some.forEach(f=>list.appendChild(formRow(f)));
    }
    function formRow(f){
      const q=f.fields.length, c=FormsAPI.classId(), rounds=f.rounds.filter(r=>r.class===c), last=rounds[0], d=document.createElement('div'); d.className='form-li';
      d.innerHTML=`<div class="fm-what"><b>${esc(f.title)}</b><small>${q} ${q===1?'question':'questions'} · ${f.named?'Tap your name':'No names'}${last?` · ${last.open?'<em>Open now</em>, ':''}${count(last.n)}`:''}</small></div>
        <div class="fm-do"><button class="btn sm" data-present>${I('forms')}Show code</button>${last?'<button class="btn sm" data-results>Results</button>':''}
        ${f.once?'':`<button class="btn sm icon" data-edit title="Edit" aria-label="Edit ${esc(f.title)}">${I('pencil')}</button>`}<button class="btn sm icon danger" data-del title="Delete the form and its answers" aria-label="Delete ${esc(f.title)} and its answers">${I('trash')}</button></div>`;
      d.querySelector('[data-present]').onclick=()=>{ form={...f,rounds}; if(last&&last.open&&last.n&&!today(last.at)){ view='again'; render(); } else start(); };
      const rs=d.querySelector('[data-results]'); if(rs) rs.onclick=()=>{ form={...f,rounds}; look(last.id,'results'); };
      const ed=d.querySelector('[data-edit]'); if(ed) ed.onclick=()=>write(f);
      sure(d.querySelector('[data-del]'),'Delete?',async()=>{ try{ await FormsAPI.call('delete',{id:f.id}); render(); }catch(x){ oops(x); } });
      return d;
    }
  }
  /* Forms made on this computer before they lived on the server, without anybody's answers. */
  async function oldForms(){
    if(demoMode||await Store.get('forms_moved',false)) return [];
    let l=await Store.get('fl_forms',[])||[]; const url=(SETTINGS.sbUrl||'').trim().replace(/\/+$/,''), key=(SETTINGS.sbKey||'').trim();
    if(url&&key) try{ const r=await fetch(url+'/rest/v1/forms?select=*',{headers:{apikey:key,Authorization:'Bearer '+key}}); if(r.ok) l=l.concat(await r.json()); }catch(e){ /* their old database has gone */ }
    return l.filter(f=>f&&!f.temp&&f.id!=='f-wellbeing'&&f.fields?.length).map(f=>({title:f.title,named:!!f.meta&&f.meta.identity!=='anon',hide:f.meta?.results==='hidden',fields:f.fields}));
  }
  /* Show a form to the class that's open. another: a new round, not the one still open. */
  async function start(another){
    const mine=turn;
    try{ const r=await FormsAPI.call('start',{id:form.id,class:FormsAPI.classId(),another}); if(mine!==turn) return; ({round}=r); answers=[]; mark=''; revealed=false; view='present'; render(); }
    catch(x){ if(mine===turn) oops(x); }
  }
  async function look(id,to){
    const mine=turn;
    try{ const r=await FormsAPI.call('answers',{id}); if(mine!==turn) return; round=r.round; answers=r.answers||[]; mark=r.mark; revealed=false; view=to; render(); }
    catch(x){ if(mine===turn) oops(x); }
  }
  function renderAgain(){
    const r=form.rounds[0];
    body.innerHTML=`<div class="fm">${top(esc(form.title))}<div class="empty fm-again">${I('forms')}<b>Still open from ${esc(when(r.at))}</b><p>It has ${count(r.n)}. Starting fresh keeps those, and closes the old code.</p><div class="row"><button class="btn primary" data-fresh>Start fresh</button><button class="btn" data-on>Carry on</button></div></div><p class="fm-say" data-say role="alert" hidden></p></div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-fresh]').onclick=()=>start(true); body.querySelector('[data-on]').onclick=()=>look(r.id,'present');
  }

  /* ---------- writing one ---------- */
  function renderBuild(){
    body.innerHTML=`<div class="fm">
        ${top(draft.id?'Edit form':'New form')}
        <div class="fm-scroll">
          <input class="field fm-name" data-title maxlength="100" placeholder="Name it: Exit ticket, Book quiz…" aria-label="Form name" value="${esc(draft.title)}">
          <div class="fm-opts">
            <div><span>Who is answering</span><div class="seg" data-named><button data-v="">No names</button><button data-v="1">Tap your name</button></div></div>
            <div><span>Results on screen</span><div class="seg" data-hide><button data-v="">Show live</button><button data-v="1">Hide</button></div></div>
          </div>
          <p class="fm-note" data-names></p>
          <div data-qs></div>
          <div class="fm-addq"><select class="field" data-addtype aria-label="Kind of question">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><button class="btn" data-add>${I('plus')}Add question</button></div>
        </div>
        <p class="fm-say" data-say role="alert" hidden></p>
        <div class="row fm-foot"><button class="btn primary" data-save>${draft.id?'Save changes':'Save form'}</button>${draft.id?'':'<button class="btn" data-once title="Show its code now, without keeping it in your list">Use once</button>'}</div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    const seg=(sel,key)=>{ const bs=[...body.querySelectorAll(sel+' button')], paint=()=>{ bs.forEach(b=>{ const on=!!b.dataset.v===!!draft[key]; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
        body.querySelector('[data-names]').textContent=draft.named?(FormsAPI.classId()?'Students tap their name from your class list, and names show with what they typed. Choose Hide to keep answers off the board. One answer each.':'This needs a class from My apps. Pick one from the class menu before you show the code.'):'Nobody’s name is asked for or saved, so you can’t tell who said what.'; };
      bs.forEach(b=>b.onclick=()=>{ draft[key]=!!b.dataset.v; paint(); }); paint(); };
    seg('[data-named]','named'); seg('[data-hide]','hide');
    body.querySelector('[data-title]').oninput=e=>draft.title=e.target.value;
    const choices=t=>t==='choice'||t==='checkbox';
    body.querySelector('[data-add]').onclick=()=>{ const t=body.querySelector('[data-addtype]').value;
      if(draft.fields.length>=30) return say('Thirty questions is the most a form can have.');
      draft.fields.push({type:t,label:'',options:choices(t)?['Option 1','Option 2']:[],max:5}); renderQs(); body.querySelector('.q-card:last-child [data-label]').focus(); };
    body.querySelector('[data-save]').onclick=()=>save(false); const once=body.querySelector('[data-once]'); if(once) once.onclick=()=>save(true);
    renderQs();

    function renderQs(){
      const wrap=body.querySelector('[data-qs]'); wrap.innerHTML='';
      if(!draft.fields.length){ wrap.innerHTML='<p class="fm-soft">No questions yet. Choose a kind below and add your first.</p>'; return; }
      draft.fields.forEach((q,i)=>{
        const c=document.createElement('div'); c.className='q-card';
        c.innerHTML=`<b class="fm-num">${i+1}</b><div class="fm-q"><input class="field" data-label maxlength="300" placeholder="Type the question" aria-label="Question ${i+1}" value="${esc(q.label)}">
            <div class="fm-kind"><select class="field" data-type aria-label="Kind of question">${Object.entries(Q_TYPES).map(([k,v])=>`<option value="${k}"${k===q.type?' selected':''}>${v}</option>`).join('')}</select>
            <button class="btn icon danger" data-rm title="Remove this question" aria-label="Remove question ${i+1}">${I('trash')}</button></div>
          <div data-extra></div></div>`;
        const extra=c.querySelector('[data-extra]');
        function renderExtra(){
          if(choices(q.type)){
            extra.innerHTML=`<textarea class="field" data-opts rows="4" aria-label="Choices, one on each line" placeholder="One choice on each line">${esc((q.options||[]).join('\n'))}</textarea>`;
            extra.querySelector('[data-opts]').oninput=e=>q.options=e.target.value.split('\n').map(s=>s.trim()).filter(Boolean);
          } else if(q.type==='scale'){
            extra.innerHTML=`<label class="fm-max">Goes up to <input type="number" class="field" data-max value="${q.max||5}" min="2" max="10"></label>`;
            extra.querySelector('[data-max]').oninput=e=>q.max=Math.max(2,Math.min(10,+e.target.value||5));
          } else extra.innerHTML='';
        }
        c.querySelector('[data-type]').onchange=e=>{ q.type=e.target.value; if(choices(q.type)&&!q.options?.length)q.options=['Option 1','Option 2']; renderExtra(); };
        c.querySelector('[data-label]').oninput=e=>q.label=e.target.value;
        c.querySelector('[data-rm]').onclick=()=>{ draft.fields.splice(i,1); renderQs(); };
        wrap.appendChild(c); renderExtra();
      });
    }
    async function save(asOnce){
      if(!draft.title.trim()){ body.querySelector('[data-title]').focus(); return say('Give the form a name first.'); }
      if(!draft.fields.length) return say('Add at least one question.');
      const blank=draft.fields.findIndex(q=>!q.label.trim()); if(blank>=0) return say(`Question ${blank+1} has no words yet.`);
      const bare=draft.fields.findIndex(q=>choices(q.type)&&!q.options.length); if(bare>=0) return say(`Question ${bare+1} needs some choices.`);
      const many=draft.fields.findIndex(q=>choices(q.type)&&q.options.length>12); if(many>=0) return say(`Question ${many+1} has too many choices. Twelve is the most.`);
      const mine=turn, bs=body.querySelectorAll('.fm-foot button'); bs.forEach(b=>b.disabled=true);
      try{ const r=await FormsAPI.call('save',{id:draft.id||null,form:{...draft,once:asOnce}}); draft.id=r.id;   /* a second try must not make a second form */ if(mine!==turn) return; if(!asOnce) return back(); form={...draft,id:r.id,rounds:[]}; await start(); }
      catch(x){ if(mine===turn) oops(x); }
      bs.forEach(b=>b.disabled=false);
    }
  }

  /* ---------- keeping up with the answers ----------
     Often while they're coming in, then less and less, and not at all while the window or the tab is out of sight. */
  function follow(paint){
    const mine=turn; let quiet=Date.now();
    const next=()=>{ const s=(Date.now()-quiet)/1000; timer=setTimeout(go,s<120?2500:s<600?10e3:30e3); };
    async function go(){
      if(mine!==turn||!document.contains(body)) return;
      if(!document.hidden&&body.offsetParent) try{
        const r=await FormsAPI.call('answers',{id:round.id,seen:mark}); if(mine!==turn) return;
        const shut=!!round.link!==!!r.round.link; round=r.round;
        if(r.answers){ answers=r.answers; mark=r.mark; quiet=Date.now(); }
        if(r.answers||shut) paint();
      }catch(x){ if(mine!==turn) return; if(x.code==='no-round'||x.code==='no-class'){ back(); return; } }
      next();
    }
    paint(); next(); return go;
  }
  const sample=()=>demoMode?'<button class="btn" data-sim title="The code only works in a real class, so add a pretend answer">Try an answer</button>':'';
  const wireSample=go=>{ const b=body.querySelector('[data-sim]'); if(b) b.onclick=async()=>{ await FormsAPI.call('pretend',{id:round.id}); stop(); go(); }; };

  function renderPresent(){
    const link=round.link&&location.origin+'/answer#'+round.link;
    body.innerHTML=`<div class="fm fm-present">
        ${top(esc(round.title),`<button class="btn" data-results>Results</button>`)}
        ${link?`<div class="fm-qr"><div class="qr" data-qr></div></div><p class="fm-link">${demoMode?'This is the sample class, so the code doesn’t open anything.':esc(link)}</p>`
          :`<div class="empty">${I('lock')}<b>Not taking answers</b><p>The old code has stopped working.</p><button class="btn primary" data-open>Take answers again</button></div>`}
        <p class="fm-say" data-say role="alert" hidden></p>
        <div class="row fm-foot"><b class="fm-count" data-count></b><span class="sp"></span>${sample()}
          ${link?`<button class="btn" data-copy title="Copy the link">${I('link')}<span>Copy link</span></button><button class="btn" data-new title="A new code. The old one stops working straight away">${I('again')}<span>New code</span></button><button class="btn" data-stop title="Stop taking answers">${I('lock')}<span>Stop</span></button>`:''}</div>
      </div>`;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-results]').onclick=()=>{ revealed=false; view='results'; render(); };
    const set=async open=>{ const mine=turn; try{ const r=await FormsAPI.call('link',{id:round.id,open}); if(mine!==turn) return; ({round}=r); render(); }catch(x){ if(mine===turn) oops(x); } };
    const on=(sel,fn)=>{ const b=body.querySelector(sel); if(b) b.onclick=fn; };
    on('[data-open]',()=>set(true)); on('[data-stop]',()=>set(false)); const fresh=body.querySelector('[data-new]'); if(fresh) sure(fresh,'Stop the old one?',()=>set(true));
    if(link){ renderQR(body.querySelector('[data-qr]'),link);
      on('[data-copy]',async()=>{ try{ await navigator.clipboard.writeText(link); flash('Link copied'); }catch(e){ flash('Couldn’t copy. The link is under the code.'); } });
      win.moreMenu=()=>hiddenRows(body,[['[data-copy]','link','Copy the link'],['[data-new]','again','New code'],['[data-stop]','lock','Stop taking answers']]); }
    const was=!!round.link;
    wireSample(follow(()=>{ if(!!round.link!==was) return render(); const all=round.named?FormsAPI.names().size:0; body.querySelector('[data-count]').textContent=all?`${answers.length} of ${all} in`:count(answers.length); }));
  }

  /* ---------- results ---------- */
  function renderResults(){
    const rounds=form.rounds.some(r=>r.id===round.id)?form.rounds:[{id:round.id,at:round.at},...form.rounds];
    body.innerHTML=`<div class="fm">
        ${top(esc(round.title),`<button class="btn" data-present>${I('forms')}Code</button>`)}
        ${rounds.length>1?`<select class="field fm-round" data-round aria-label="Which time it was used">${rounds.map(r=>`<option value="${esc(r.id)}"${r.id===round.id?' selected':''}>${esc(when(r.at))}</option>`).join('')}</select>`:''}
        <div class="fm-scroll" data-out></div>
        <p class="fm-say" data-say role="alert" hidden></p>
        <div class="row fm-foot"><b class="fm-count" data-count></b><small class="fm-goes">Kept until ${new Date(round.goes).toLocaleDateString('en-AU',{day:'numeric',month:'short'})}</small><span class="sp"></span>${sample()}
          <button class="btn" data-fresh title="Ask the class again, with a new code. These answers are kept">${I('again')}<span>Ask again</span></button><button class="btn icon" data-csv title="Save as a spreadsheet (CSV)" aria-label="Save as a spreadsheet">${I('down')}</button><button class="btn icon danger" data-forget title="Delete these answers now" aria-label="Delete these answers now">${I('trash')}</button></div>
      </div>`;
    win.moreMenu=()=>hiddenRows(body,[['[data-fresh]','again','Ask again'],['[data-csv]','down','Save as a spreadsheet'],['[data-forget]','trash','Delete these answers']]);
    const out=body.querySelector('[data-out]'); let who=null;
    body.querySelector('[data-back]').onclick=back;
    body.querySelector('[data-present]').onclick=()=>{ view='present'; render(); };
    body.querySelector('[data-fresh]').onclick=()=>start(true);
    const sel=body.querySelector('[data-round]'); if(sel) sel.onchange=()=>look(sel.value,'results');
    sure(body.querySelector('[data-forget]'),'Delete all?',async()=>{ try{ await FormsAPI.call('forget',{id:round.id}); back(); }catch(x){ oops(x); } });
    const drop=async(id)=>{ try{ await FormsAPI.call('drop',{id:round.id,answer:id}); who=null; stop(); mark=''; go(); }catch(x){ oops(x); } };
    const name=(a,names)=>names.get(a.student)||'Left the class', words=v=>[].concat(v===undefined?'':v).join(', ');
    body.querySelector('[data-csv]').onclick=()=>{
      const names=FormsAPI.names(), cell=v=>{ let t=String(v); if(/^[=+\-@\t\r]/.test(t)) t="'"+t; return `"${t.replace(/"/g,'""')}"`; };   // a spreadsheet must not run an answer as a sum
      const rows=[[...(round.named?['Student']:[]),...round.fields.map(q=>q.label)],...answers.map(a=>[...(round.named?[name(a,names)]:[]),...round.fields.map(q=>words(a.answers[q.id]))])];
      downloadText(round.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv'); flash('Spreadsheet saved to your downloads'); };
    function paint(){
      body.querySelector('[data-count]').textContent=count(answers.length);
      if(round.hide&&!revealed){ out.innerHTML=`<div class="empty">${I('lock')}<b>Results are hidden</b><p>Show them when everyone has answered.</p><button class="btn primary">Show results</button></div>`; out.querySelector('button').onclick=()=>{ revealed=true; paint(); }; return; }
      const names=round.named?FormsAPI.names():new Map(), at=out.scrollTop; out.innerHTML='';
      const add=(html,cls='result-q')=>{ const d=document.createElement('div'); d.className=cls; d.innerHTML=html; out.appendChild(d); return d; };
      if(round.named){
        const by=new Map(answers.map(a=>[a.student,a])), list=[...names, ...answers.filter(a=>!names.has(a.student)).map(a=>[a.student,'Left the class'])];
        const g=add(`<h3>${answers.length} of ${names.size} in</h3><div class="roster-grid">${list.map(([id,n])=>`<button class="roster-pill ${by.has(id)?'done':''}" data-who="${esc(id)}" aria-pressed="${who===id}" ${by.has(id)?'':'disabled'}>${by.has(id)?I('tick'):''}<b>${esc(n)}</b></button>`).join('')}</div>`);
        g.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{ who=who===b.dataset.who?null:b.dataset.who; paint(); });
        const a=who&&by.get(who); if(a){ const d=add(`<h3>${esc(name(a,names))}</h3>${round.fields.map(q=>`<p class="fm-said"><span>${esc(q.label)}</span><b>${esc(words(a.answers[q.id])||'No answer')}</b></p>`).join('')}<button class="btn">Let them answer again</button>`,'result-q fm-one'); sure(d.querySelector('button'),'Delete their answer?',()=>drop(a.id)); }
      }
      round.fields.forEach(q=>{
        const card=add(`<h3>${esc(q.label)}</h3>`), said=answers.filter(a=>a.answers[q.id]!==undefined);
        if(q.type==='short'||q.type==='long'){
          const feed=document.createElement('div'); feed.className='ans-feed'; card.appendChild(feed);
          if(!said.length) feed.innerHTML='<p class="fm-soft">No answers yet</p>';
          said.slice().reverse().forEach(a=>{ const d=document.createElement('div'); d.className='ans-item'; d.innerHTML=`<span>${esc(a.answers[q.id])}${round.named?`<small>${esc(name(a,names))}</small>`:''}</span><button class="btn icon" title="Delete this person’s answers" aria-label="Delete this person’s answers">${I('x')}</button>`; sure(d.querySelector('button'),'Delete?',()=>drop(a.id)); feed.appendChild(d); });
        }else{
          const opts=q.type==='yesno'?['Yes','No']:q.type==='scale'?Array.from({length:q.max},(_,i)=>String(i+1)):q.options, chart=document.createElement('div');
          barChart(chart,opts.map(o=>({label:o,count:said.filter(a=>[].concat(a.answers[q.id]).includes(o)).length}))); card.appendChild(chart);
        }
      });
      out.scrollTop=at;
    }
    const go=follow(paint); wireSample(go);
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

  render();
}

GUIDES.forms = {
  what:'Ask the class something, on their devices or with no devices at all.',
  how:[
    '<b>Quick poll</b> needs no internet and no devices. Type a question, then tap a bar for each hand.',
    '<b>New form</b> makes a set of questions. <b>Show code</b> puts up a code for students to scan with an iPad or phone. They don’t sign in.',
    'Answers come in live. Choose <b>Tap your name</b> if you need to know who said what, or leave it on <b>No names</b>.',
    'Answers are kept for 30 days, then deleted. Save a spreadsheet if you need them longer. Your questions stay.'
  ],
  tip:'If a code gets out, <b>New code</b> stops the old one straight away.',
  coach:'For a fast show of hands, use <b>Quick poll</b>. It needs no devices and no internet.'
};
