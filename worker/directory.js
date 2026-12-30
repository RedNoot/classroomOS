/* The directory: one Durable Object holding everything the server knows. Teachers and their sign-ins, classes and ticks,
   student names, forms and their answers (forms.js), how far My apps' lists of joined and deleted ids have been read, and each teacher's points, seating,
   jobs and task boards for each class (in which students are only ever ids: class-data.js).
   (A normal database would do this job; the Cloudflare account is at its limit of them.)

   It never talks to My apps. The Worker asks My apps, then hands the answer over in one call, and each call is one
   transaction. So a slow My apps never holds this up, and nothing is ever half saved. */
import { DurableObject } from 'cloudflare:workers';
import { HttpError, now, DAY, KEEP_DAYS } from './util.js';
import { reporter } from './report.js';
import { ownerMethods } from './owner.js';
import { FORMS_SCHEMA, formMethods, formUpkeep } from './forms.js';
import '../class-data.js';
const { SERVER_KEYS, SHARED_KEYS, mapStudents, joinCopies, displayNames, toNames, sendable } = globalThis.ClassData;

const SCHEMA = [`
CREATE TABLE spaces (            -- who a class belongs to: a My apps school, or 'own:<teacher>'
  id TEXT PRIMARY KEY, school_id TEXT, name TEXT NOT NULL, locked INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE teachers (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, space_id TEXT, school TEXT, can_make INTEGER NOT NULL DEFAULT 1,
  listed_at INTEGER NOT NULL DEFAULT 0, chosen_at INTEGER, created INTEGER NOT NULL, last_seen INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE sessions (          -- a teacher signed in on one browser. token_hash = sha-256 of the cookie; acct_token lasts an hour
  token_hash TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, expires INTEGER NOT NULL, acct_token TEXT, acct_exp INTEGER) WITHOUT ROWID;
CREATE INDEX sessions_teacher ON sessions(teacher_id);
CREATE TABLE classes (           -- gone_at: its owner's list no longer has it (in the bin, or a pass ran out). Shut, nothing deleted
  id TEXT PRIMARY KEY, name TEXT NOT NULL, owner_id TEXT, space_id TEXT, paid_school INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL, last_active INTEGER NOT NULL, gone_at INTEGER) WITHOUT ROWID;
CREATE INDEX classes_space ON classes(space_id);
CREATE INDEX classes_owner ON classes(owner_id);
CREATE TABLE access (            -- the classes My apps listed for a teacher, and which they ticked here
  teacher_id TEXT NOT NULL, class_id TEXT NOT NULL, picked INTEGER NOT NULL DEFAULT 0, is_new INTEGER NOT NULL DEFAULT 0,
  shared INTEGER NOT NULL DEFAULT 0, can_delete INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (teacher_id, class_id)) WITHOUT ROWID;
CREATE INDEX access_class ON access(class_id);
CREATE TABLE students (id TEXT PRIMARY KEY, first TEXT NOT NULL, initial TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE class_students (    -- removed_at: left the class. Their points and seat wait in case they come back
  class_id TEXT NOT NULL, student_id TEXT NOT NULL, removed_at INTEGER, PRIMARY KEY (class_id, student_id)) WITHOUT ROWID;
CREATE INDEX class_students_student ON class_students(student_id);
CREATE TABLE docs (              -- one teacher's points, seating, jobs or task boards for one class. Never shared with another teacher.
                                 -- rev goes up with every change, so an old copy on another computer can't quietly win
  teacher_id TEXT NOT NULL, class_id TEXT NOT NULL, key TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, used INTEGER NOT NULL,
  PRIMARY KEY (teacher_id, class_id, key)) WITHOUT ROWID;
CREATE INDEX docs_class ON docs(class_id);
CREATE TABLE shared (            -- one teacher's timetable, look and tool set-up. No student data
  teacher_id TEXT NOT NULL, key TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (teacher_id, key)) WITHOUT ROWID;
`, FORMS_SCHEMA];

/* A class nobody may open: paused in the Owner Console, or gone from its owner's list. `c` is the classes table. */
const OPEN = 'c.gone_at IS NULL AND NOT EXISTS (SELECT 1 FROM spaces z WHERE z.id = c.space_id AND z.locked = 1)';
/* What a teacher may open: ticked, and their own or on the School plan (Rob, 24 Dec 2026). `a` is access. */
const MINE = `a.picked = 1 AND (c.owner_id = a.teacher_id OR c.paid_school = 1) AND ${OPEN}`;
const v = k => `json_extract(value, '$.${k}')`;
const IN = 'IN (SELECT value FROM json_each(?))';
const MAX_DOC = 300 * 1024;
class DirectoryObject extends DurableObject {
  constructor(ctx, env){
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.storage.transactionSync(() => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID');
      const at = this.meta('schema');
      SCHEMA.slice(at).forEach(s => this.sql.exec(s));
      if(at < SCHEMA.length) this.setMeta('schema', SCHEMA.length);
    });
  }
  all(sql, ...args){ return this.sql.exec(sql, ...args).toArray(); }
  one(sql, ...args){ return this.all(sql, ...args)[0] || null; }
  run(sql, ...args){ const c = this.sql.exec(sql, ...args); c.toArray(); return c.rowsWritten; }
  meta(key){ return this.one('SELECT n FROM meta WHERE key = ?', key)?.n ?? 0; }
  setMeta(key, n){ this.run('INSERT INTO meta (key, n) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET n = excluded.n WHERE n != excluded.n', key, n); }

  /* Every request comes through here: one method, one transaction. Known refusals come back as
     { err } because an error loses its code on the way out of a Durable Object. */
  async call(name, ...args){
    if(!Object.hasOwn(API, name)) throw new Error('No directory method ' + name);
    let out;
    try{ out = { value:this.ctx.storage.transactionSync(() => API[name].apply(this, args)) }; }
    catch(e){
      if(e instanceof HttpError) return { err:e.code, status:e.status, data:e.data };
      throw e;
    }
    await this.schedule();
    return out;
  }

  roster(classId){
    return this.all('SELECT s.id, s.first, s.initial FROM class_students m JOIN students s ON s.id = m.student_id WHERE m.class_id = ? AND m.removed_at IS NULL ORDER BY s.first COLLATE NOCASE, s.initial', classId);
  }
  left(classId){ return this.all('SELECT student_id AS id FROM class_students WHERE class_id = ? AND removed_at IS NOT NULL', classId).map(r => r.id); }

  /* ---------- once a day ---------- */
  async schedule(){
    const want = Math.max(now() + 1000, this.meta('tidied') + DAY), set = await this.ctx.storage.getAlarm();
    if(set === null || set > want + 1000) await this.ctx.storage.setAlarm(want);
  }
  async alarm(){
    if(this.meta('tidied') + DAY <= now()) this.ctx.storage.transactionSync(() => this.tidy(now()));
    await this.schedule();
  }
  /* Old sign-ins, and what was kept for a class its teacher hasn't opened here for KEEP_DAYS. */
  tidy(t){
    this.setMeta('tidied', t);
    this.run('DELETE FROM sessions WHERE expires < ?', t);
    this.run('DELETE FROM docs WHERE used < ?', t - KEEP_DAYS * DAY);
    this.tidyForms(t);
    this.run(`DELETE FROM spaces WHERE locked = 0 AND id NOT IN (SELECT space_id FROM teachers WHERE space_id IS NOT NULL) AND id NOT IN (SELECT space_id FROM classes WHERE space_id IS NOT NULL)`);
  }

  /* ---------- shared checks ---------- */
  listClasses(teacherId){ return API.myClasses.call(this, teacherId); }
  myClass(teacherId, classId){
    const c = this.one(`SELECT c.*, a.shared, a.can_delete FROM access a JOIN classes c ON c.id = a.class_id WHERE a.teacher_id = ? AND a.class_id = ? AND ${MINE}`, teacherId, String(classId));
    if(!c) throw new HttpError('no-class', 404);
    return c;
  }
  /* My apps' answers take a moment to arrive. If a deletion was read meanwhile, the answer may still name someone who's
     gone, so it's refused and the Worker asks again. */
  fresh(epoch){ if(epoch !== this.meta('deleted')) throw new HttpError('changed', 409); }
}

/* What the Worker can ask for. `this` is the directory. */
const API = {
  epoch(){ return this.meta('deleted'); },

  /* ----- teachers ----- */
  arrive(t){   // someone has just signed in with My apps
    const at = now();
    this.run(`INSERT INTO teachers (id, email, name, created, last_seen) VALUES (?1, ?2, ?3, ?4, ?4)
      ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = COALESCE(excluded.name, name), last_seen = excluded.last_seen`, t.id, t.email, t.name, at);
  },
  startSession(teacherId, s){
    const t = this.one('SELECT t.listed_at, z.locked FROM teachers t LEFT JOIN spaces z ON z.id = t.space_id WHERE t.id = ?', teacherId);
    if(!t) return 'again';            // the deletions list just removed them
    if(t.locked) return 'paused';
    if(!t.listed_at) return 'down';   // My apps couldn't say which classes they have
    this.run('INSERT INTO sessions (token_hash, teacher_id, expires, acct_token, acct_exp) VALUES (?, ?, ?, ?, ?)', s.hash, teacherId, s.expires, s.acct_token, s.acct_exp);
    return 'ok';
  },
  session(hash){
    const me = this.one(`SELECT t.*, x.acct_token, x.acct_exp FROM sessions x JOIN teachers t ON t.id = x.teacher_id LEFT JOIN spaces z ON z.id = t.space_id
      WHERE x.token_hash = ? AND x.expires > ? AND COALESCE(z.locked, 0) = 0`, hash, now());
    return me;
  },
  endSession(hash){ this.run('DELETE FROM sessions WHERE token_hash = ?', hash); },

  /* ----- classes: My apps' list for one teacher, already cut down to what they may open here ----- */
  saveList(me, r, epoch){
    this.fresh(epoch);
    const known = this.one('SELECT chosen_at FROM teachers WHERE id = ?', me.id);
    if(!known) throw new HttpError('signed-out', 401);
    const own = 'own:' + me.id, t = now(), mine = r.school?.id || own;
    const spaces = new Map([[mine, { id:mine, school:r.school?.id || null, name:r.school?.name || me.name || me.email }]]);
    for(const c of r.classes){ const z = c.school_id || own; if(!spaces.has(z)) spaces.set(z, { id:z, school:c.school_id || null, name:c.school_id ? 'School' : me.name || me.email }); }
    const rows = JSON.stringify(r.classes.map(c => ({ id:c.id, name:String(c.name).slice(0, 60), owner:c.owner_id || null, space:c.school_id || own,
      paid:c.plan === 'school' ? 1 : 0, shared:c.shared ? 1 : 0, del:c.can_delete ? 1 : 0, fresh:known.chosen_at && c.owner_id === me.id ? 1 : 0 })));
    const ids = JSON.stringify(r.classes.map(c => c.id));
    this.run(`INSERT INTO spaces (id, school_id, name, created) SELECT ${v('id')}, ${v('school')}, ${v('name')}, ?2 FROM json_each(?1) WHERE true
      ON CONFLICT(id) DO UPDATE SET name = excluded.name WHERE name != excluded.name AND excluded.name != 'School'`, JSON.stringify([...spaces.values()]), t);
    this.run(`INSERT INTO classes (id, name, owner_id, space_id, paid_school, created, last_active)
      SELECT ${['id', 'name', 'owner', 'space', 'paid'].map(v).join(', ')}, ?2, ?2 FROM json_each(?1) WHERE true
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, owner_id = excluded.owner_id, space_id = excluded.space_id, paid_school = excluded.paid_school
      WHERE name != excluded.name OR owner_id IS NOT excluded.owner_id OR space_id IS NOT excluded.space_id OR paid_school != excluded.paid_school`, rows, t);
    this.run(`UPDATE classes SET gone_at = NULL WHERE gone_at IS NOT NULL AND id ${IN}`, ids);
    // theirs before and not on their list now: in the bin, or their pass ran out. Shut until My apps lists it again
    this.run(`UPDATE classes SET gone_at = ?1 WHERE owner_id = ?2 AND gone_at IS NULL AND id NOT IN (SELECT value FROM json_each(?3))`, t, me.id, ids);
    this.run(`DELETE FROM access WHERE teacher_id = ? AND class_id NOT ${IN}`, me.id, ids);
    this.run(`INSERT INTO access (teacher_id, class_id, is_new, shared, can_delete) SELECT ?2, ${['id', 'fresh', 'shared', 'del'].map(v).join(', ')} FROM json_each(?1) WHERE true
      ON CONFLICT(teacher_id, class_id) DO UPDATE SET shared = excluded.shared, can_delete = excluded.can_delete WHERE shared != excluded.shared OR can_delete != excluded.can_delete`, rows, me.id);
    this.run('UPDATE teachers SET space_id = ?, school = ?, can_make = ?, listed_at = ? WHERE id = ?', mine,
      r.school ? JSON.stringify({ id:r.school.id, name:r.school.name, role:r.school.role, plan:r.school.plan }) : null, r.can_make === false ? 0 : 1, t, me.id);
    // only one class and never chosen: nothing to choose
    if(!known.chosen_at && r.classes.length === 1) API.pick.call(this, me.id, [r.classes[0].id], 'add');
  },
  /* 'set' = exactly these ticks; 'add' = these as well. Only classes on their list can be ticked. */
  pick(teacherId, ids, mode){
    const list = JSON.stringify(ids.map(String));
    if(mode === 'set') this.run(`UPDATE access SET picked = (class_id IN (SELECT value FROM json_each(?2))), is_new = 0 WHERE teacher_id = ?1`, teacherId, list);
    else this.run(`UPDATE access SET picked = 1, is_new = 0 WHERE teacher_id = ?1 AND class_id IN (SELECT value FROM json_each(?2))`, teacherId, list);
    this.run('UPDATE teachers SET chosen_at = ? WHERE id = ? AND chosen_at IS NULL', now(), teacherId);
  },
  ticks(teacherId){ return this.all('SELECT class_id, picked, is_new FROM access WHERE teacher_id = ?', teacherId); },
  myClasses(teacherId){
    return this.all(`SELECT c.id, c.name FROM access a JOIN classes c ON c.id = a.class_id WHERE a.teacher_id = ? AND ${MINE} ORDER BY c.name COLLATE NOCASE`, teacherId);
  },
  classPage(teacherId, classId){ const c = this.myClass(teacherId, classId); return { id:c.id, name:c.name }; },

  /* ----- students: a class's list exactly as My apps has it, so anyone missing has left ----- */
  keepStudents(classId, students, epoch){
    this.fresh(epoch);
    const rows = JSON.stringify(students.map(s => ({ id:String(s.id), first:String(s.first_name || s.name).slice(0, 60), initial:String(s.initial || '').slice(0, 30) }))), t = now();
    this.run(`INSERT INTO students (id, first, initial, created) SELECT ${v('id')}, ${v('first')}, ${v('initial')}, ?2 FROM json_each(?1) WHERE true
      ON CONFLICT(id) DO UPDATE SET first = excluded.first, initial = excluded.initial WHERE first != excluded.first OR initial != excluded.initial`, rows, t);
    this.run(`INSERT INTO class_students (class_id, student_id) SELECT ?2, ${v('id')} FROM json_each(?1) WHERE true
      ON CONFLICT(class_id, student_id) DO UPDATE SET removed_at = NULL WHERE removed_at IS NOT NULL`, rows, classId);
    this.run(`UPDATE class_students SET removed_at = ?1 WHERE class_id = ?2 AND removed_at IS NULL AND student_id NOT IN (SELECT ${v('id')} FROM json_each(?3))`, t, classId, rows);
  },

  /* ----- what a teacher's computers share ----- */
  /* have / shared = { key: rev } this computer already holds. Sends only what is different; rev 0 = nothing kept here. */
  sync(teacherId, classId, have, shared, known){
    const t = now(), newer = (rows, keys, has) => {
      const out = {}, at = new Map(rows.map(r => [r.key, r]));
      for(const k of keys){ const r = at.get(k), rev = r?.rev || 0; if(rev !== (Number(has[k]) || 0)) out[k] = { rev, data:r ? JSON.parse(r.data) : null }; }
      return out;
    };
    const out = { classes:API.myClasses.call(this, teacherId), class:null, docs:{}, shut:null,
      shared:newer(this.all('SELECT key, rev, data FROM shared WHERE teacher_id = ?', teacherId), SHARED_KEYS, shared),
      gone:known.length ? this.all(`SELECT value AS id FROM json_each(?) WHERE value NOT IN (SELECT id FROM classes)`, JSON.stringify(known)).map(r => r.id) : [] };
    if(!classId) return out;
    let c;
    try{ c = this.myClass(teacherId, classId); }catch(e){ return { ...out, shut:this.one('SELECT 1 FROM classes WHERE id = ?', classId) ? 'no-class' : 'class-gone' }; }
    this.run('UPDATE docs SET used = ?1 WHERE teacher_id = ?2 AND class_id = ?3 AND used < ?1 - ?4', t, teacherId, classId, DAY);
    this.run('UPDATE classes SET last_active = ?1 WHERE id = ?2 AND last_active < ?1 - ?3', t, classId, DAY);
    out.class = { id:c.id, name:c.name, yours:c.owner_id === teacherId, students:this.roster(classId), left:this.left(classId) };
    out.docs = newer(this.all('SELECT key, rev, data FROM docs WHERE teacher_id = ? AND class_id = ?', teacherId, classId), SERVER_KEYS, have);
    return out;
  },
  /* rev = the one this computer's copy came from. If someone has saved since, nothing is written and they get that copy
     back. A student who isn't on the class's list here (deleted, or never in it) is dropped whatever the computer sent. */
  save(teacherId, classId, key, rev, data){
    let text;
    if(classId){
      if(!SERVER_KEYS.includes(key)) throw new HttpError('bad-request');
      this.myClass(teacherId, classId);
      const inIt = new Set(this.all('SELECT student_id AS id FROM class_students WHERE class_id = ?', classId).map(r => r.id));
      text = JSON.stringify(mapStudents(key, data, id => inIt.has(id) ? id : null));
    }else{
      if(!SHARED_KEYS.includes(key) || data === null || typeof data !== 'object') throw new HttpError('bad-request');
      text = JSON.stringify(key === 'settings' ? sendable(data) : data);
    }
    if(text.length > MAX_DOC) throw new HttpError('too-big', 413);
    const [table, where, at] = classId ? ['docs', 'teacher_id = ? AND class_id = ? AND key = ?', [teacherId, classId, key]] : ['shared', 'teacher_id = ? AND key = ?', [teacherId, key]];
    const was = this.one(`SELECT rev, data FROM ${table} WHERE ${where}`, ...at);
    if(was && was.data === text) return { rev:was.rev };   // the same again: the last answer got lost on the way
    if((was?.rev || 0) !== rev) throw new HttpError('newer', 409, { rev:was?.rev || 0, data:was ? JSON.parse(was.data) : null });
    if(was) this.run(`UPDATE ${table} SET rev = rev + 1, data = ?${classId ? ', used = ' + now() : ''} WHERE ${where}`, text, ...at);
    else if(classId) this.run('INSERT INTO docs (teacher_id, class_id, key, rev, data, used) VALUES (?, ?, ?, 1, ?, ?)', ...at, text, now());
    else this.run('INSERT INTO shared (teacher_id, key, rev, data) VALUES (?, ?, 1, ?)', ...at, text);
    return { rev:rev + 1 };
  },
  /* Everything kept for this teacher's classes, as spreadsheet rows. */
  copy(teacherId){
    const rows = [];
    for(const c of API.myClasses.call(this, teacherId)){
      const names = displayNames(this.roster(c.id)), add = (tool, who, what, value) => rows.push([c.name, tool, who, what, value]);
      for(const s of this.roster(c.id)) add('Class list', names.get(s.id), '', '');
      for(const d of this.all('SELECT key, data FROM docs WHERE teacher_id = ? AND class_id = ? ORDER BY key', teacherId, c.id)){
        const x = toNames(d.key, JSON.parse(d.data), names);
        if(d.key === 'points'){ add('Points', '', 'Whole class', x.class); for(const [n, p] of Object.entries(x.students)) add('Points', n, '', p); }
        if(d.key === 'jobassign') for(const [job, n] of Object.entries(x)) if(n) add('Jobs', n, job, '');
        if(d.key === 'seating'){
          x.seats.forEach((s, i) => { if(s.student) add('Seating', s.student, 'Seat ' + (i + 1), `${Math.round(s.x)}, ${Math.round(s.y)}`); });
          for(const [a, b] of x.pairs) add('Seating', a, 'Keep together', b);
          for(const [a, b] of x.apartPairs) add('Seating', a, 'Keep apart', b);
          for(const [n, picks] of Object.entries(x.prefs)) picks.forEach((p, i) => { if(p) add('Seating', [...names.values()].find(m => m.toLowerCase() === n) || n, 'Choice ' + (i + 1), p); });
        }
        if(d.key === 'grid' && x) for(const b of x.boards){
          for(const [n, i] of Object.entries(b.status)) add('Task board: ' + b.name, n, 'Up to', b.stages[i]?.label || i + 1);
          for(const [k, text] of Object.entries(b.notes)){ const [n, i] = k.split('\u0000'); add('Task board: ' + b.name, n, 'Note on ' + (b.stages[i]?.label || i), text); }
        }
      }
    }
    return rows.concat(this.copyForms(teacherId));
  },

  /* ---------- My apps' two lists ----------
     from = where the reading started. If someone else has moved it on since, this page is theirs already. */
  cursors(){ return { deleted:this.meta('deleted'), merged:this.meta('merged') }; },
  join({ students, classes, next }, from){
    if(from !== this.meta('merged')) return false;
    for(const p of students) this.joinStudent(p.from, p.to);
    for(const p of classes) this.joinClass(p.from, p.to);
    if(next != null) this.setMeta('merged', Number(next) || 0);
    return true;
  },
  forget({ students, classes, teachers, next }, from){
    if(from !== this.meta('deleted')) return false;
    // before anything is removed, so an answer from My apps that is already on its way is refused (fresh)
    if(next != null) this.setMeta('deleted', Number(next) || 0);
    this.forgetStudents(students); this.forgetClasses(classes); this.forgetTeachers(teachers);
    return true;
  },
  backlog(){ return false; },   // everything is in here, so a deletion is finished the moment it's read

  /* For the end-to-end tests (DEV_TESTS=1 on this computer only): is anything left of this id? */
  holds(kind, id){
    const has = (...qs) => qs.some(q => this.one(q + ' LIMIT 1', id));
    if(kind === 'teacher') return has('SELECT 1 FROM teachers WHERE id = ?', 'SELECT 1 FROM sessions WHERE teacher_id = ?', 'SELECT 1 FROM access WHERE teacher_id = ?', 'SELECT 1 FROM classes WHERE owner_id = ?',
      'SELECT 1 FROM docs WHERE teacher_id = ?', 'SELECT 1 FROM shared WHERE teacher_id = ?', 'SELECT 1 FROM forms WHERE teacher_id = ?', 'SELECT 1 FROM rounds WHERE teacher_id = ?', `SELECT 1 FROM spaces WHERE id = 'own:' || ?`);
    if(kind === 'class') return has('SELECT 1 FROM classes WHERE id = ?', 'SELECT 1 FROM class_students WHERE class_id = ?', 'SELECT 1 FROM access WHERE class_id = ?', 'SELECT 1 FROM docs WHERE class_id = ?', 'SELECT 1 FROM rounds WHERE class_id = ?');
    return has('SELECT 1 FROM students WHERE id = ?', 'SELECT 1 FROM class_students WHERE student_id = ?', 'SELECT 1 FROM docs WHERE instr(data, ?) > 0', 'SELECT 1 FROM answers WHERE student_id = ?');
  },
  dev(what, n){ if(what === 'days') this.tidy(now() + n * DAY); if(what === 'docs') return this.one('SELECT COUNT(*) AS n FROM docs').n;
    if(what === 'forms') return this.one('SELECT (SELECT COUNT(*) FROM forms) AS forms, (SELECT COUNT(*) FROM rounds) AS rounds, (SELECT COUNT(*) FROM answers) AS answers, (SELECT COUNT(*) FROM answers WHERE round_id NOT IN (SELECT id FROM rounds)) AS lost'); },
};
Object.assign(API, ownerMethods, formMethods);

/* Joins and deletions, kept beside the tables they touch. Every table with a student, class or teacher id is here: when
   you add one, add it to these and to holds() above. */
Object.assign(DirectoryObject.prototype, formUpkeep, {
  /* Rewrites every saved copy that could mention a student. save() only ever lets in students on the class's list, so
     the classes they are or were in are all there is to look at. */
  rewrite(studentId, fn){
    for(const d of this.all(`SELECT * FROM docs WHERE class_id IN (SELECT class_id FROM class_students WHERE student_id = ?1) AND instr(data, ?1) > 0`, studentId))
      this.run('UPDATE docs SET rev = rev + 1, data = ? WHERE teacher_id = ? AND class_id = ? AND key = ?', JSON.stringify(mapStudents(d.key, JSON.parse(d.data), fn)), d.teacher_id, d.class_id, d.key);
  },
  joinStudent(from, to){
    const had = this.one('SELECT first, initial, created FROM students WHERE id = ?', from);
    if(!had) return;
    this.rewrite(from, id => id === from ? to : id);
    this.joinStudentForms(from, to);
    this.run('INSERT OR IGNORE INTO students (id, first, initial, created) VALUES (?, ?, ?, ?)', to, had.first, had.initial, had.created);
    this.run(`INSERT INTO class_students (class_id, student_id, removed_at) SELECT class_id, ?2, removed_at FROM class_students WHERE student_id = ?1
      ON CONFLICT(class_id, student_id) DO UPDATE SET removed_at = NULL WHERE excluded.removed_at IS NULL`, from, to);
    this.run('DELETE FROM class_students WHERE student_id = ?', from);
    this.run('DELETE FROM students WHERE id = ?', from);
  },
  joinClass(from, to){
    const c = this.one('SELECT * FROM classes WHERE id = ?', from);
    if(!c) return;
    const { id, ...rest } = c;
    if(!this.one('SELECT 1 FROM classes WHERE id = ?', to)){
      const keys = Object.keys(rest);
      this.run(`INSERT INTO classes (id, ${keys.join(', ')}) VALUES (?, ${keys.map(() => '?').join(', ')})`, to, ...keys.map(k => rest[k]));
    }
    this.run(`INSERT INTO access (teacher_id, class_id, picked, shared, can_delete) SELECT teacher_id, ?2, picked, shared, can_delete FROM access WHERE class_id = ?1
      ON CONFLICT(teacher_id, class_id) DO UPDATE SET picked = MAX(picked, excluded.picked)`, from, to);
    this.run(`INSERT INTO class_students (class_id, student_id, removed_at) SELECT ?2, student_id, removed_at FROM class_students WHERE class_id = ?1
      ON CONFLICT(class_id, student_id) DO UPDATE SET removed_at = NULL WHERE excluded.removed_at IS NULL`, from, to);
    for(const d of this.all('SELECT * FROM docs WHERE class_id = ?', from)){
      const kept = this.one('SELECT data FROM docs WHERE teacher_id = ? AND class_id = ? AND key = ?', d.teacher_id, to, d.key);
      if(kept) this.run('UPDATE docs SET rev = rev + 1, data = ?, used = MAX(used, ?) WHERE teacher_id = ? AND class_id = ? AND key = ?', JSON.stringify(joinCopies(d.key, JSON.parse(kept.data), JSON.parse(d.data))), d.used, d.teacher_id, to, d.key);
      else this.run('INSERT INTO docs (teacher_id, class_id, key, rev, data, used) VALUES (?, ?, ?, ?, ?, ?)', d.teacher_id, to, d.key, d.rev, d.data, d.used);
    }
    this.run('UPDATE rounds SET class_id = ? WHERE class_id = ?', to, from);
    this.forgetClasses([from]);
  },
  forgetStudents(ids){
    for(const id of ids){
      this.rewrite(id, x => x === id ? null : x);
      this.forgetStudentForms(id);
      this.run('DELETE FROM class_students WHERE student_id = ?', id);
      this.run('DELETE FROM students WHERE id = ?', id);
    }
  },
  /* Its students who are really gone come as their own entries; anyone still in another class is kept. */
  forgetClasses(ids){
    for(const id of ids){
      this.forgetClassForms(id);
      for(const t of ['docs', 'access', 'class_students']) this.run(`DELETE FROM ${t} WHERE class_id = ?`, id);
      this.run('DELETE FROM classes WHERE id = ?', id);
    }
  },
  forgetTeachers(ids){
    for(const id of ids){
      this.forgetTeacherForms(id);
      for(const t of ['sessions', 'access', 'docs', 'shared']) this.run(`DELETE FROM ${t} WHERE teacher_id = ?`, id);
      this.run('UPDATE classes SET owner_id = NULL WHERE owner_id = ?', id);
      this.run('DELETE FROM teachers WHERE id = ?', id);
      this.run(`DELETE FROM spaces WHERE id = 'own:' || ?`, id);
    }
  },
});

export const Directory = reporter.durableObject(DirectoryObject, ['call', 'alarm']);
