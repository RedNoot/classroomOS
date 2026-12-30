/* ============================================================
   SLIDES — PDF / image deck shown as a full-screen backdrop,
   with OS chrome (schedule, notifications, tools) over the top.
   Decks are held in memory for the session.
   ============================================================ */
let SLIDES=[], slideIdx=0, stageOn=false, SLIDE_EMBED='', slidesFull=false;
let slidesOwnFull=false;   // slides entered native fullscreen itself (vs. app fullscreen already on)
function setSlidesFull(on){
  slidesFull=on;
  document.body.classList.toggle('slides-full', on);
  const b=document.getElementById('slide-full');
  if(b) b.textContent = on ? '🡼 Exit full' : '⛶ Fullscreen';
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
function normalizeEmbed(u){
  u=(u||'').trim();
  if(/\/embed/.test(u)) return u;                       // already an embed URL
  const g=u.match(/docs\.google\.com\/presentation\/d\/([A-Za-z0-9_-]+)/);
  if(g && u.includes('/edit')) return `https://docs.google.com/presentation/d/${g[1]}/embed?start=false&loop=false`;
  return u;                                              // OneDrive / Office / other embed src as-is
}
function applySlideOverlay(){
  const present = stageOn && (SLIDES.length || SLIDE_EMBED);
  const o = SETTINGS.slideOverlay || {rail:true, notif:true};
  document.body.classList.toggle('hide-rail',  present && o.rail===false);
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
  if(imgOn){ img.src=SLIDES[slideIdx]||''; cnt.textContent=(slideIdx+1)+' / '+SLIDES.length; }
  // OS prev/next arrows + counter only make sense for the static image deck
  prev.classList.toggle('nhide',!imgOn); next.classList.toggle('nhide',!imgOn); cnt.classList.toggle('nhide',!imgOn);
  applySlideOverlay();
}
function updateController(){
  const c=document.querySelector('[data-slide-counter]'); if(c)c.textContent=(slideIdx+1)+' / '+SLIDES.length;
  const thumbs=document.querySelectorAll('.thumb'); thumbs.forEach((t,i)=>t.classList.toggle('on',i===slideIdx));
  const act=document.querySelector('.thumb.on'); if(act)act.scrollIntoView({inline:'center',block:'nearest'});
}
function gotoSlide(i){ if(!SLIDES.length)return; slideIdx=Math.max(0,Math.min(SLIDES.length-1,i)); renderStage(); updateController(); }
function fileToDataURL(f){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); }); }
async function renderPdfToSlides(file, prog){
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const buf=await file.arrayBuffer();
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  const out=[];
  for(let p=1;p<=pdf.numPages;p++){
    if(prog) prog.textContent=`Rendering slide ${p} of ${pdf.numPages}…`;
    const page=await pdf.getPage(p);
    const base=page.getViewport({scale:1});
    const scale=Math.min(2, 1500/base.width);
    const vp=page.getViewport({scale});
    const canvas=document.createElement('canvas'); canvas.width=vp.width; canvas.height=vp.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
    out.push(canvas.toDataURL('image/jpeg',0.85));
  }
  SLIDES=out;
  if(prog) prog.textContent=`${SLIDES.length} slides ready.`;
}
function initSlides(){
  function exitStage(){ if(slidesFull) setSlidesFull(false); stageOn=false; renderStage(); refreshOpen(['slides']); }
  document.getElementById('slide-prev').onclick=()=>gotoSlide(slideIdx-1);
  document.getElementById('slide-next').onclick=()=>gotoSlide(slideIdx+1);
  document.getElementById('slide-img').onclick=()=>gotoSlide(slideIdx+1);
  document.getElementById('slide-full').onclick=()=>setSlidesFull(!slidesFull);
  document.getElementById('slide-exit').onclick=exitStage;
  document.addEventListener('keydown',e=>{
    if(!stageOn) return;
    if(e.key==='Escape'){ if(slidesFull){ setSlidesFull(false); return; } exitStage(); return; }
    if(!SLIDES.length || SLIDE_EMBED) return;   // embed decks navigate via their own player
    const tag=(e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea'||e.target.isContentEditable) return;
    if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){ gotoSlide(slideIdx+1); e.preventDefault(); }
    else if(e.key==='ArrowLeft'||e.key==='PageUp'){ gotoSlide(slideIdx-1); e.preventDefault(); }
  });
}

function buildSlides(body){
  function render(){ if(SLIDE_EMBED) embedControls(); else if(SLIDES.length) imageControls(); else chooser(); }

  function chooser(){
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:14px">
        <div class="slide-drop" style="text-align:left">
          <div class="row"><span style="font-size:26px">🎞️</span><b>Embed a live deck — keeps animations</b></div>
          <div class="hint" style="margin:6px 0 10px">In Google Slides: <b>File → Share → Publish to web → Embed</b>, copy the link. In PowerPoint/OneDrive: <b>Embed</b>, copy the iframe src. Paste it here:</div>
          <div class="row"><input class="field" data-embed placeholder="Paste slides embed/share link…" style="flex:1"><button class="btn primary sm" data-embed-go>Use</button></div>
        </div>
        <div class="slide-drop" style="text-align:left;opacity:.9">
          <div class="row"><span style="font-size:22px">🖼️</span><b>Or upload PDF / images</b> <span class="tag" style="background:var(--surface-2);border:1px solid var(--line)">no animations</span></div>
          <div class="hint" style="margin:6px 0 10px">Static fallback for decks without animations.</div>
          <input type="file" accept="application/pdf,image/*" multiple data-file>
        </div>
        <div class="hint" data-prog></div>
      </div>`;
    body.querySelector('[data-embed-go]').onclick=()=>setEmbed(body.querySelector('[data-embed]').value);
    body.querySelector('[data-embed]').onkeydown=e=>{ if(e.key==='Enter')setEmbed(e.target.value); };
    wireUpload();
  }

  function embedControls(){
    const o=SETTINGS.slideOverlay||{rail:true,notif:true};
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn ${stageOn?'primary':''}" data-toggle>${stageOn?'● On screen':'▶ Show on screen'}</button>
          <span class="tag" style="background:var(--good);color:#fff;margin-left:auto">Live · animations on</span></div>
        <div class="hint" style="word-break:break-all">${esc(SLIDE_EMBED)}</div>
        <div class="hint">Advance the deck using its own on-slide controls (click it / its arrows) — animations play through the real presenter engine.</div>
        <div>
          <div class="muted" style="font-weight:800;margin-bottom:6px">Show over slides</div>
          <div class="tool-toggle" style="margin-bottom:6px"><span style="font-size:16px">🗓️</span><span>Schedule rail</span><button class="switch ${o.rail!==false?'on':''}" data-ov="rail"></button></div>
          <div class="tool-toggle"><span style="font-size:16px">🔔</span><span>Notifications</span><button class="switch ${o.notif!==false?'on':''}" data-ov="notif"></button></div>
        </div>
        <div class="row" style="margin-top:auto"><button class="btn sm" data-change>Change link</button><button class="btn sm danger ghost" data-clear>Clear</button></div>
      </div>`;
    body.querySelector('[data-toggle]').onclick=()=>{ stageOn=!stageOn; renderStage(); render(); };
    body.querySelector('[data-change]').onclick=()=>{ SLIDE_EMBED=''; Store.set('slide_embed',''); stageOn=false; renderStage(); render(); };
    body.querySelector('[data-clear]').onclick=()=>{ SLIDE_EMBED=''; Store.set('slide_embed',''); stageOn=false; renderStage(); render(); };
    wireOverlay();
  }

  function imageControls(){
    const o=SETTINGS.slideOverlay||{rail:true,notif:true};
    body.innerHTML=`
      <div style="display:flex;flex-direction:column;height:100%;gap:10px">
        <div class="row"><button class="btn ${stageOn?'primary':''}" data-toggle>${stageOn?'● On screen':'▶ Show on screen'}</button>
          <span class="pill" data-slide-counter style="margin-left:auto">${slideIdx+1} / ${SLIDES.length}</span></div>
        <div class="row" style="justify-content:center"><button class="btn sm" data-prev>‹ Prev</button><button class="btn sm" data-next>Next ›</button></div>
        <div class="thumb-strip" data-thumbs></div>
        <div>
          <div class="muted" style="font-weight:800;margin-bottom:6px">Show over slides</div>
          <div class="tool-toggle" style="margin-bottom:6px"><span style="font-size:16px">🗓️</span><span>Schedule rail</span><button class="switch ${o.rail!==false?'on':''}" data-ov="rail"></button></div>
          <div class="tool-toggle"><span style="font-size:16px">🔔</span><span>Notifications</span><button class="switch ${o.notif!==false?'on':''}" data-ov="notif"></button></div>
        </div>
        <div class="row"><input type="file" accept="application/pdf,image/*" multiple data-file style="flex:1"><button class="btn sm danger ghost" data-clear>Clear</button></div>
        <div class="hint" data-prog>Tip: arrow keys ← → flick through · Esc hides. Open any tool to layer it over the deck.</div>
      </div>`;
    const ts=body.querySelector('[data-thumbs]');
    SLIDES.forEach((src,i)=>{ const t=document.createElement('div'); t.className='thumb'+(i===slideIdx?' on':''); t.innerHTML=`<img src="${src}">`; t.onclick=()=>gotoSlide(i); ts.appendChild(t); });
    body.querySelector('[data-toggle]').onclick=()=>{ stageOn=!stageOn; renderStage(); render(); };
    body.querySelector('[data-prev]').onclick=()=>gotoSlide(slideIdx-1);
    body.querySelector('[data-next]').onclick=()=>gotoSlide(slideIdx+1);
    body.querySelector('[data-clear]').onclick=()=>{ SLIDES=[]; slideIdx=0; stageOn=false; renderStage(); render(); };
    wireOverlay(); wireUpload();
  }

  function wireOverlay(){
    body.querySelectorAll('[data-ov]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.ov; const ov=SETTINGS.slideOverlay||(SETTINGS.slideOverlay={rail:true,notif:true});
      ov[k] = !(ov[k]!==false); b.classList.toggle('on', ov[k]); saveSettings(); applySlideOverlay();
    });
  }
  function wireUpload(){
    const fi=body.querySelector('[data-file]'); if(!fi)return;
    fi.onchange=async e=>{ const files=[...e.target.files]; if(files.length) await loadFiles(files); render(); };
  }
  function setEmbed(v){
    const url=normalizeEmbed(v); if(!url){ return; }
    SLIDE_EMBED=url; SLIDES=[]; Store.set('slide_embed',url); stageOn=true; renderStage(); render();
  }
  async function loadFiles(files){
    const prog=body.querySelector('[data-prog]');
    const pdf=files.find(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name));
    if(pdf){
      if(typeof pdfjsLib==='undefined'){ if(prog)prog.innerHTML='📵 <b>PDF engine didn\'t load.</b> It needs an internet connection, and is often blocked when the file is opened straight from your computer. Upload page images instead, or host the app at a web address (see Settings → Your data).'; return; }
      try{ await renderPdfToSlides(pdf, prog); SLIDE_EMBED=''; slideIdx=0; stageOn=true; renderStage(); }
      catch(e){ if(prog)prog.textContent='Could not read that PDF.'; }
      return;
    }
    const imgs=files.filter(f=>/^image\//.test(f.type));
    if(imgs.length){ const arr=[]; for(const f of imgs){ arr.push(await fileToDataURL(f)); } SLIDES=arr; SLIDE_EMBED=''; slideIdx=0; stageOn=true; renderStage(); }
  }
  render();
}
