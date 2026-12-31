/* ============================================================
   SLIDES — PDF / image deck shown as a full-screen backdrop,
   with OS chrome (schedule, notifications, tools) over the top.
   Decks are held in memory for the session.
   The window is the teacher's remote: what's on now, what's next, and the whole deck underneath.
   ============================================================ */
let SLIDES=[], slideIdx=0, stageOn=false, SLIDE_EMBED='', slidesFull=false;
let slidesOwnFull=false;   // slides entered native fullscreen itself (vs. app fullscreen already on)
function setSlidesFull(on){
  slidesFull=on;
  document.body.classList.toggle('slides-full', on);
  const b=document.getElementById('slide-full');
  if(b) b.innerHTML=I(on?'unfull':'full')+`<span>${on?'Leave full screen':'Full screen'}</span>`;
  if(on){
    requestDocFull().then(ok=>{
      slidesOwnFull=ok;
      if(ok && !slidesFull) setSlidesFull(false);  // switched off before fullscreen landed
    });
  } else {
    // only leave fullscreen if slides put us there — app fullscreen stays on
    if(slidesOwnFull && fsElement() && document.exitFullscreen){ try{ document.exitFullscreen(); }catch(e){} }
    slidesOwnFull=false;
  }
}
document.addEventListener('fullscreenchange',()=>{ if(!fsElement() && slidesFull) setSlidesFull(false); });
/* A pasted link, tidied into one that can be shown: '' if it isn't a web link at all. */
function normalizeEmbed(u){
  u=(u||'').trim();
  const tag=u.match(/<iframe[^>]*\ssrc=["']([^"']+)/i); if(tag) u=tag[1].replace(/&amp;/g,'&');   // the whole embed code was pasted
  if(/^[\w-]+(\.[\w-]+)+\//.test(u)) u='https://'+u;     // copied without its https://
  if(!/^https?:\/\//i.test(u)) return '';
  if(/\/embed/.test(u)) return u;                       // already an embed URL
  if(/docs\.google\.com\/presentation\/d\/e\/[^/]+\/pub/.test(u)) return u.replace(/\/pub(?=$|[?#])/,'/embed');   // "Publish to web", the Link tab
  const g=u.match(/docs\.google\.com\/presentation\/d\/([A-Za-z0-9_-]+)/);
  if(g && u.includes('/edit')) return `https://docs.google.com/presentation/d/${g[1]}/embed?start=false&loop=false`;
  return u;                                              // OneDrive / Office / other embed src as-is
}
function applySlideOverlay(){
  const present = stageOn && (SLIDES.length || SLIDE_EMBED);
  const o = SETTINGS.slideOverlay || {rail:true, notif:true};
  const was=document.body.classList.contains('hide-rail'), hide=!!(present && o.rail===false);
  document.body.classList.toggle('hide-rail', hide); if(was!==hide) renderSchedule();   // or its tab stays hidden after the slides
  document.body.classList.toggle('hide-notif', present && o.notif===false);
}
function renderStage(){
  const stage=document.getElementById('slide-stage');
  const img=document.getElementById('slide-img'), frame=document.getElementById('slide-frame');
  const prev=document.getElementById('slide-prev'), next=document.getElementById('slide-next'), cnt=document.getElementById('slide-count');
  const controls=document.getElementById('slide-controls');
  const embedOn = stageOn && !!SLIDE_EMBED;
  const imgOn   = stageOn && !SLIDE_EMBED && SLIDES.length>0;
  const on = embedOn || imgOn;
  stage.classList.toggle('nhide',!on);
  controls.classList.toggle('nhide',!on);
  document.body.classList.toggle('presenting', on);
  if(!on && slidesFull) setSlidesFull(false);
  img.style.display   = imgOn?'':'none';
  frame.style.display = embedOn?'':'none';
  if(embedOn){ if(frame.src!==SLIDE_EMBED) frame.src=SLIDE_EMBED; }
  else if(frame.src){ frame.src='about:blank'; }
  if(imgOn){ img.src=SLIDES[slideIdx]||''; img.alt=`Slide ${slideIdx+1} of ${SLIDES.length}`; cnt.textContent=(slideIdx+1)+' / '+SLIDES.length; }
  prev.disabled=slideIdx<=0; next.disabled=slideIdx>=SLIDES.length-1;
  // OS prev/next arrows + counter only make sense for the static image deck
  prev.classList.toggle('nhide',!imgOn); next.classList.toggle('nhide',!imgOn); cnt.classList.toggle('nhide',!imgOn);
  applySlideOverlay();
}
/* every open remote shows where the deck is up to */
function updateController(){
  document.querySelectorAll('.slides[data-deck]').forEach(r=>{
    const $=s=>r.querySelector(s), last=slideIdx>=SLIDES.length-1;
    $('[data-slide-counter]').textContent=(slideIdx+1)+' / '+SLIDES.length;
    $('[data-now]').src=SLIDES[slideIdx]||'';
    $('[data-then]').hidden=last; $('[data-end]').hidden=!last; if(!last) $('[data-then]').src=SLIDES[slideIdx+1];
    $('[data-prev]').disabled=slideIdx<=0; $('[data-next]').disabled=last;
    r.querySelectorAll('.thumb').forEach((t,i)=>{ t.classList.toggle('on',i===slideIdx); t.setAttribute('aria-current',i===slideIdx); });
    const on=$('.thumb.on'), strip=$('.thumb-strip'); if(on) strip.scrollLeft=on.offsetLeft-strip.clientWidth/2+on.offsetWidth/2;
  });
}
function gotoSlide(i){ if(!SLIDES.length)return; slideIdx=Math.max(0,Math.min(SLIDES.length-1,i)); renderStage(); updateController(); }
function fileToDataURL(f){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); }); }
async function renderPdfToSlides(file, say){
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const buf=await file.arrayBuffer();
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  const out=[];
  for(let p=1;p<=pdf.numPages;p++){
    say(`Getting slide ${p} of ${pdf.numPages} ready…`, p/pdf.numPages);
    const page=await pdf.getPage(p);
    const base=page.getViewport({scale:1});
    const scale=Math.min(2, 1500/base.width);
    const vp=page.getViewport({scale});
    const canvas=document.createElement('canvas'); canvas.width=vp.width; canvas.height=vp.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
    out.push(canvas.toDataURL('image/jpeg',0.85));
  }
  SLIDES=out;
}
function initSlides(){
  const $=id=>document.getElementById(id), label=(id,html,name)=>{ $(id).innerHTML=html; $(id).setAttribute('aria-label',name); };
  function exitStage(){ if(slidesFull) setSlidesFull(false); stageOn=false; renderStage(); renderSchedule(); refreshOpen(['slides']); }
  label('slide-prev',I('left'),'Slide before'); label('slide-next',I('right'),'Next slide');
  $('slide-full').innerHTML=I('full')+'<span>Full screen</span>'; $('slide-exit').innerHTML=I('x')+'<span>End show</span>';
  $('slide-prev').onclick=()=>gotoSlide(slideIdx-1);
  $('slide-next').onclick=()=>gotoSlide(slideIdx+1);
  $('slide-img').onclick=()=>gotoSlide(slideIdx+1);
  $('slide-full').onclick=()=>setSlidesFull(!slidesFull);
  $('slide-exit').onclick=exitStage;
  document.addEventListener('keydown',e=>{
    if(!stageOn) return;
    const tag=(e.target.tagName||'').toLowerCase(), typing=tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable;
    if(e.key==='Escape'){
      if(typing||document.querySelector('.modal-overlay')) return;
      e.stopImmediatePropagation();                 // one press, one thing: don't close the front window as well
      if(slidesFull){ setSlidesFull(false); return; } exitStage(); return; }
    if(!SLIDES.length || SLIDE_EMBED) return;   // embed decks navigate via their own player
    if(typing) return;
    if(e.key==='ArrowRight'||e.key==='PageDown'||(e.key===' '&&tag!=='button')){ gotoSlide(slideIdx+1); e.preventDefault(); }
    else if(e.key==='ArrowLeft'||e.key==='PageUp'){ gotoSlide(slideIdx-1); e.preventDefault(); }
  });
}

function buildSlides(body, win){
  body.dataset.nofit='1';
  const accept='accept="application/pdf,image/*" multiple data-file';
  function render(msg){
    if(SLIDE_EMBED) remote(false); else if(SLIDES.length) remote(true); else chooser();
    if(msg) say(msg);
  }
  function say(text, part){
    const p=body.querySelector('[data-prog]'); if(!p) return;
    p.hidden=!text; p.textContent=text; p.style.setProperty('--p',part||0); p.classList.toggle('going',part>0);
  }
  // starting the show puts the remote away, so it isn't sitting on top of the slide: its button in the dock brings it back
  const showing=on=>{ stageOn=on; renderStage(); renderSchedule(); refreshOpen(['slides']); if(on&&win.isConnected&&win.style.display!=='none'){ if(win===fullWin) exitWinFull(); hideWin(win); } };

  function chooser(){
    body.innerHTML=`<div class="slides pick">
        <div class="slides-ways">
          <div class="slides-way">
            <h3>${I('link')}Paste a link</h3><p>Google Slides or PowerPoint. Animations and videos still play.</p>
            <form class="slides-link"><input class="field" data-embed placeholder="Paste the link here" aria-label="Link to your slides"><button class="btn primary" data-embed-go>Show it</button></form>
            <details><summary>Where do I find the link?</summary><p><b>Google Slides:</b> File, Share, Publish to web, then copy the link.<br><b>PowerPoint online:</b> File, Share, Embed, then copy the code.</p></details>
          </div>
          <label class="slides-way slides-drop" data-drop>
            <h3>${I('copy')}PDF or pictures</h3><p>Every page becomes a slide. No animations. The file stays on this computer.</p>
            <span class="btn">Choose a file</span><input type="file" ${accept}>
          </label>
        </div>
        <p class="slides-say" data-prog role="status" hidden></p>
      </div>`;
    const inp=body.querySelector('[data-embed]');
    body.querySelector('form').onsubmit=e=>{ e.preventDefault(); setEmbed(inp.value); };
    const d=body.querySelector('[data-drop]');
    d.ondragover=e=>{ e.preventDefault(); d.classList.add('over'); }; d.ondragleave=()=>d.classList.remove('over');
    d.ondrop=e=>{ e.preventDefault(); d.classList.remove('over'); take([...e.dataTransfer.files]); };
    wireUpload(); win.moreMenu=null;
  }

  function remote(deck){
    body.innerHTML=`<div class="slides" ${deck?'data-deck':'data-live'}>
        ${deck?`<div class="slides-stage"><figure class="slides-now"><img data-now alt="On now"><figcaption>${stageOn?'On screen':'Now'} <b data-slide-counter></b></figcaption></figure>
            <figure class="slides-then"><img data-then alt="Up next"><span data-end>${I('tick')}Last slide</span><figcaption>Next</figcaption></figure></div>
          <div class="thumb-strip" data-thumbs></div>`
        :`<div class="slides-live">${I('slides')}<b>${stageOn?'Your slides are on the screen':'Your slides are ready'}</b><p>Tap the slide itself, or its own arrows, to move on.</p><small>${esc(SLIDE_EMBED.replace(/^https?:\/\//,'').slice(0,60))}</small></div>`}
        <p class="slides-say" data-prog role="status" hidden></p>
        <div class="row slides-foot">
          ${deck?`<button class="btn" data-prev aria-label="Slide before">${I('left')}</button>`:''}
          <button class="btn primary" data-toggle>${I(stageOn?'x':'play')}${stageOn?'End show':'Show on screen'}</button>
          ${deck?`<button class="btn" data-next aria-label="Next slide">${I('right')}</button><label class="btn sm ghost slides-file">Change slides<input type="file" ${accept}></label>`:`<button class="btn" data-change>Change link</button>`}
          <button class="btn sm ghost danger" data-clear>${I('trash')}Remove</button>
        </div>
      </div>`;
    const $=s=>body.querySelector(s);
    $('[data-toggle]').onclick=()=>showing(!stageOn);
    if(deck){
      SLIDES.forEach((src,i)=>{ const t=document.createElement('button'); t.className='thumb'; t.setAttribute('aria-label','Slide '+(i+1)); t.innerHTML=`<img src="${src}" alt=""><span>${i+1}</span>`; t.onclick=()=>gotoSlide(i); $('[data-thumbs]').append(t); });
      $('[data-prev]').onclick=()=>gotoSlide(slideIdx-1); $('[data-next]').onclick=()=>gotoSlide(slideIdx+1);
      $('[data-now]').onclick=$('[data-then]').onclick=()=>gotoSlide(slideIdx+1);
      wireUpload(); updateController();
    }
    const drop=()=>{ SLIDES=[]; slideIdx=0; SLIDE_EMBED=''; Store.set('slide_embed',''); showing(false); };
    $('[data-clear]').onclick=drop; if($('[data-change]')) $('[data-change]').onclick=drop;
    win.moreMenu=()=>{
      const el=document.createElement('div'), more=hiddenRows(body,[['[data-prev]','left','Slide before'],['[data-next]','right','Next slide'],['[data-change]','link','Change link'],['.slides-file','copy','Change slides'],['[data-clear]','trash','Remove these slides']]);
      if(more) el.append(more);
      const h=document.createElement('h4'); h.textContent='While slides are on'; el.append(h);
      for(const [k,name] of [['rail','Show the day list'],['notif','Show the bell']]){
        const o=SETTINGS.slideOverlay||{rail:true,notif:true}, row=document.createElement('label'); row.className='check-row slides-ov';
        row.innerHTML=`<span>${name}</span><button class="switch ${o[k]!==false?'on':''}" data-ov="${k}" role="switch" aria-checked="${o[k]!==false}" aria-label="${name}"></button>`;
        row.querySelector('button').onclick=e=>{
          const ov=SETTINGS.slideOverlay||(SETTINGS.slideOverlay={rail:true,notif:true}); ov[k]=!(ov[k]!==false);
          e.currentTarget.classList.toggle('on',ov[k]); e.currentTarget.setAttribute('aria-checked',ov[k]); saveSettings(); applySlideOverlay(); renderSchedule(); };
        el.append(row);
      }
      return el; };
  }

  function wireUpload(){ const fi=body.querySelector('[data-file]'); if(fi) fi.onchange=e=>take([...e.target.files]); }
  function setEmbed(v){
    const url=normalizeEmbed(v); if(!url){ say(v.trim()?'That doesn’t look like a web link. It should start with https://':'Paste the link to your slides first.'); return; }
    SLIDE_EMBED=url; SLIDES=[]; Store.set('slide_embed',url); showing(true);
  }
  async function take(files){
    if(!files.length) return;
    const pdf=files.find(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name)), imgs=files.filter(f=>/^image\//.test(f.type));
    try{
      if(pdf){
        if(typeof pdfjsLib==='undefined') return render('PDFs need the internet, and it couldn’t be reached. Pictures of the pages will still work.');
        say('Opening your PDF…'); await renderPdfToSlides(pdf, say);
      }else if(imgs.length){ const arr=[]; for(const f of imgs) arr.push(await fileToDataURL(f)); SLIDES=arr; }
      else return render('Slides can open a PDF or pictures. That file is something else.');
    }catch(e){ return render(pdf?'That PDF couldn’t be opened. It may be locked, or not finished downloading.':'That picture couldn’t be opened.'); }
    if(SLIDE_EMBED){ SLIDE_EMBED=''; Store.set('slide_embed',''); }
    slideIdx=0; showing(true);
  }
  render();
}

GUIDES.slides = {
  what:'Your slides fill the screen, with the timer, noise meter or any other tool on top.',
  how:[
    '<b>Paste a link</b> from Google Slides or PowerPoint (animations still play), or choose a <b>PDF or pictures</b>.',
    'The window tucks itself away when the show starts. Open Slides again and it’s your remote: what’s on now, what’s next, and every slide.',
    'Move on with the arrows, a tap on the slide, or the <b>← →</b> keys. <b>Esc</b> ends the show.',
    'The three dots choose whether the day list and the bell stay on screen.'
  ],
  tip:'PDFs and pictures stay on this computer and are gone when you close the page. A pasted link is remembered.'
};
