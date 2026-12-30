/* ============================================================
   APP: SETTINGS
   ============================================================ */
function buildSettings(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;gap:16px">
      <div>
        <div style="font-weight:900;margin-bottom:8px">Class list</div>
        <textarea class="field" data-class placeholder="Paste your students — commas or one per line&#10;e.g. Ava, Ben, Chloe, Dev" style="min-height:90px"></textarea>
        <div class="row" style="margin-top:6px">
          <button class="btn primary sm" data-save-class>Save class list</button>
          <button class="btn sm" data-edit-students>✎ Edit students</button>
          <span class="hint" data-class-count></span>
        </div>
        <div class="hint" style="margin-top:4px">Shared by every tool — Name Picker, Groups, Points, Behaviour and the Task Grid all use this list.</div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Theme</div>
        <div class="theme-grid" data-themes></div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Accent colour</div>
        <div class="row">
          <input type="color" data-accent value="#3a8dde" style="width:50px;height:38px;border:none;background:none;border-radius:10px">
          <button class="btn sm" data-accent-reset>Use theme default</button>
        </div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Reading &amp; accessibility</div>
        <div class="tool-toggle"><span style="font-size:16px">🔤</span><span>Dyslexia-friendly font</span><button class="switch" data-dys></button></div>
        <div class="hint" style="margin-top:6px">Switches the whole screen to a rounded, easier-to-track typeface with extra letter and line spacing. Uses OpenDyslexic if it's installed on this computer, otherwise a similar friendly fallback.</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-keys>⌨️ Keyboard shortcuts</button>
          <span class="hint">Or press <kbd>?</kbd> any time.</span></div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Your data</div>
        <div class="hint" data-storage-info></div>
        <div style="font-weight:900;margin:14px 0 6px">Backup</div>
        <div class="hint" data-bk-status></div>
        <div class="row" style="margin-top:8px;flex-wrap:wrap">
          <button class="btn sm" data-bk-folder></button>
          <button class="btn sm" data-bk-now>💾 Back up now</button>
          <button class="btn sm" data-bk-restore>📂 Restore from file…</button>
        </div>
        <div class="row" style="margin-top:14px"><button class="btn sm" data-rerun>🚀 Run setup again</button>
          <button class="btn sm" data-demo>🎓 Sample classroom</button>
          <button class="btn sm" data-bug>💬 Send feedback</button></div>
        <div class="row ma-made" style="margin-top:12px"><a href="/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://robmakes.app" target="_blank" rel="noopener" aria-label="Made by RedNut"><img src="./rednut-pill.svg" alt="made by rednut"></a></div>
        <div class="hint" style="margin-top:10px">If something breaks, an anonymous crash report is sent automatically so it can be fixed (never includes student names).</div>
        <div class="row" style="margin-top:8px" data-test-row>
          <button class="btn sm ghost" data-test-hook>🧪 Send a test report</button>
          <span class="hint" data-test-stat></span>
        </div>
        <div class="hint" style="margin-top:6px" data-demo-note>Loads a full example class to explore. Nothing is saved — exit any time and you'll be right back where you were.</div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Tools in the dock</div>
        <div class="hint" style="margin:-4px 0 8px">Toggle tools on/off here. Drag the icons in the dock itself to reorder them.</div>
        <div data-tools style="display:flex;flex-direction:column;gap:6px"></div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Daily schedule</div>
        <div class="row" style="margin-bottom:8px">
          <span class="muted">Rail side:</span>
          <div class="seg" data-sched-side><button data-v="left">Left</button><button data-v="right">Right</button></div>
          <button class="btn sm" data-edit-sched style="margin-left:auto">🗓️ Edit schedule</button>
        </div>
        <div class="row" style="margin-bottom:8px"><button class="btn sm" data-edit-subj>🎴 Subject cards…</button>
          <span class="hint">Reusable subject cards you drag into sessions.</span></div>
        <div class="hint">Set each weekday's sessions and times. The rail auto-highlights the current session.</div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Backend (sync across devices) <span data-fl-status>${liteBadge()}</span></div>
        <div class="hint" style="margin-bottom:8px">Without this the app runs in <b>◐ Lite mode</b> — everything still works, but only on this device. Adding a backend turns on: <b>Forms & QR</b> responses, the <b>📲 task-grid iPad view</b>, and sharing a board between your laptop and a tablet. See PUBLISHING.md for the setup.</div>
        <input class="field" data-sb-url placeholder="Supabase project URL (https://xxxx.supabase.co)" style="margin-bottom:6px">
        <input class="field" data-sb-key placeholder="Supabase anon key" style="margin-bottom:6px">
        <input class="field" data-form-page placeholder="Student form page URL (where form.html is hosted)" style="margin-bottom:6px">
        <button class="btn primary sm" data-save-backend>Save backend</button>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Share / transfer setup</div>
        <div class="hint" style="margin-bottom:8px">Preload a screen, then send it to another teacher — schedule, reminders, class list and more travel in one code.</div>
        <div class="row"><button class="btn sm" data-export>📤 Export setup</button><button class="btn sm" data-import>📥 Import setup</button></div>
      </div>
      <div>
        <div style="font-weight:900;margin-bottom:8px">Data</div>
        <button class="btn sm danger" data-wipe>Reset everything</button>
        <div class="hint" style="margin-top:6px">Clears class list, points, reminders, themes — everything on this computer. If you’re signed in with My apps it signs you out, and what’s saved to your account stays there.</div>
      </div>
    </div>`;
  // schedule
  const setSchedSide=v=>body.querySelectorAll('[data-sched-side] button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  setSchedSide(SCHEDULE.side||'left');
  body.querySelectorAll('[data-sched-side] button').forEach(b=>b.onclick=()=>{ SCHEDULE.side=b.dataset.v; Store.set('schedule',SCHEDULE); setSchedSide(b.dataset.v); renderSchedule(); });
  body.querySelector('[data-edit-sched]').onclick=()=>openScheduleEditor();
  body.querySelector('[data-edit-subj]').onclick=()=>openSubjectsEditor();
  body.querySelector('[data-export]').onclick=openExportSetup;
  body.querySelector('[data-import]').onclick=openImportSetup;
  // backend
  const sbUrl=body.querySelector('[data-sb-url]'), sbKey=body.querySelector('[data-sb-key]'), formPage=body.querySelector('[data-form-page]');
  const flStatus=body.querySelector('[data-fl-status]');
  sbUrl.value=SETTINGS.sbUrl||''; sbKey.value=SETTINGS.sbKey||''; formPage.value=SETTINGS.formPage||'';
  function flStat(){ flStatus.innerHTML = liteBadge(); }
  flStat();
  body.querySelector('[data-save-backend]').onclick=()=>{
    SETTINGS.sbUrl=sbUrl.value.trim(); SETTINGS.sbKey=sbKey.value.trim(); SETTINGS.formPage=formPage.value.trim();
    // refresh every tool whose lite/connected state just changed
    saveSettings(); flStat(); refreshOpen(['forms','grid']);
    body.querySelector('[data-save-backend]').textContent='Saved ✓';
    setTimeout(()=>{ const b=body.querySelector('[data-save-backend]'); if(b)b.textContent='Save backend'; },1500);
  };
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
    clc.textContent=`${STUDENTS.length} students saved ✓`;
    refreshOpen(['names','groups','queue','points','behavior','grid','seating']);
  };
  body.querySelector('[data-edit-students]').onclick=()=>{
    openStudentEditor(()=>{ cl.value=STUDENTS.join(', '); clc.textContent=`${STUDENTS.length} students`;
      refreshOpen(['names','groups','queue','points','behavior','grid','seating']); });
  };
  Object.entries(THEMES).forEach(([key,t])=>{
    const tile=document.createElement('div');tile.className='theme-tile'+(SETTINGS.theme===key?' on':'');
    tile.innerHTML=`<span>${t.name}</span><div class="swatches">${t.sw.map(c=>`<span class="swatch" style="background:${c}"></span>`).join('')}</div>`;
    tile.onclick=()=>{SETTINGS.theme=key;applyTheme();saveSettings();
      tg.querySelectorAll('.theme-tile').forEach(x=>x.classList.remove('on'));tile.classList.add('on');};
    tg.appendChild(tile);
  });
  // accent
  const ac=body.querySelector('[data-accent]');
  if(SETTINGS.accent)ac.value=SETTINGS.accent;
  ac.oninput=()=>{SETTINGS.accent=ac.value;applyTheme();saveSettings();};
  body.querySelector('[data-accent-reset]').onclick=()=>{SETTINGS.accent=null;applyTheme();saveSettings();};
  // dyslexia-friendly font
  const dys=body.querySelector('[data-dys]');
  dys.classList.toggle('on', !!SETTINGS.dysFont);
  dys.onclick=()=>{ SETTINGS.dysFont=!SETTINGS.dysFont; dys.classList.toggle('on', !!SETTINGS.dysFont); applyTheme(); saveSettings(); };
  body.querySelector('[data-keys]').onclick=()=>shortcutsHelp();
  // where the data actually lives — teachers need to know this, and to back it up
  const si=body.querySelector('[data-storage-info]');
  if(si){
    const kind=storageKind();
    let html = kind==='memory'
      ? '⚠️ <b>Nothing is being saved.</b> Your browser is blocking storage (private/incognito mode, or storage disabled). Anything you set up will be lost when you close this tab. Try a normal window, or export your setup before you finish.'
      : (kind==='local'
        ? MyApps.signedIn() ? 'You’re signed in with <b>My apps</b>. Points, seating, jobs, task boards, your timetable and the look of things are saved to your account, so they’re on your other computers too. <b>Behaviour notes, reminders, the cork board and sticky notes stay on this computer.</b> <a href="/privacy" target="_blank" rel="noopener">Privacy</a>'
        : 'Saved in <b>this browser, on this computer only</b> — never uploaded, no account needed. It stays until you clear your browsing data. Different computer or browser = a fresh copy, so <b>export your setup</b> to move or back it up.'
        : 'Running in the preview sandbox. Download the file and open it in a browser for saving that lasts.');
    const {issues}=capsSummary();
    if(IS_FILE){
      html += '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)">📂 Opened as a <b>file on this computer</b>. '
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
      bkStat.innerHTML='✅ Backing up <b>automatically once a day</b> to your chosen folder.'
        + (ago?` Last backup: <b>${ago}</b>.`:'')
        + '<br>If you picked a OneDrive or Drive folder, your setup also follows you between computers.';
    } else if(SETTINGS.bkMode==='download'){
      bkStat.innerHTML='📁 Manual backups to your <b>Downloads</b> folder.'
        + (ago?` Last backup: <b>${ago}</b>.`:' <b>No backup yet.</b>')
        + (FSA_OK?'<br>Tip: choose a folder below for hands-off daily backups.':'');
    } else {
      bkStat.innerHTML='⚠️ <b>No backups.</b> If you clear your browsing data, your class list, schedule and seating would be <b>gone for good</b>.'
        + (FSA_OK?' Choose a backup folder to fix this in one click.':' Save a backup file to protect your setup.');
    }
    if(bkFolder){
      bkFolder.style.display = FSA_OK ? '' : 'none';
      bkFolder.textContent = SETTINGS.bkMode==='folder' ? '📂 Change backup folder' : '📂 Choose backup folder';
    }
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
    tStat.innerHTML = ok ? '✅ Sent — check your Discord channel.'
                         : '❌ Failed. The webhook may be wrong, deleted, or you\'re offline.';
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
  if(dn && demoMode) dn.innerHTML='🎓 <b>You\'re in the sample classroom.</b> Nothing here is saved — exit to return to your own setup.';
  if(dm && demoMode) dm.textContent='↩ Exit sample';
  // tools
  const tt=body.querySelector('[data-tools]');
  fullOrder().forEach(id=>{
    const on=SETTINGS.enabled[id]!==false;
    const row=document.createElement('div');row.className='tool-toggle';
    row.innerHTML=`<span style="font-size:18px">${APPS[id].emoji}</span><span>${APPS[id].name}</span>
      <button class="switch ${on?'on':''}"></button>`;
    row.querySelector('.switch').onclick=function(){
      const nowOn=!this.classList.contains('on');
      this.classList.toggle('on',nowOn);
      SETTINGS.enabled[id]=nowOn;saveSettings();renderDock();
    };
    tt.appendChild(row);
  });
  body.querySelector('[data-wipe]').onclick=async()=>{
    if(!confirm('Reset all Classroom OS data? This cannot be undone.'))return;
    if(!(await MyApps.beforeWipe()))return;
    for(const k of ['settings','students','activities','reminders','spinner','jobs','jobassign','points','behavior','task','countdown','grid','seen','weather','schedule','notes','fl_forms','fl_resp','scoreboard','dice','slide_embed','cork','seating','subjects','sched_tpl','coach_seen']){
      await Store.del(k);
    }
    await MyApps.wipe();
    location.reload();
  };
}
