/* ============================================================
   APP: SETTINGS
   A page of big cards, each opening one section. Every section is built once and then shown or hidden, so nothing typed is
   lost on the way back. To add a setting: put a line in its section here, and its words in SETTING_CARDS so search finds it.
   Open one from anywhere with openSettings('backup').
   ============================================================ */
const SETTING_CARDS = {   // icon, the card's colour, words the search also knows
  class: {name:'Class list', icon:'groups', c:'groups', wide:true, find:'students names edit paste add remove', sum:()=>STUDENTS.length?`${MyApps.inClass()&&!demoMode?MyApps.className()+', ':''}${STUDENTS.length} students`:'No names yet: start here'},
  look:  {name:'Look', icon:'look', c:'names', wide:true, find:'theme colour color accent size bigger names daylight lorikeet dusk dark meadow sunset', sum:()=>`${(THEMES[SETTINGS.theme]||THEMES.daylight).name}, names ${(NAME_SIZES.find(n=>n[0]===SETTINGS.nameSize)||NAME_SIZES[0])[1].toLowerCase()}`},
  tools: {name:'Tools', icon:'more', c:'points', find:'dock hide show turn off on order '+Object.values(APPS).map(a=>a.name).join(' '), sum:()=>{ const n=DEFAULT_ORDER.filter(toolOn).length; return n===DEFAULT_ORDER.length?`All ${n} showing`:`${n} of ${DEFAULT_ORDER.length} showing`; }},
  day:   {name:'The day', icon:'schedule', c:'queue', find:'schedule timetable subject cards sessions rail list side left right bell times notifications reminders browser pop-ups popups', sum:()=>{ const l=todayList(), a=activeIndex(l,hmNow()); return a>=0&&l[a]?`${l[a].label} now${l[a+1]?', '+l[a+1].label+' next':''}`:l.length?`${l.length} sessions today`:'No timetable yet'; }},
  read:  {name:'Reading and motion', icon:'read', c:'noise', find:'accessibility dyslexia font calm animation keyboard shortcuts keys', sum:()=>[SETTINGS.dysFont&&'Dyslexia-friendly font',SETTINGS.calm&&'Calm screen'].filter(Boolean).join(', ')||'Font, calm screen, shortcuts'},
  backup:{name:'Backup', icon:'backup', c:'timer', find:'data restore save folder storage where saved privacy', sum:()=>SETTINGS.bkMode==='folder'?'Every day, to your folder':SETTINGS.bkMode==='download'?'When you ask':'Not backed up yet'},
  share: {name:'Share your setup', icon:'share', c:'slides', find:'transfer export import code copy another teacher computer', sum:()=>'Send it, or load one'},
  help:  {name:'Help and about', icon:'help', c:'settle', find:'feedback sample classroom setup again privacy bug report crash guide', sum:()=>'Sample class, feedback, privacy'},
  adv:   {name:'Advanced', icon:'wrench', c:'settings', find:'reset wipe delete everything test report', sum:()=>'Reset everything'},
};
function openSettings(sec){
  openApp('settings');
  const w=winsOf('settings')[0]; if(w&&w.showSection) w.showSection(sec||'');
}
function buildSettings(body, win){
  const line=(label,note,control)=>`<div class="set-line"><span>${label}${note?`<small>${note}</small>`:''}</span>${control||''}</div>`;
  const PANES={
    class:`<textarea class="field" data-class placeholder="Paste your students: commas, or one on each line&#10;Ava, Ben, Chloe, Dev" aria-label="Class list"></textarea>
      <div class="row"><button class="btn primary" data-save-class>Save class list</button>
        <button class="btn" data-edit-students>${I('pencil')}Edit students</button><b data-class-count></b></div>
      <p class="hint">Every tool uses this one list: Name picker, Groups, Points, Seating, Jobs and the rest.</p>`,
    look:`<div class="set-pals" data-themes></div>
      ${line('Size of names','Every list of students changes straight away',`<div class="seg" data-name-size>${NAME_SIZES.map(([v,l])=>`<button data-v="${v}">${l}</button>`).join('')}</div>`)}
      <div class="set-names" aria-hidden="true">${(STUDENTS.length?STUDENTS:['Ava','Ben','Chloe','Dev','Ella','Finn']).slice(0,6).map(n=>`<span>${esc(n)}</span>`).join('')}</div>
      ${line('Accent colour','The session that’s on now, and main buttons outside the tools',`<div class="row"><input type="color" data-accent value="#ffd83d" aria-label="Accent colour"><button class="btn sm" data-accent-reset>Use the theme’s</button></div>`)}`,
    tools:`<p class="hint">Turn off the ones you never use. To change the order, drag the pictures in the bar at the bottom.</p><div class="set-tools" data-tools></div>`,
    day:`${line('Your timetable','Each weekday’s sessions and times. The one you’re in lights up by itself',`<button class="btn primary" data-edit-sched>Edit schedule</button>`)}
      ${line('Subject cards','Cards you make once and drag onto a session',`<button class="btn" data-edit-subj>${I('cards')}Subject cards</button>`)}
      ${line('Show the day down the side','Or press S. On an iPad or phone it waits behind the clock',`<button class="switch" data-sched-on aria-label="Show the day down the side"></button>`)}
      ${line('Which side','',`<div class="seg" data-sched-side><button data-v="left">Left</button><button data-v="right">Right</button></div>`)}
      ${line('Browser pop-ups for notifications','<span data-pushhint></span>',`<div class="seg" data-pushmode><button data-pm="off" title="No browser pop-ups">Off</button><button data-pm="reminders" title="Only timed reminders pop up">Reminders</button><button data-pm="all" title="Every notification pops up">All</button></div>`)}`,
    read:`${line('Dyslexia-friendly font','The whole screen changes to OpenDyslexic, with more space between letters and lines',`<button class="switch" data-dys aria-label="Dyslexia-friendly font"></button>`)}
      ${line('Calm screen','No confetti, and nothing slides or shakes',`<button class="switch" data-calm-set aria-label="Calm screen"></button>`)}
      ${line('Keyboard shortcuts','Or press <kbd>?</kbd> any time',`<button class="btn" data-keys>See them all</button>`)}`,
    backup:`<div class="set-box" data-bk-status></div>
      <div class="row"><button class="btn primary" data-bk-folder></button><button class="btn" data-bk-now>${I('backup')}Back up now</button><button class="btn" data-bk-restore>Restore from file…</button></div>
      <h4>Where it’s saved</h4><div data-storage-info></div>`,
    share:`<p>Set up one screen, then send it to another teacher or computer. The schedule, reminders, class list and more travel in one code.</p>
      <div class="row"><button class="btn primary" data-export>${I('share')}Export setup</button><button class="btn" data-import>Import setup</button></div>`,
    help:`${line('Sample classroom','<span data-demo-note>A full pretend class to explore. Nothing is saved, and your own setup comes back when you leave</span>',`<button class="btn primary" data-demo>Open it</button>`)}
      ${line('Run setup again','The questions from the first time you opened this',`<button class="btn" data-rerun>Run setup</button>`)}
      ${line('Tell us something','A problem, or an idea',`<button class="btn" data-bug>Send feedback</button>`)}
      <p class="hint">If something breaks, an anonymous crash report is sent automatically so it can be fixed. It never includes student names.</p>
      <div class="row ma-made"><a href="/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://robmakes.app" target="_blank" rel="noopener" aria-label="Made by RedNut"><img src="./rednut-pill.svg" alt="made by rednut"></a></div>`,
    adv:`<div data-test-row>${line('Test the crash reports','<span data-test-stat>Sends one pretend problem</span>',`<button class="btn" data-test-hook>Send a test report</button>`)}</div>
      ${line('Reset everything','Clears the class list, points, reminders, colours and everything else on this computer. If you’re signed in with My apps it signs you out, and what’s saved to your account stays there',`<button class="btn danger" data-wipe>Reset everything</button>`)}`,
  };
  body.innerHTML=`<div class="set">
    <div class="set-home"><input class="field" type="search" placeholder="Find a setting" aria-label="Find a setting" data-find>
      <div class="set-cards"></div></div>
    ${Object.entries(PANES).map(([k,html])=>`<section class="set-sec" data-c data-sec="${k}" style="--c:var(--${SETTING_CARDS[k].c})" hidden>
      <div class="set-back"><button class="btn" data-back>${I('back')}All settings</button><h3>${SETTING_CARDS[k].name}</h3></div><div class="set-pane">${html}</div></section>`).join('')}</div>`;
  const home=body.querySelector('.set-home'), cards=body.querySelector('.set-cards'), find=body.querySelector('[data-find]');
  function drawCards(){
    const q=find.value.trim().toLowerCase();
    const hits=Object.entries(SETTING_CARDS).filter(([,c])=>!q||(c.name+' '+c.find+' '+c.sum()).toLowerCase().includes(q));
    cards.classList.toggle('few',!!q);
    cards.innerHTML=hits.map(([k,c])=>`<button class="set-card${c.wide&&!q?' wide':''}" data-card="${k}" style="--c:var(--${c.c})">${I(c.icon)}<b>${c.name}</b><small>${esc(c.sum())}</small></button>`).join('')
      ||`<p>Nothing called “${esc(find.value.trim())}”. Try “timetable” or “backup”.</p>`;
    cards.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>show(b.dataset.card));
  }
  function show(sec){
    if(!PANES[sec]) sec='';
    win.dataset.sec=sec;   // so a redraw (a class change, say) comes back to the same place
    body.querySelectorAll('.set-sec').forEach(x=>x.hidden=x.dataset.sec!==sec);
    home.hidden=!!sec; if(!sec) drawCards(); if(sec==='day') paintPush();   // the browser's permission may have changed since
  }
  win.showSection=show; find.oninput=drawCards;
  body.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show(''));
  // schedule
  const setSchedSide=v=>body.querySelectorAll('[data-sched-side] button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  setSchedSide(SCHEDULE.side||'left');
  body.querySelectorAll('[data-sched-side] button').forEach(b=>b.onclick=()=>{ SCHEDULE.side=b.dataset.v; Store.set('schedule',SCHEDULE); setSchedSide(b.dataset.v); renderSchedule(); refitMaxed(); });
  const flip=(sel,on,set)=>{ const b=body.querySelector(sel), paint=v=>{ b.classList.toggle('on',v); b.setAttribute('role','switch'); b.setAttribute('aria-checked',v); }; paint(!!on); b.onclick=()=>{ const v=!b.classList.contains('on'); paint(v); set(v); }; };
  flip('[data-sched-on]', schedEnabled&&(schedLevel!=='hidden'||schedLocked), v=>{ schedEnabled=v; SETTINGS.schedEnabled=v; saveSettings(); if(v) setRail(true); else{ renderSchedule(); refitMaxed(); } renderDock(); });
  // browser pop-ups
  const pushHint=body.querySelector('[data-pushhint]'), pushBtns=body.querySelectorAll('[data-pushmode] button');
  function paintPush(){
    const mode=browserNotifyMode(), say=(t,warn)=>{ pushHint.textContent=t; pushHint.classList.toggle('warn',!!warn); };
    pushBtns.forEach(b=>b.classList.toggle('on',b.dataset.pm===mode));
    if(location.protocol==='file:') say('Browser pop-ups need the app to be hosted (not opened from a file).',true);
    else if(typeof Notification==='undefined') say('This browser doesn’t support pop-up notifications.',true);
    else if(mode!=='off'&&Notification.permission==='granted') say('Pop-ups on'+(mode==='reminders'?' for reminders.':' for everything.'));
    else if(Notification.permission==='denied') say('Pop-ups are blocked in your browser settings. Allow notifications for this site to use them.',true);
    else say('Off. Choose Reminders or All to turn them on.');
  }
  pushBtns.forEach(b=>b.onclick=()=>setBrowserNotify(b.dataset.pm,res=>{   // asks the browser straight from the tap, or it may refuse
    paintPush();
    if(res==='denied'){ pushHint.textContent='Your browser blocked notifications. Turn them on for this site in the address bar’s site settings.'; pushHint.classList.add('warn'); }
    else if(res==='granted'&&b.dataset.pm!=='off'){ try{ new Notification('🔔 Classroom OS',{body:'Browser pop-ups are on.',silent:true}); }catch(e){} }
  }));
  body.querySelector('[data-edit-sched]').onclick=()=>openScheduleEditor();
  body.querySelector('[data-edit-subj]').onclick=()=>openSubjectsEditor();
  body.querySelector('[data-export]').onclick=openExportSetup;
  body.querySelector('[data-import]').onclick=openImportSetup;
  // themes
  const tg=body.querySelector('[data-themes]');
  // class list
  const cl=body.querySelector('[data-class]'), clc=body.querySelector('[data-class-count]');
  cl.value=STUDENTS.join(', '); clc.textContent=`${STUDENTS.length} students`;
  if(MyApps.inClass()&&!demoMode){
    cl.style.display='none'; body.querySelector('[data-save-class]').style.display='none';
    clc.textContent=`${MyApps.className()}: ${STUDENTS.length} students, from My apps`;
  }
  body.querySelector('[data-save-class]').onclick=()=>{
    STUDENTS=parseCSV(cl.value); Store.set('students',STUDENTS);
    clc.textContent=`Saved: ${STUDENTS.length} students`;
    refreshOpen(['names','groups','queue','points','behavior','grid','seating']);
  };
  body.querySelector('[data-edit-students]').onclick=()=>{
    openStudentEditor(()=>{ cl.value=STUDENTS.join(', '); clc.textContent=`${STUDENTS.length} students`;
      refreshOpen(['names','groups','queue','points','behavior','grid','seating']); });
  };
  Object.entries(THEMES).forEach(([key,t])=>{
    const now=THEMES[SETTINGS.theme]?SETTINGS.theme:'daylight';
    const b=document.createElement('button'); b.className='set-pal'; b.dataset.themeKey=key; b.setAttribute('aria-pressed',now===key);
    b.innerHTML=`<span class="pv" data-theme="${key}">${['timer','names','queue','groups','noise'].map((c,i)=>`<i style="background:var(--${c});height:${[45,72,56,82,38][i]}%"></i>`).join('')}</span><b>${t.name}<small>${t.note}</small></b>`;
    b.onclick=()=>{ SETTINGS.theme=key; applyTheme(); saveSettings(); tg.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b)); };
    tg.appendChild(b);
  });
  // size of names
  const sizes=body.querySelectorAll('[data-name-size] button'), paintSize=()=>sizes.forEach(b=>b.classList.toggle('on',+b.dataset.v===(SETTINGS.nameSize||1)));
  sizes.forEach(b=>b.onclick=()=>{ SETTINGS.nameSize=+b.dataset.v; saveSettings(); applyTheme(); paintSize(); }); paintSize();
  // accent
  const ac=body.querySelector('[data-accent]');
  if(SETTINGS.accent)ac.value=SETTINGS.accent;
  ac.oninput=()=>{SETTINGS.accent=ac.value;applyTheme();saveSettings();};
  body.querySelector('[data-accent-reset]').onclick=()=>{SETTINGS.accent=null;applyTheme();saveSettings();};
  // dyslexia-friendly font
  flip('[data-dys]', SETTINGS.dysFont, v=>{ SETTINGS.dysFont=v; applyTheme(); saveSettings(); });
  flip('[data-calm-set]', SETTINGS.calm, v=>{ SETTINGS.calm=v; applyTheme(); saveSettings(); });
  body.querySelector('[data-keys]').onclick=()=>shortcutsHelp();
  // where the data actually lives — teachers need to know this, and to back it up
  const si=body.querySelector('[data-storage-info]');
  if(si){
    const kind=storageKind();
    let html = kind==='memory'
      ? '<b>Nothing is being saved.</b> Your browser is blocking storage (private/incognito mode, or storage disabled). Anything you set up will be lost when you close this tab. Try a normal window, or export your setup before you finish.'
      : (kind==='local'
        ? MyApps.signedIn() ? 'You’re signed in with <b>My apps</b>. Points, seating, jobs, forms, your timetable and the look of things are saved to your account, so they’re on your other computers too. <b>Behaviour notes, reminders, the cork board and sticky notes stay on this computer.</b> <a href="/privacy" target="_blank" rel="noopener">Privacy</a>'
        : 'Saved in <b>this browser, on this computer only</b> — never uploaded, no account needed. It stays until you clear your browsing data. Different computer or browser = a fresh copy, so <b>export your setup</b> to move or back it up.'
        : 'Running in the preview sandbox. Download the file and open it in a browser for saving that lasts.');
    const {issues}=capsSummary();
    if(IS_FILE){
      html += '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)">Opened as a <b>file on this computer</b>. '
        + (issues.length ? 'Your browser is blocking: <b>'+esc(issues.join(', '))+'</b>. ' : '')
        + 'Hosting it at a web address unlocks these.</div>';
    }
    si.innerHTML=html;
  }
  const rr=body.querySelector('[data-rerun]');
  if(rr) rr.onclick=()=>openWelcome();
  // ---- backup ----
  const bkStat=body.querySelector('[data-bk-status]');
  const bkFolder=body.querySelector('[data-bk-folder]');
  const bkNow=body.querySelector('[data-bk-now]');
  function paintBackup(){
    if(!bkStat) return;
    const last=SETTINGS.bkLast;
    const ago = last ? (()=>{ const h=Math.floor((Date.now()-last)/3600000);
      if(h<1) return 'just now'; if(h<24) return h+' hour'+(h===1?'':'s')+' ago';
      const d=Math.floor(h/24); return d+' day'+(d===1?'':'s')+' ago'; })() : null;
    if(SETTINGS.bkMode==='folder'){
      bkStat.innerHTML='Backing up <b>automatically once a day</b> to your chosen folder.'
        + (ago?` Last backup: <b>${ago}</b>.`:'')
        + '<br>If you picked a OneDrive or Drive folder, your setup also follows you between computers.';
    } else if(SETTINGS.bkMode==='download'){
      bkStat.innerHTML='Manual backups to your <b>Downloads</b> folder.'
        + (ago?` Last backup: <b>${ago}</b>.`:' <b>No backup yet.</b>')
        + (FSA_OK?'<br>Tip: choose a folder below for hands-off daily backups.':'');
    } else {
      bkStat.innerHTML='<b>No backups yet.</b> If you clear your browsing data, your class list, schedule and seating would be <b>gone for good</b>.'
        + (FSA_OK?' Choose a backup folder to fix this in one click.':' Save a backup file to protect your setup.');
    }
    if(bkFolder){
      bkFolder.style.display = FSA_OK ? '' : 'none';
      bkFolder.textContent = SETTINGS.bkMode==='folder' ? 'Change backup folder' : 'Choose backup folder';
    }
    bkStat.classList.toggle('bad',!SETTINGS.bkMode||SETTINGS.bkMode==='none');
    if(bkNow) bkNow.style.display = (SETTINGS.bkMode==='folder') ? 'none' : '';
  }
  if(bkFolder) bkFolder.onclick=async()=>{
    const ok=await chooseBackupFolder();
    paintBackup();
    if(ok) pushNote({emoji:'💾', title:'Backup folder set', msg:'Your setup will be saved there automatically, once a day.'});
  };
  if(bkNow) bkNow.onclick=async()=>{
    SETTINGS.bkMode = SETTINGS.bkMode==='folder' ? 'folder' : 'download';
    saveSettings(); await downloadBackup(); paintBackup();
  };
  const bkRes=body.querySelector('[data-bk-restore]');
  if(bkRes) bkRes.onclick=()=>pickRestoreFile();
  const bug=body.querySelector('[data-bug]');
  if(bug) bug.onclick=()=>reportBug();
  // send a test report so the pipeline can be verified without waiting for a real crash
  const tRow=body.querySelector('[data-test-row]');
  if(tRow) tRow.style.display=window.AppReporter?'':'none';   // hide if the kit didn't load
  const tBtn=body.querySelector('[data-test-hook]'), tStat=body.querySelector('[data-test-stat]');
  if(tBtn) tBtn.onclick=async()=>{
    tBtn.disabled=true; tStat.textContent='Sending…';
    const ok=!!(await AppReporter.report('error', {
      message:'Test report from Settings — if you can read this, reporting works.',
      context:{ where:'Settings' },
    }));
    tStat.innerHTML = ok ? 'Sent. Check your Discord channel.'
                         : 'That didn’t send. The webhook may be wrong, deleted, or you\'re offline.';
    tBtn.disabled=false;
  };
  paintBackup();
  const dm=body.querySelector('[data-demo]');
  if(dm) dm.onclick=()=>{
    if(demoMode){ exitDemo(); refreshOpen(['settings']); return; }   // already in demo → back to real setup
    const real = STUDENTS.length || (SCHEDULE.days && Object.keys(SCHEDULE.days).length);
    const msg = real
      ? 'Load the sample classroom?\n\nYour own setup is safe — nothing in the demo is saved. Reload the page any time to come back to it.'
      : 'Load the sample classroom to explore?';
    if(confirm(msg)) startDemo();
  };
  const dn=body.querySelector('[data-demo-note]');
  if(dn && demoMode) dn.innerHTML='<b>You\'re in it now.</b> Nothing here is saved. Leave to go back to your own setup';
  if(dm && demoMode) dm.textContent='Exit sample';
  // tools
  const tt=body.querySelector('[data-tools]');
  DEFAULT_ORDER.forEach(id=>{
    const on=toolOn(id), row=document.createElement('label'); row.className='set-tool'; row.dataset.tool=id;
    row.innerHTML=`${tile(id)}<span>${esc(APPS[id].name)}</span><button class="switch ${on?'on':''}" role="switch" aria-checked="${on}" aria-label="${esc(APPS[id].name)}"></button>`;
    row.querySelector('.switch').onclick=function(){
      const nowOn=!this.classList.contains('on');
      this.classList.toggle('on',nowOn); this.setAttribute('aria-checked',nowOn);
      SETTINGS.enabled[id]=nowOn;saveSettings();renderDock();
    };
    tt.appendChild(row);
  });
  body.querySelector('[data-wipe]').onclick=async()=>{
    if(!confirm('Reset all Classroom OS data? This cannot be undone.'))return;
    if(!(await MyApps.beforeWipe()))return;
    for(const k of ['settings','students','activities','reminders','spinner','jobs','jobassign','points','behavior','task','countdown','grid','seen','weather','schedule','notes','fl_forms','fl_resp','forms_moved','scoreboard','dice','slide_embed','cork','seating','subjects','sched_tpl','coach_seen']){
      await Store.del(k);
    }
    await MyApps.wipe();
    location.reload();
  };
  show(win.dataset.sec||'');
}
