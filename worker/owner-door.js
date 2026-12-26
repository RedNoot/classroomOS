/* Owner door kit: shape checks for an app's OwnerApi results (see docs/CONTRACT.md).
   Copy this file into an app (like the AppReporter kits) and use it in that app's tests.
   No dependencies; runs in Node and in Workers. */

export const UNITS = ['school', 'teacher', 'organiser', 'board'];
const ITEM_KEYS = ['id', 'accountsSchoolId', 'name', 'createdAt', 'lastActive', 'teachers', 'classes', 'students', 'activeWeek', 'locked'];
const STATS_KEYS = ['customers', 'teachers', 'classes', 'students', 'activeWeek', 'extra'];

export class DoorShapeError extends Error {}
const bad = msg => { throw new DoorShapeError(msg); };
const isCount = v => Number.isInteger(v) && v >= 0;
const isTime = v => v === null || (Number.isFinite(v) && v > 0);
const isLabelCounts = o => o && typeof o === 'object' && !Array.isArray(o) &&
  Object.entries(o).every(([k, v]) => typeof k === 'string' && k.length <= 40 && Number.isFinite(v) && v >= 0);

export function checkInfo(x) {
  if (!x || typeof x.app !== 'string' || !x.app) bad('info.app missing');
  if (typeof x.version !== 'string') bad('info.version must be a string');
  if (!UNITS.includes(x.unit)) bad(`info.unit must be one of ${UNITS.join(', ')}`);
  if (typeof x.canPurge !== 'boolean') bad('info.canPurge must be true/false');
  return x;
}

// Exactly the listed keys: an extra key is how a student name would sneak out.
export function checkItem(x, { detail = false } = {}) {
  if (!x || typeof x !== 'object') bad('item must be an object');
  const allowed = detail ? [...ITEM_KEYS, 'detail'] : ITEM_KEYS;
  for (const k of Object.keys(x)) if (!allowed.includes(k)) bad(`item has unexpected key "${k}"`);
  for (const k of ITEM_KEYS) if (!(k in x)) bad(`item.${k} missing`);
  if (typeof x.id !== 'string' || !x.id) bad('item.id must be a string');
  if (x.accountsSchoolId !== null && typeof x.accountsSchoolId !== 'string') bad('item.accountsSchoolId must be a string or null');
  if (typeof x.name !== 'string') bad('item.name must be a string');
  if (!isTime(x.createdAt) || !isTime(x.lastActive)) bad('item times must be ms or null');
  for (const k of ['teachers', 'classes', 'students', 'activeWeek']) if (!isCount(x[k])) bad(`item.${k} must be a whole number`);
  if (typeof x.locked !== 'boolean') bad('item.locked must be true/false');
  if (detail && !isLabelCounts(x.detail)) bad('usage.detail must be { label: number }');
  return x;
}

export function checkList(x) {
  if (!x || !Array.isArray(x.items)) bad('list.items must be an array');
  if (x.cursor !== null && typeof x.cursor !== 'string') bad('list.cursor must be a string or null');
  x.items.forEach(i => checkItem(i));
  return x;
}

export function checkStats(x) {
  if (!x || typeof x !== 'object') bad('stats must be an object');
  for (const k of Object.keys(x)) if (!STATS_KEYS.includes(k)) bad(`stats has unexpected key "${k}"`);
  for (const k of ['customers', 'teachers', 'classes', 'students', 'activeWeek']) if (!isCount(x[k])) bad(`stats.${k} must be a whole number`);
  if (!isLabelCounts(x.extra ?? {})) bad('stats.extra must be { label: number }');
  return x;
}

export function checkPurge(x) {
  if (!x || !isLabelCounts(x.counts)) bad('purge.counts must be { label: number }');
  if (typeof x.done !== 'boolean') bad('purge.done must be true/false');
  // Optional: database rows deleted this call (files in R2 left out). Without it the console counts everything.
  if ('rows' in x) {
    if (!isCount(x.rows)) bad('purge.rows must be a whole number');
    if (x.rows > Object.values(x.counts).reduce((a, b) => a + b, 0)) bad('purge.rows is more than was deleted');
  }
  return x;
}

export function checkRef(ref) {
  if (!ref || !['accounts', 'local'].includes(ref.kind) || typeof ref.id !== 'string' || !ref.id) bad('ref must be { kind: accounts|local, id }');
  return ref;
}

/* Helper for an app's purge(). `steps` run in order (children before parents, R2 files before rows):
     { label, count: async () => n, remove: async (max) => howManyDeleted, files?: true }
   remove() deletes up to `max` and returns how many it deleted; fewer than `max` means that step is empty.
   Database steps share `budget` (D1 rows: these count towards the account's daily write limit).
   Steps marked `files: true` (R2 objects) use their own `fileBudget` instead, since R2 deletes are free
   and don't touch D1; 1000 matches R2's bulk delete. `rows` in the result is database rows only.
   If either budget runs out, done is false and the console simply calls purge() again. */
export async function runPurgeSteps(steps, { dryRun = false, budget = 200, fileBudget = 1000 } = {}) {
  const counts = {};
  if (dryRun) {
    for (const s of steps) { const n = await s.count(); if (n) counts[s.label] = n; }
    return { counts, done: true };
  }
  const left = { rows: budget, files: fileBudget };
  let rows = 0;
  for (const s of steps) {
    const pot = s.files ? 'files' : 'rows';
    for (;;) {
      if (left[pot] <= 0) return { counts, done: false, rows };
      const asked = left[pot];
      const deleted = await s.remove(asked);
      if (deleted) counts[s.label] = (counts[s.label] || 0) + deleted;
      left[pot] -= deleted;
      if (!s.files) rows += deleted;
      if (deleted < asked) break;   // it had fewer than we asked for: this step is empty
    }
  }
  return { counts, done: true, rows };
}
