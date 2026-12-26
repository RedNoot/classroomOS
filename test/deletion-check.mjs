/* The deletion check (Rob, 2026-12-07). Every app must pass it before it goes live on Accounts.
   Run it from the app's own end-to-end test, with a local Accounts (`wrangler dev`, DEV_LOGIN=1) and the app running.

   import { deletionCheck } from './accounts/deletion-check.mjs';
   await deletionCheck({
     accountsBase: 'http://localhost:8797',
     teacher,                  // a signed-in Accounts test client for the teacher (get/post/del with their cookie)
     ids: { teacher, student, cls, keep?, merge? },  // Accounts ids: the teacher; a student in cls; optional: a student in cls AND another class;
                               // optional merge: { from, into, gone, kept, moved }: join class `from` into class `into`, where
                               // student `gone` becomes `kept`; moved: async () => true once kept has gone's progress
     holds: async (kind, id) => true|false, // does the APP still hold anything for this 'teacher'|'student'|'class' id?
     teacherOnly: true,         // ONLY for an app without classes (registered --no-classes): ids is { teacher }, steps 1 and 2 are skipped
     poke: async () => {},                  // POST the app's /api/accounts/poke (what Accounts' daily job does)
   });

   Before calling, make the app hold real data for all four ids (a round played, progress saved, a class picked).
   What it checks, in order:
     1. Binning a student or class changes nothing in the app's saved data (it can still come back for 7 days).
     2. When the bin empties, the app deletes everything for that student, and for the class, but NOT for a student
        who is also in another class (Accounts sends them separately, only if they're really gone).
     3. When the teacher deletes their account, the app forgets the teacher (name, email, sessions).
   Throws with a plain message on the first failure. */
export async function deletionCheck({ accountsBase, teacher, ids, holds, poke, teacherOnly = false }) {
  const clean = async days => {
    const r = await fetch(`${accountsBase}/api/dev/clean`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: Date.now() + days * 86400e3 }),
    });
    if (!r.ok) throw new Error(`Accounts dev clean-up refused (${r.status}): is DEV_LOGIN=1 set?`);
  };
  if (teacherOnly ? (ids.student || ids.cls || ids.keep || ids.merge) : !(ids.student && ids.cls)) {
    throw new Error('Deletion check: give ids.student and ids.cls, or teacherOnly: true with just ids.teacher for an app without classes.');
  }
  const must = async (kind, id, want, when) => {
    if ((await holds(kind, id)) !== want) throw new Error(`Deletion check: after ${when}, the app ${want ? 'lost' : 'still holds'} data for ${kind} ${id}.`);
  };
  for (const [k, id] of [['teacher', ids.teacher], ['student', ids.student], ['student', ids.keep], ['class', ids.cls]]) if (id) await must(k, id, true, 'setup');

  // 0. Two copies of a class are joined: progress moves to the kept child before the emptied class is deleted.
  if (ids.merge) {
    const m = ids.merge;
    const j = await teacher.post(`/api/classes/${m.into}/join`, { from: m.from });
    if (j.status !== 200) throw new Error(`Couldn't join the classes (${j.status} ${j.data?.err || ''})`);
    await poke();
    await must('student', m.kept, true, 'joining two classes');
    await must('student', m.gone, false, 'joining two classes');
    await must('class', m.into, true, 'joining two classes');
    await must('class', m.from, false, 'joining two classes');
    if (m.moved && !(await m.moved())) throw new Error("Deletion check: after joining two classes, the kept child doesn't have the other copy's progress. Apply merges before deletions.");
  }

  let r;
  if (!teacherOnly) {
  // 1. Into the bin: nothing is deleted yet.
  r = await teacher.del(`/api/students/${ids.student}`);
  if (r.status !== 200) throw new Error(`Couldn't bin the student (${r.status})`);
  await poke();
  await must('student', ids.student, true, 'binning a student (it can still come back)');

  // 2. The bin empties: the student goes from the app.
  await clean(8); await poke();
  await must('student', ids.student, false, 'the bin emptied');
  await must('class', ids.cls, true, "a student's bin emptied");

  r = await teacher.del(`/api/classes/${ids.cls}`);
  if (r.status !== 200) throw new Error(`Couldn't bin the class (${r.status})`);
  await poke();
  await must('class', ids.cls, true, 'binning a class');
  await clean(8); await poke();
  await must('class', ids.cls, false, "the class's bin emptied");
  if (ids.keep) await must('student', ids.keep, true, "the class's bin emptied (this student is also in another class, so is kept)");
  }

  // 3. The teacher deletes their account.
  r = await teacher.post('/api/me/delete', { confirm: 'DELETE' });
  if (r.status !== 200) throw new Error(`Couldn't delete the teacher's account (${r.status} ${r.data?.err || ''})`);
  await poke();
  await must('teacher', ids.teacher, false, 'the teacher deleted their account');
  return true;
}
