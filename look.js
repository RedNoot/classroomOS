/* Classroom OS: the shared look, for every tool. Icons, colour sets, and the few bits of movement.
   Loaded before the page's own script. Colours themselves live in theme.css. */

/* ---------- icons: solid shapes on a 24 grid. Use I('timer') inside a template string. ---------- */
const ICONS={
  /* tools: the name is the tool's id */
  timer:'<path d="M9 1h6v3H9z"/><path fill-rule="evenodd" d="M12 5a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3v6l4.5 3A6 6 0 1 1 12 8Z"/>',
  names:'<path fill-rule="evenodd" d="M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Zm2.5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm4.5 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/>',
  groups:'<circle cx="8" cy="7" r="4"/><circle cx="17" cy="8.5" r="3"/><path d="M1 21c0-5 3-8 7-8s7 3 7 8ZM16.5 21c0-3-.8-5.5-2.3-7.3.8-.5 1.7-.7 2.8-.7 3.5 0 6 2.7 6 8Z"/>',
  queue:'<path d="M7 11V4.5a1.5 1.5 0 0 1 3 0V10h.7V2.5a1.5 1.5 0 0 1 3 0V10h.7V4a1.5 1.5 0 0 1 3 0v8h.6V8a1.4 1.4 0 0 1 2.9 0v7c0 5-3 8-7.5 8-4 0-5.8-2-7.5-5l-3-5.2c-.9-1.7 1.2-3 2.5-1.7Z"/>',
  points:'<path d="m12 1.5 3.3 6.8 7.4 1-5.4 5.2 1.3 7.4L12 18.4l-6.6 3.5 1.3-7.4L1.3 9.3l7.4-1Z"/>',
  noise:'<path d="M2 9h5l7-6v18l-7-6H2zM17 7.5c2.7 2.4 2.7 6.6 0 9zM19.5 4c5 4 5 12 0 16l-1.4-1.6c3.9-3.2 3.9-9.6 0-12.8z"/>',
  grid:'<path fill-rule="evenodd" d="M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm1 4v3h4V6Zm6 0v3h8V6Zm-6 5v3h7v-3Zm9 0v3h5v-3Zm-9 5v3h3v-3Zm5 0v3h9v-3Z"/>',
  settings:'<path d="M2 5h9v3H2zM17 5h5v3h-5zM2 16h4v3H2zM12 16h10v3H12z"/><circle cx="14" cy="6.5" r="4"/><circle cx="9" cy="17.5" r="4"/>',
  task:'<path fill-rule="evenodd" d="M9 1h6v2h4a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4ZM7.5 9v2.5h9V9Zm0 5v2.5h6V14Z"/>',
  spinner:'<path d="M9 0h6l-3 5z"/><path fill-rule="evenodd" d="M12 4a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 2.3a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4Z"/><path d="M12 13.5V6.3a7.2 7.2 0 0 1 6.24 3.6zM12 13.5l6.24 3.6A7.2 7.2 0 0 1 12 20.7zM12 13.5l-6.24 3.6a7.2 7.2 0 0 1 0-7.2z"/>',
  dice:'<path fill-rule="evenodd" d="M3 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Zm1.9 2.3a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Zm6.2 6.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"/><path fill-rule="evenodd" d="M11 1h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4v-4a4 4 0 0 0-4-4H9V3a2 2 0 0 1 2-2Zm7 3.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"/>',
  scoreboard:'<path fill-rule="evenodd" d="M6 1h12v2h4v5a5 5 0 0 1-5 5 6 6 0 0 1-3.5 2.7V19H18v4H6v-4h4.5v-3.3A6 6 0 0 1 7 13a5 5 0 0 1-5-5V3h4Zm0 5H4.7v2c0 .9.5 1.7 1.3 2.1Zm12 0v4.1c.8-.4 1.3-1.2 1.3-2.1V6Z"/>',
  jobs:'<path d="M20.5 1 23 3.5l-7.2 7.2-2.5-2.5zM11.5 8.5l4 4c1 3.5-1 8-5 10.5L1 13.5c2.5-4 7-6 10.5-5z"/>',
  behavior:'<path fill-rule="evenodd" d="M4 1h13a2 2 0 0 1 2 2v5.5l-8 8V21H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm2 4v2.5h9V5Zm0 5v2.5h5V10Z"/><path d="M21 9.5l2.7 2.7-8.5 8.8-3.2.7.6-3.2z"/>',
  pomodoro:'<path d="M12 7C5 4 1 8.5 1 14c0 5.5 4.5 9 11 9s11-3.5 11-9S19 4 12 7Z"/><path d="M12 5.5 6 4l4.5-1.5L12 0l1.5 2.5L18 4z"/>',
  countdown:'<path d="M4 1h16v3h-1.5c0 4-2 6-4.5 8 2.5 2 4.5 4 4.5 8H20v3H4v-3h1.5c0-4 2-6 4.5-8-2.5-2-4.5-4-4.5-8H4z"/>',
  settle:'<path d="M21.5 15.5A10.5 10.5 0 1 1 9 1.5a9 9 0 0 0 12.5 14Z"/>',
  activity:'<circle cx="12" cy="12" r="5.2"/><path d="M10.5 0h3v4.5h-3zM10.5 19.5h3V24h-3zM0 10.5h4.5v3H0zM19.5 10.5H24v3h-4.5zM2.5 4.6l2.1-2.1 3.2 3.2-2.1 2.1zM16.2 18.3l2.1-2.1 3.2 3.2-2.1 2.1zM19.4 2.5l2.1 2.1-3.2 3.2-2.1-2.1zM5.7 16.2l2.1 2.1-3.2 3.2-2.1-2.1z"/>',
  reminders:'<path d="M1 6.5 6 2l1.8 2-5 4.5zM23 6.5 18 2l-1.8 2 5 4.5z"/><path fill-rule="evenodd" d="M12 4a9 9 0 0 1 6.5 15.2l2 2.8-2 1.5-2.3-2.5a9 9 0 0 1-8.4 0l-2.3 2.5-2-1.5 2-2.8A9 9 0 0 1 12 4Zm-1.5 4v6l4.5 2.7 1.5-2.4-3-1.8V8Z"/>',
  forms:'<path fill-rule="evenodd" d="M2 2h8v8H2Zm2.5 2.5v3h3v-3ZM14 2h8v8h-8Zm2.5 2.5v3h3v-3ZM2 14h8v8H2Zm2.5 2.5v3h3v-3Z"/><path d="M14 14h3v3h-3zM19 14h3v3h-3zM16.5 16.5h3v3h-3zM14 19h3v3h-3zM19 19h3v3h-3z"/>',
  slides:'<path fill-rule="evenodd" d="M1 2h22v3h-1.5v12h-8v1.3l4.5 4h-4.3L12 20.8 10.3 22.3H6l4.5-4V17h-8V5H1Zm8.5 5v7.5l6.5-3.7Z"/>',
  cork:'<path d="M7.5 1h9v2.8l-1.5 1V10l4 4v2.8h-5.3V22L12 24l-1.7-2v-5.2H5V14l4-4V4.8l-1.5-1z"/>',
  seating:'<path d="M5 1h3.5v11H17a2.5 2.5 0 0 1 2.5 2.5V23H16v-6H8.5v6H5z"/>',
  schedule:'<path fill-rule="evenodd" d="M6 1h3v2h6V1h3v2h2a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2zM5 9v10h14V9Z"/>',
  /* everything else */
  look:'<path fill-rule="evenodd" d="M12 2C6 2 2 6.5 2 12s4.5 10 9 10c2.5 0 2.7-2 1.7-3.3-1-1.5 0-3.2 1.8-3.2H18c2.5 0 4-2 4-4.5C22 6 17.5 2 12 2ZM7 9.5a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4ZM11 5a1.7 1.7 0 1 1 0 3.4A1.7 1.7 0 0 1 11 5Zm6 2a1.7 1.7 0 1 1 0 3.4A1.7 1.7 0 0 1 17 7Z"/>',
  read:'<path d="M2 4c4-1 7 0 9 2v15c-2-2-5-3-9-2zM22 4c-4-1-7 0-9 2v15c2-2 5-3 9-2z"/>',
  backup:'<path fill-rule="evenodd" d="M3 2h14l5 5v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a1 1 0 0 1 1-1Zm4 2v5h9V4Zm5 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/>',
  share:'<path d="M12 1l6 6h-4v8h-4V7H6zM2 13h4v5h12v-5h4v9H2z"/>',
  help:'<path fill-rule="evenodd" d="M12 1a10 10 0 0 0-8.7 15L2 22l6-1.5A10 10 0 1 0 12 1Zm-1.6 15h3.2v3h-3.2Zm0-1.5c0-3 3-3 3-5 0-1-.6-1.5-1.5-1.5S10.3 8.7 10 10l-2.8-.8C7.7 6.7 9.4 5 12 5s4.6 1.5 4.6 4.2c0 3-3 3.3-3 5.3Z"/>',
  wrench:'<path d="M21.5 6.5 18 10l-4-4 3.5-3.5a6 6 0 0 0-8 7.5L2 17.5 6.5 22 14 14.5a6 6 0 0 0 7.5-8Z"/>',
  min:'<path d="M3 10.3h18v3.5H3z"/>',
  max:'<path fill-rule="evenodd" d="M3 3h18v18H3Zm3 3v12h12V6Z"/>',
  unmax:'<path fill-rule="evenodd" d="M8 2h14v14h-5v5H3V7h5Zm3 5h6v6h2V5h-8Zm-5 3v8h8v-8Z"/>',
  x:'<path d="m5.5 3 6.5 6.5L18.5 3 21 5.5 14.5 12l6.5 6.5-2.5 2.5-6.5-6.5L5.5 21 3 18.5 9.5 12 3 5.5z"/>',
  down:'<path d="M2 7h20L12 19z"/>', up:'<path d="M2 17h20L12 5z"/>', left:'<path d="M17 2v20L5 12z"/>', right:'<path d="M7 2v20l12-10z"/>',
  back:'<path d="M11 3v6h11v6H11v6L1 12z"/>',
  tick:'<path d="m2 13 3-3 4.5 4.5L19 4l3 3L9.5 20z"/>',
  tidy:'<path d="M2 2h9v20H2zM13 2h9v9h-9zM13 13h9v9h-9z"/>',
  halves:'<path d="M2 3h9v18H2zM13 3h9v18h-9z"/>', stacked:'<path d="M2 2h20v9H2zM2 13h20v9H2z"/>', quarters:'<path d="M2 2h9v9H2zM13 2h9v9h-9zM2 13h9v9H2zM13 13h9v9h-9z"/>', fill:'<path d="M2 3h20v18H2z"/>',
  lock:'<path fill-rule="evenodd" d="M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10Zm3 0h6V7a3 3 0 0 0-6 0Z"/>',
  dots:'<circle cx="4.5" cy="12" r="2.6"/><circle cx="12" cy="12" r="2.6"/><circle cx="19.5" cy="12" r="2.6"/>',
  more:'<path d="M2 2h9v9H2zM13 2h9v9h-9zM2 13h9v9H2zM16 13h3v3h3v3h-3v3h-3v-3h-3v-3h3z"/>',
  undo:'<path d="M9 2.5V8h6a7 7 0 0 1 0 14H6v-3.7h9a3.3 3.3 0 0 0 0-6.6H9v5.5L1 9.9z"/>',
  redo:'<path d="M15 2.5V8H9a7 7 0 0 0 0 14h9v-3.7H9a3.3 3.3 0 0 1 0-6.6h6v5.5l8-7.3z"/>',
  full:'<path d="M2 2h8v3.5H5.5V10H2zM14 2h8v8h-3.5V5.5H14zM2 14h3.5v4.5H10V22H2zM18.5 14H22v8h-8v-3.5h4.5z"/>',
  unfull:'<path d="M6.5 2H10v8H2V6.5h4.5zM14 2h3.5v4.5H22V10h-8zM2 14h8v8H6.5v-4.5H2zM14 14h8v3.5h-4.5V22H14z"/>',
  bell:'<path d="M12 .8a2 2 0 0 1 2 2c3.5 1 5 3.5 5 7.5 0 3.5 1 5 3 6.5v2H2v-2c2-1.5 3-3 3-6.5 0-4 1.5-6.5 5-7.5a2 2 0 0 1 2-2ZM8.8 20.3h6.4a3.2 3.2 0 0 1-6.4 0Z"/>',
  copy:'<path d="M2 2h13v4.5H9A2.5 2.5 0 0 0 6.5 9v6H2z"/><path d="M9 9h13v13H9z"/>',
  cards:'<path d="M1.5 5.5h10V21h-10zM13.5 3.3 22.5 5.7l-4 15-5-1.3z"/>',
  pencil:'<path d="M17 1.5 22.5 7 8 21.5 1 23l1.5-7z"/>',
  play:'<path d="M5 2v20l16-10z"/>', pause:'<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>',
  plus:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  search:'<path fill-rule="evenodd" d="M10 1a9 9 0 1 0 5 16.5l5.5 5.5 2.5-2.5-5.5-5.5A9 9 0 0 0 10 1Zm0 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"/>',
  trash:'<path d="M8 1h8v2.5h5.5V7h-19V3.5H8zM4 8.5h16L18.5 23h-13z"/>',
  link:'<path d="M13.5 2H22v8.5h-3.5V8L12 14.5 9.5 12 16 5.5h-2.5zM2 5h8.5v3.5h-5v10h10v-5H19V22H2z"/>',
  again:'<path d="M12 2a10 10 0 1 0 9.8 12h-3.7A6.5 6.5 0 1 1 16 7.3L12.5 11H22V1.5l-3.4 3.3A10 10 0 0 0 12 2Z"/>',
};
const I=n=>`<svg class="i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[n]||''}</svg>`;
/* the coloured square with an icon that stands for a tool in the dock, menus and guides */
const tile=(id,extra='')=>`<span class="tile" style="--c:var(--${id})${extra}">${I(id)}</span>`;

/* ---------- colour sets a teacher can choose. The names are what is saved, so never rename a key. ---------- */
const THEMES={
  daylight:{name:'Lorikeet', note:'Bright, for a sunny room'},
  dusk:{name:'Dusk', note:'Dark, for a dim room'},
  meadow:{name:'Meadow', note:'Soft greens'},
  sunset:{name:'Sunset', note:'Warm and low'},
};
const NAME_SIZES=[[1,'Big'],[1.15,'Bigger'],[1.3,'Huge']];

/* ---------- movement. Everything that moves asks still() first. ---------- */
const still=()=>document.documentElement.dataset.calm==='1'||matchMedia('(prefers-reduced-motion:reduce)').matches;
/* paper confetti for a real moment (a name picked, a goal reached). `from` is the element it bursts out of. */
function party(from){
  if(still()||document.hidden) return;
  const css=getComputedStyle(document.documentElement), cols=['--timer','--names','--groups','--queue','--noise'].map(n=>css.getPropertyValue(n).trim()||'#fff');
  document.querySelector('canvas.party')?.remove();
  const c=document.createElement('canvas'); c.className='party'; c.width=innerWidth; c.height=innerHeight;
  (document.fullscreenElement||document.body).appendChild(c);   // a full-screen tool only shows what's inside it
  const x=c.getContext('2d'), r=from.getBoundingClientRect(), cx=r.x+r.width/2, cy=r.y+r.height*.45;
  const p=Array.from({length:110},(_,i)=>({x:cx,y:cy,vx:(Math.random()-.5)*r.width/18,vy:-4-Math.random()*13,w:8+Math.random()*12,h:6+Math.random()*9,a:Math.random()*7,s:(Math.random()-.5)*.35,c:cols[i%5]}));
  let n=0;
  (function step(){
    x.clearRect(0,0,c.width,c.height);
    for(const q of p){ q.vy+=.38; q.vx*=.985; q.x+=q.vx; q.y+=q.vy; q.a+=q.s; x.save(); x.translate(q.x,q.y); x.rotate(q.a); x.scale(1,Math.abs(Math.cos(q.a*1.7))+.15); x.fillStyle=q.c; x.fillRect(-q.w/2,-q.h/2,q.w,q.h); x.restore(); }
    if(++n<110&&c.isConnected) requestAnimationFrame(step); else c.remove();
  })();
}
/* Lists read from the back of the room: words in a .big-list or [data-grow] get as big as the window allows (up to 1.9x),
   never smaller than their normal size. The size reaches the CSS as --fit. */
/* A tool's row of buttons stays one row, so the board above it keeps the height. Things marked data-drop="1", "2"… leave the
   row in that order when there isn't room. Each of them must be in the tool's win.moreMenu (hiddenRows finds the hidden ones).
   A window taller than it is wide (a phone, or half a screen) has height to spare, so there the row may wrap, unless it is data-strip="one". */
function fitStrips(win){
  win.querySelectorAll('[data-strip]').forEach(el=>{
    const extra=[...el.querySelectorAll('[data-drop]')].sort((a,b)=>a.dataset.drop-b.dataset.drop); extra.forEach(x=>x.classList.remove('no-room'));
    const b=el.closest('.win-body'), tall=el.dataset.strip!=='one'&&!!b&&b.clientHeight>b.clientWidth; el.classList.toggle('wraps',tall); if(tall) return;
    if(!el.clientWidth) return; const cs=getComputedStyle(el), room=el.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
    const full=()=>{ const on=[...el.children].filter(x=>x.offsetWidth); return on.length&&Math.max(...on.map(x=>x.offsetLeft+x.offsetWidth))-Math.min(...on.map(x=>x.offsetLeft))>room+1; };
    for(const x of extra){ if(!full()) break; x.classList.add('no-room'); }
  });
}
function growLists(win){
  fitStrips(win);
  win.querySelectorAll('.big-list,[data-grow]').forEach(el=>{
    if(!el.clientHeight) return;
    let f=1.9; el.classList.add('sizing');   // while measuring, a long word pokes out instead of breaking, so it counts as too big
    const over=()=>el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1||[...el.querySelectorAll('.nm')].some(x=>x.scrollWidth>x.clientWidth+1);
    for(;;f=Math.round((f-.1)*10)/10){ el.style.setProperty('--fit',f); if(f<=1||!over()) break; }
    el.classList.remove('sizing');
  });
}
