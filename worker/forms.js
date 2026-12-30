/* Forms: a teacher's questions, and what the class answered.

   forms    the questions. The teacher's own, kept until they delete them. No student data
   rounds   one showing of a form to one class: a copy of the questions as they were, and the link students scan
   answers  one row for each student who sent something

   Rules (Rob, 30 Dec 2026): no names unless the teacher picks "tap your name" for that form; a round and its answers go
   after 30 days. A no-names answer has nothing with it that says who sent it: no name, address or device.
   Students never sign in. The link is the only way in, it shuts by itself, and a new one stops the old one at once. */
import { HttpError, json, err, body, now, dir, token, clean, cleanText, DAY, clientIp } from './util.js';
import '../class-data.js';
const { displayNames } = globalThis.ClassData;

export const FORMS_SCHEMA = `
CREATE TABLE forms (id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, title TEXT NOT NULL, fields TEXT NOT NULL, named INTEGER NOT NULL DEFAULT 0,
  hide INTEGER NOT NULL DEFAULT 0, once INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX forms_teacher ON forms(teacher_id);
CREATE TABLE rounds (            -- class_id is null when no My apps class was open (never with names). token null = shut
  id TEXT PRIMARY KEY, form_id TEXT NOT NULL, teacher_id TEXT NOT NULL, class_id TEXT, title TEXT NOT NULL, fields TEXT NOT NULL,
  named INTEGER NOT NULL, hide INTEGER NOT NULL, token TEXT, until INTEGER NOT NULL, created INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX rounds_teacher ON rounds(teacher_id);
CREATE UNIQUE INDEX rounds_token ON rounds(token) WHERE token IS NOT NULL;
CREATE TABLE answers (           -- id: the student's (one answer each), or made up by the page that sent it. sent: so a retry isn't a second answer
  round_id TEXT NOT NULL, id TEXT NOT NULL, student_id TEXT, sent TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (round_id, id)) WITHOUT ROWID;
`;

export const KEEP_ANSWERS = 30 * DAY;
const OPEN_FOR = { named:DAY, anon:7 * DAY };   // a link that shows the class's names shuts sooner
const MAX = { forms:200, rounds:400, questions:30, options:12, answers:200, short:200, long:1000 };
const TYPES = ['short', 'long', 'choice', 'checkbox', 'scale', 'yesno'];

/* Only what a form is made of, however it was sent. Questions are numbered here, so no id ever comes from outside. */
export function cleanForm(f){
  const title = clean(f?.title, 100), list = Array.isArray(f?.fields) ? f.fields : [];
  if(!title || !list.length || list.length > MAX.questions) throw new HttpError('bad-form');
  const fields = list.map((q, i) => {
    const type = q?.type, label = clean(q?.label, 300), out = { id:'q' + (i + 1), type, label };
    if(!TYPES.includes(type) || !label) throw new HttpError('bad-form');
    if(type === 'choice' || type === 'checkbox'){
      out.options = [...new Set((Array.isArray(q.options) ? q.options : []).map(o => clean(o, 100)).filter(Boolean))];
      if(!out.options.length || out.options.length > MAX.options) throw new HttpError('bad-form');
    }
    if(type === 'scale') out.max = Math.max(2, Math.min(10, Math.round(Number(q.max)) || 5));
    return out;
  });
  return { title, fields, named:f.named ? 1 : 0, hide:f.hide ? 1 : 0, once:f.once ? 1 : 0 };
}
/* { q1:'Yes', q3:['a','b'] }: only this round's questions, and only answers they allow. */
export function cleanAnswers(fields, given){
  if(!given || typeof given !== 'object' || Array.isArray(given)) throw new HttpError('bad-answer');
  const ids = new Set(fields.map(q => q.id)), out = {};
  if(Object.keys(given).some(k => !ids.has(k))) throw new HttpError('bad-answer');
  for(const q of fields){
    const v = given[q.id];
    if(v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    if(q.type === 'checkbox'){
      if(!Array.isArray(v) || v.length > q.options.length || v.some(x => !q.options.includes(x))) throw new HttpError('bad-answer');
      out[q.id] = q.options.filter(o => v.includes(o));
      continue;
    }
    if(typeof v !== 'string') throw new HttpError('bad-answer');
    if(q.type === 'short' || q.type === 'long'){
      if(v.length > MAX[q.type]) throw new HttpError('too-long');
      const t = q.type === 'short' ? clean(v, MAX.short) : cleanText(v, MAX.long);
      if(t) out[q.id] = t;
      continue;
    }
    const ok = q.type === 'choice' ? q.options : q.type === 'yesno' ? ['Yes', 'No'] : Array.from({ length:q.max }, (_, i) => String(i + 1));
    if(!ok.includes(v)) throw new HttpError('bad-answer');
    out[q.id] = v;
  }
  if(!Object.keys(out).length) throw new HttpError('empty');
  return out;
}

/* Run inside the directory (`this`). A round is only ever found through one of the two checks below. */
function mine(d, teacherId, roundId){
  const r = d.one('SELECT * FROM rounds WHERE id = ? AND teacher_id = ? AND created > ?', String(roundId), teacherId, now() - KEEP_ANSWERS);
  if(!r) throw new HttpError('no-round', 404);
  if(r.class_id) d.myClass(teacherId, r.class_id);
  return r;
}
/* The round a student's link opens, if it still does: not shut or replaced, its teacher not paused, the class still theirs. */
function scanned(d, link){
  const t = now(), r = /^[\w-]{20,40}$/.test(link) && d.one(`SELECT r.* FROM rounds r JOIN teachers t ON t.id = r.teacher_id LEFT JOIN spaces z ON z.id = t.space_id
    WHERE r.token = ? AND r.until > ? AND r.created > ? AND COALESCE(z.locked, 0) = 0`, link, t, t - KEEP_ANSWERS);
  if(!r) throw new HttpError('shut', 404);
  if(r.class_id) try{ d.myClass(r.teacher_id, r.class_id); }catch(e){ throw new HttpError('shut', 404); }
  return { ...r, fields:JSON.parse(r.fields) };
}
const isOpen = r => !!r.token && r.until > now();
const roundOut = r => ({ id:r.id, form:r.form_id, class:r.class_id, title:r.title, fields:JSON.parse(r.fields), named:!!r.named, hide:!!r.hide,
  at:r.created, goes:r.created + KEEP_ANSWERS, link:isOpen(r) ? r.token : null, until:isOpen(r) ? r.until : null });
const openUntil = r => Math.min(now() + (r.named ? OPEN_FOR.named : OPEN_FOR.anon), (r.created || now()) + KEEP_ANSWERS);

export const formMethods = {
  /* Every form, and each time it was shown to a class they can open now. */
  formList(teacherId){
    const rounds = this.all(`SELECT r.id, r.form_id, r.class_id, r.created, r.token, r.until, (SELECT COUNT(*) FROM answers a WHERE a.round_id = r.id) AS n
      FROM rounds r WHERE r.teacher_id = ? AND r.created > ? ORDER BY r.created DESC`, teacherId, now() - KEEP_ANSWERS), names = new Map(this.listClasses(teacherId).map(c => [c.id, c.name]));
    return this.all('SELECT * FROM forms WHERE teacher_id = ? ORDER BY created DESC, id', teacherId).map(f => ({
      id:f.id, title:f.title, fields:JSON.parse(f.fields), named:!!f.named, hide:!!f.hide, once:!!f.once,
      rounds:rounds.filter(r => r.form_id === f.id && (!r.class_id || names.has(r.class_id)))
        .map(r => ({ id:r.id, class:r.class_id, name:r.class_id ? names.get(r.class_id) : null, at:r.created, open:isOpen(r), n:r.n })) }));
  },
  /* id = a form of theirs to change, or null for a new one. Rounds already shown keep the questions they had. */
  formSave(teacherId, id, form, fresh){
    const f = cleanForm(form), fields = JSON.stringify(f.fields);
    if(id){
      if(!this.one('SELECT 1 FROM forms WHERE id = ? AND teacher_id = ?', id, teacherId)) throw new HttpError('no-form', 404);
      this.run('UPDATE forms SET title = ?, fields = ?, named = ?, hide = ?, once = ? WHERE id = ?', f.title, fields, f.named, f.hide, f.once, id);
      return { id };
    }
    if(this.one('SELECT COUNT(*) AS n FROM forms WHERE teacher_id = ?', teacherId).n >= MAX.forms) throw new HttpError('too-many-forms', 409);
    this.run('INSERT INTO forms (id, teacher_id, title, fields, named, hide, once, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', fresh, teacherId, f.title, fields, f.named, f.hide, f.once, now());
    return { id:fresh };
  },
  formDelete(teacherId, id){
    if(!this.one('SELECT 1 FROM forms WHERE id = ? AND teacher_id = ?', id, teacherId)) return;
    this.run('DELETE FROM answers WHERE round_id IN (SELECT id FROM rounds WHERE form_id = ?)', id);
    this.run('DELETE FROM rounds WHERE form_id = ?', id);
    this.run('DELETE FROM forms WHERE id = ?', id);
  },
  /* Show a form to a class: carries on with the round that is open for them, unless the questions have changed or they want another. */
  roundStart(teacherId, formId, classId, another, fresh, link){
    const f = this.one('SELECT * FROM forms WHERE id = ? AND teacher_id = ?', formId, teacherId), t = now();
    if(!f) throw new HttpError('no-form', 404);
    if(classId) this.myClass(teacherId, classId);
    else if(f.named) throw new HttpError('needs-class', 409);
    const was = this.all('SELECT * FROM rounds WHERE form_id = ? AND class_id IS ? AND created > ? ORDER BY created DESC', formId, classId, t - KEEP_ANSWERS).filter(isOpen);
    if(was.length && !another && ['title', 'fields', 'named', 'hide'].every(k => was[0][k] === f[k])) return roundOut(was[0]);
    for(const r of was) this.run('UPDATE rounds SET token = NULL WHERE id = ?', r.id);   // one code at a time for a class
    if(this.one('SELECT COUNT(*) AS n FROM rounds WHERE teacher_id = ?', teacherId).n >= MAX.rounds) throw new HttpError('too-many-rounds', 409);
    this.run('INSERT INTO rounds (id, form_id, teacher_id, class_id, title, fields, named, hide, token, until, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      fresh, f.id, teacherId, classId, f.title, f.fields, f.named, f.hide, link, openUntil({ named:f.named, created:t }), t);
    return roundOut(this.one('SELECT * FROM rounds WHERE id = ?', fresh));
  },
  /* link = a new one (the old one stops now), or null to stop taking answers. */
  roundLink(teacherId, roundId, link){
    const r = mine(this, teacherId, roundId);
    this.run('UPDATE rounds SET token = ?, until = ? WHERE id = ?', link, link ? openUntil(r) : 0, r.id);
    return roundOut(this.one('SELECT * FROM rounds WHERE id = ?', r.id));
  },
  /* seen = the mark from last time. The answers only come if something has changed since. */
  roundAnswers(teacherId, roundId, seen){
    const r = mine(this, teacherId, roundId), rows = this.all('SELECT id, student_id, at, data FROM answers WHERE round_id = ? ORDER BY at, id', r.id);
    const mark = rows.length + '.' + rows.reduce((m, a) => Math.max(m, a.at), 0), out = { round:roundOut(r), mark };
    return mark === seen ? out : { ...out, answers:rows.map(a => ({ id:a.id, student:a.student_id, answers:JSON.parse(a.data) })) };
  },
  answerDelete(teacherId, roundId, id){ this.run('DELETE FROM answers WHERE round_id = ? AND id = ?', mine(this, teacherId, roundId).id, String(id)); },
  roundDelete(teacherId, roundId){
    const r = mine(this, teacherId, roundId);
    this.run('DELETE FROM answers WHERE round_id = ?', r.id); this.run('DELETE FROM rounds WHERE id = ?', r.id);
  },

  /* ----- the student's side: nothing comes back about anyone's answers ----- */
  scanOpen(link){
    const r = scanned(this, link), out = { title:r.title, fields:r.fields, named:!!r.named, round:r.id };
    if(r.named) out.names = [...displayNames(this.roster(r.class_id))].map(([id, name]) => ({ id, name }));
    return out;
  },
  scanSend(link, sent, studentId, given){
    const r = scanned(this, link), data = JSON.stringify(cleanAnswers(r.fields, given));
    if(!/^[\w-]{8,40}$/.test(sent)) throw new HttpError('bad-answer');
    let id = sent;
    if(r.named){
      if(!this.one('SELECT 1 FROM class_students WHERE class_id = ? AND student_id = ? AND removed_at IS NULL', r.class_id, String(studentId || ''))) throw new HttpError('no-student', 404);
      id = String(studentId);
    }
    const was = this.one('SELECT sent FROM answers WHERE round_id = ? AND id = ?', r.id, id);
    if(was){ if(was.sent === sent) return; throw new HttpError('answered', 409); }   // the same again: the last reply got lost
    if(this.one('SELECT COUNT(*) AS n FROM answers WHERE round_id = ?', r.id).n >= MAX.answers) throw new HttpError('full', 409);
    this.run('INSERT INTO answers (round_id, id, student_id, sent, at, data) VALUES (?, ?, ?, ?, ?, ?)', r.id, id, r.named ? id : null, sent, now(), data);
  },
};

/* Joins, deletions and tidying, called from the directory beside its own tables. */
export const formUpkeep = {
  tidyForms(t){
    this.run('DELETE FROM answers WHERE round_id IN (SELECT id FROM rounds WHERE created < ?)', t - KEEP_ANSWERS);
    this.run('DELETE FROM rounds WHERE created < ?', t - KEEP_ANSWERS);
    this.run('DELETE FROM forms WHERE once = 1 AND created < ?', t - KEEP_ANSWERS);
  },
  /* Both answered the same round: the one who is kept keeps theirs. */
  joinStudentForms(from, to){
    this.run('UPDATE OR IGNORE answers SET id = ?2, student_id = ?2 WHERE student_id = ?1', from, to);
    this.run('DELETE FROM answers WHERE student_id = ?', from);
  },
  forgetStudentForms(id){ this.run('DELETE FROM answers WHERE student_id = ?', id); },
  forgetClassForms(id){
    this.run('DELETE FROM answers WHERE round_id IN (SELECT id FROM rounds WHERE class_id = ?)', id);
    this.run('DELETE FROM rounds WHERE class_id = ?', id);
  },
  forgetTeacherForms(id){
    this.run('DELETE FROM answers WHERE round_id IN (SELECT id FROM rounds WHERE teacher_id = ?)', id);
    this.run('DELETE FROM rounds WHERE teacher_id = ?', id);
    this.run('DELETE FROM forms WHERE teacher_id = ?', id);
  },
  /* For a teacher's full copy: [class, tool, student, question, answer]. */
  copyForms(teacherId){
    const rows = [], names = new Map(this.listClasses(teacherId).map(c => [c.id, c.name]));
    for(const r of this.all('SELECT * FROM rounds WHERE teacher_id = ? AND created > ? ORDER BY created', teacherId, now() - KEEP_ANSWERS)){
      if(r.class_id && !names.has(r.class_id)) continue;
      const fields = JSON.parse(r.fields), who = r.named ? displayNames(this.roster(r.class_id)) : new Map();
      for(const a of this.all('SELECT student_id, data FROM answers WHERE round_id = ? ORDER BY at', r.id)){
        const d = JSON.parse(a.data);
        for(const q of fields) if(d[q.id] !== undefined) rows.push([names.get(r.class_id) || '', 'Form: ' + r.title, a.student_id ? who.get(a.student_id) || 'Left the class' : '', q.label, [].concat(d[q.id]).join('; ')]);
      }
    }
    return rows;
  },
};

/* ---------- a signed-in teacher: POST /api/t/forms/... ---------- */
export async function formRoute(req, env, me, what){
  const b = await body(req), id = b.id ? String(b.id) : null, cls = b.class ? String(b.class) : null;
  if(b.as && b.as !== me.id) return err('signed-out', 401);
  const d = (name, ...args) => dir(env, name, me.id, ...args);
  if(what === 'list') return json({ forms:await d('formList') });
  if(what === 'save') return json(await d('formSave', id, b.form, token(12)));
  if(what === 'delete'){ await d('formDelete', id); return json({ ok:true }); }
  if(what === 'start') return json({ round:await d('roundStart', id, cls, !!b.another, token(12), token(18)) });
  if(what === 'link') return json({ round:await d('roundLink', id, b.open ? token(18) : null) });
  if(what === 'answers') return json(await d('roundAnswers', id, String(b.seen || '')));
  if(what === 'drop'){ await d('answerDelete', id, b.answer); return json({ ok:true }); }
  if(what === 'forget'){ await d('roundDelete', id); return json({ ok:true }); }
  return err('not-found', 404);
}

/* ---------- a student with the link: POST /api/f/open and /api/f/send ----------
   The link is in the body, never an address, so it isn't in anybody's logs. A whole school can share one internet
   address, and a class arrives all at once, so the limits are far above that (FORM_LIMIT in wrangler.toml). */
export async function studentRoute(req, env, what){
  if(req.method !== 'POST') return err('not-found', 404);
  const b = await body(req, 48 * 1024), link = String(b.link || '');
  if(env.FORM_LIMIT) for(const key of ['ip:' + clientIp(req), 'link:' + link.slice(0, 40)])
    if(!(await env.FORM_LIMIT.limit({ key })).success) return err('slow-down', 429);
  if(what === 'open') return json(await dir(env, 'scanOpen', link));
  if(what === 'send'){ await dir(env, 'scanSend', link, String(b.sent || ''), b.student || null, b.answers); return json({ ok:true }); }
  return err('not-found', 404);
}
