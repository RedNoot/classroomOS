/* Classroom OS's owner door: what the Owner Console (owner.robmakes.app) may see and do here.
   The console reaches it only through a service binding (OwnerApi in index.js), never the internet.
   Contract: D:\OwnerConsole\docs\CONTRACT.md. Counts only: no student names, or anything a teacher typed ever leave this file.

   A customer is a My apps school, or a teacher on their own ({ kind:'local', id:'own:<teacher>' }): a row in `spaces`.
   "Active this week" = students in a class a teacher opened in the last 7 days. */
import { runPurgeSteps } from './owner-door.js';
import { now, dir, DAY } from './util.js';

const n = x => Number(x) || 0;
const CLASSES = 'SELECT id FROM classes WHERE space_id = ?1';
const TEACHERS = 'SELECT id FROM teachers WHERE space_id = ?1';
/* The customer's students: in one of their classes, now or before, and in nobody else's. */
const KIDS = `SELECT m.student_id FROM class_students m WHERE m.class_id IN (${CLASSES})
  AND NOT EXISTS (SELECT 1 FROM class_students o WHERE o.student_id = m.student_id AND o.class_id NOT IN (${CLASSES}))`;
const CUSTOMERS = `SELECT z.id, z.name, z.school_id, z.created, z.locked,
    (SELECT COUNT(*) FROM teachers t WHERE t.space_id = z.id) AS teachers,
    (SELECT COUNT(*) FROM classes c WHERE c.space_id = z.id) AS classes,
    (SELECT COUNT(DISTINCT m.student_id) FROM class_students m JOIN classes c ON c.id = m.class_id WHERE c.space_id = z.id AND m.removed_at IS NULL) AS students,
    (SELECT COUNT(DISTINCT m.student_id) FROM class_students m JOIN classes c ON c.id = m.class_id WHERE c.space_id = z.id AND m.removed_at IS NULL
       AND c.last_active >= ?1) AS active_week,
    (SELECT email FROM teachers t WHERE t.space_id = z.id LIMIT 1) AS email,
    MAX(COALESCE((SELECT MAX(t.last_seen) FROM teachers t WHERE t.space_id = z.id), 0),
        COALESCE((SELECT MAX(c.last_active) FROM classes c WHERE c.space_id = z.id), 0)) AS last_active
  FROM spaces z`;
const toItem = r => ({
  id:r.id, accountsSchoolId:r.school_id || null,
  name:!r.school_id && r.email && r.email !== r.name ? `${r.name} (${r.email})` : r.name,
  createdAt:n(r.created) || null, lastActive:n(r.last_active) || null,
  teachers:n(r.teachers), classes:n(r.classes), students:n(r.students), activeWeek:n(r.active_week), locked:!!r.locked,
});

/* Bottom up. [what the console calls it, table, its key, which rows] */
const STEPS = [
  ['Form answers', 'answers', 'round_id, id', `round_id IN (SELECT id FROM rounds WHERE class_id IN (${CLASSES}) OR teacher_id IN (${TEACHERS}))`],
  ['Forms shown', 'rounds', 'id', `class_id IN (${CLASSES}) OR teacher_id IN (${TEACHERS})`],
  ['Forms', 'forms', 'id', `teacher_id IN (${TEACHERS})`],
  ['Points, seating, jobs and boards', 'docs', 'teacher_id, class_id, key', `class_id IN (${CLASSES}) OR teacher_id IN (${TEACHERS})`],
  ['Timetables and set-up', 'shared', 'teacher_id, key', `teacher_id IN (${TEACHERS})`],
  ['Ticks', 'access', 'teacher_id, class_id', `class_id IN (${CLASSES}) OR teacher_id IN (${TEACHERS})`],
  // the ones only this customer has go before the class lists that say so
  ['Students', 'students', 'id', `id IN (${KIDS}) OR (id NOT IN (SELECT student_id FROM class_students) AND ?1 IS NOT NULL)`],
  ['Class lists', 'class_students', 'class_id, student_id', `class_id IN (${CLASSES})`],
  ['Classes', 'classes', 'id', 'space_id = ?1'],
  ['Teacher sign-ins', 'sessions', 'token_hash', `teacher_id IN (${TEACHERS})`],
  ['Teachers', 'teachers', 'id', 'space_id = ?1'],
  ['School', 'spaces', 'id', 'id = ?1'],
];

/* Run inside the directory (`this`). */
export const ownerMethods = {
  ownerId(ref){
    if(!ref || typeof ref.id !== 'string' || !ref.id || !['accounts', 'local'].includes(ref.kind)) return null;
    return this.one(`SELECT id FROM spaces WHERE ${ref.kind === 'accounts' ? 'school_id' : 'id'} = ?`, ref.id)?.id ?? null;
  },
  ownerList(cursor, max){
    const rows = this.all(`${CUSTOMERS} WHERE ?2 IS NULL OR z.id > ?2 ORDER BY z.id LIMIT ?3`, now() - 7 * DAY, cursor, max + 1), page = rows.slice(0, max);
    return { items:page.map(toItem), cursor:rows.length > max ? page[page.length - 1].id : null };
  },
  ownerOne(id){
    const r = this.one(`${CUSTOMERS} WHERE z.id = ?2`, now() - 7 * DAY, id);
    if(!r) return null;
    const c = this.one(`SELECT COUNT(DISTINCT class_id) AS used FROM docs WHERE class_id IN (${CLASSES})`, id);
    return { ...toItem(r), detail:{ 'Classes in use':n(c.used) } };
  },
  ownerStats(){
    const r = this.one(`SELECT (SELECT COUNT(*) FROM spaces) AS customers, (SELECT COUNT(*) FROM teachers) AS teachers, (SELECT COUNT(*) FROM classes) AS classes,
      (SELECT COUNT(DISTINCT student_id) FROM class_students WHERE removed_at IS NULL) AS students,
      (SELECT COUNT(DISTINCT m.student_id) FROM class_students m JOIN classes c ON c.id = m.class_id WHERE m.removed_at IS NULL AND c.last_active >= ?1) AS active_week,
      (SELECT COUNT(*) FROM classes WHERE last_active >= ?1) AS week,
      (SELECT COUNT(*) FROM rounds WHERE created >= ?1) AS shown, (SELECT COUNT(*) FROM answers WHERE at >= ?1) AS answers`, now() - 7 * DAY);
    return { customers:n(r.customers), teachers:n(r.teachers), classes:n(r.classes), students:n(r.students), activeWeek:n(r.active_week), extra:{ 'Classes this week':n(r.week), 'Forms shown this week':n(r.shown), 'Form answers this week':n(r.answers) } };
  },
  /* Signs the customer's teachers out and shuts their classes until unlocked. Nothing is deleted. */
  ownerLock(id, locked){
    this.run('UPDATE spaces SET locked = ? WHERE id = ?', locked ? 1 : 0, id);
    if(locked) this.run(`DELETE FROM sessions WHERE teacher_id IN (${TEACHERS})`, id);
  },
  ownerCount(i, id){ return this.one(`SELECT COUNT(*) AS c FROM ${STEPS[i][1]} WHERE ${STEPS[i][3]}`, id).c; },
  ownerRemove(i, id, max){
    const [, table, key, where] = STEPS[i], rows = this.all(`SELECT ${key} FROM ${table} WHERE ${where} LIMIT ?2`, id, max), keys = key.split(', ');
    for(const r of rows) this.run(`DELETE FROM ${table} WHERE ${keys.map(k => k + ' = ?').join(' AND ')}`, ...keys.map(k => r[k]));
    return rows.length;
  },
};

export function ownerDoor(env){
  const d = (name, ...args) => dir(env, name, ...args);
  return {
    async info(){ return { app:'classroomos', version:String(env.APP_VERSION || '0-dev'), unit:'school', canPurge:true }; },
    list:({ cursor = null, limit = 100 } = {}) => d('ownerList', cursor, Math.max(1, Math.min(500, Number(limit) || 100))),
    stats:() => d('ownerStats'),
    async usage(ref){ const id = await d('ownerId', ref); return id ? d('ownerOne', id) : null; },
    async lock(ref, locked){ const id = await d('ownerId', ref); if(id) await d('ownerLock', id, !!locked); return { ok:true }; },
    /* Everything held for the customer. Safe to repeat. */
    async purge(ref, opts = {}){
      const id = await d('ownerId', ref);
      if(!id) return { counts:{}, done:true, ...(opts.dryRun ? {} : { rows:0 }) };
      return runPurgeSteps(STEPS.map(([label], i) => ({ label, count:() => d('ownerCount', i, id), remove:max => d('ownerRemove', i, id, max) })), opts);
    },
  };
}
