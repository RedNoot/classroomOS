/* ============================================================
   APP: TASK GRID
   Task boards have their own app now (taskgrid.robmakes.app), and it does far more. This is the way there.
   Boards made here before are left alone in the saved data (GRID), so they're still in a copy or a backup.
   ============================================================ */
const TASKGRID='https://taskgrid.robmakes.app';
function buildTaskGrid(body){
  body.dataset.nofit='1';
  const old=!demoMode&&GRID.boards.some(b=>Object.values(b.status||{}).some(n=>n>0));   // a board they really used
  body.innerHTML=`<div class="tg"><a class="tg-pic" href="${TASKGRID}" target="_blank" rel="noopener" aria-label="Open TaskGrid"><img src="./tools/tg-teacher.jpg" alt="TaskGrid with a class of 28: who is on which step, and who needs you" width="891" height="557"></a>
      <div class="tg-words"><h2>Task boards have their own app</h2>
        <p>TaskGrid shows every student’s step, and who needs help or a check. Students move themselves along on their own iPad.</p>
        <div class="row"><a class="btn primary" href="${TASKGRID}" target="_blank" rel="noopener">Open TaskGrid</a><span>Sign in with My apps. Your classes are already there.</span></div>
        ${old?`<p class="tg-old">Boards you made here are still saved. ${MyApps.inClass()?'<b>Save a copy of everything</b> in the class menu has them.':'They’re in your backup file, in <b>Settings</b>.'}</p>`:''}</div></div>`;
  const img=body.querySelector('img'); img.onerror=()=>img.parentNode.remove();   // no internet
}
/* An iPad that still opens the old ?grid=student link. */
function gridHasMoved(){
  document.body.classList.add('grid-student-mode');
  const d=document.createElement('div'); d.id='grid-student'; d.innerHTML=`<div class="empty">${I('grid')}<b>This board has moved</b><p>Ask your teacher for the new link.</p></div>`;
  document.body.appendChild(d);
}

GUIDES.grid = {
  what:'Task boards now live in TaskGrid, their own app.',
  how:['<b>Open TaskGrid</b> and sign in with My apps, the same as here.','Make a task with its steps, then let students move themselves along on their iPads.','Keep it open in another tab beside Classroom OS.'],
};
