import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { throw new Error(`unmocked ${name}`); }, crypto: { randomUUID: () => 'random' } });
  return exports;
}
const sharing = load('lib/reference-photo-sharing.ts');
const clone = v => JSON.parse(JSON.stringify(v));
const FATHER = 'father', MOTHER = 'mother';

/** In-memory reference_photos + bucket with failure switches. */
function world({ rows = [], objects = [], failCopy = false, failInsert = null } = {}) {
  const db = { rows: rows.map(r => ({ ...r })), objects: new Set(objects) };
  let seq = 0;
  const query = () => {
    let mode = 'select', values = null; const filters = [];
    const matching = () => db.rows.filter(r => filters.every(([k, op, v]) => op === 'eq' ? r[k] === v : op === 'neq' ? r[k] !== v : v.includes(r[k])));
    const run = () => {
      if (mode === 'insert') {
        if (failInsert) return { data: null, error: { message: failInsert } };
        const row = { id: `new-${++seq}`, ...values }; db.rows.push(row); return { data: [row], error: null };
      }
      const hit = matching();
      if (mode === 'update') hit.forEach(r => Object.assign(r, values));
      if (mode === 'delete') db.rows = db.rows.filter(r => !hit.includes(r));
      return { data: hit.map(r => ({ ...r })), error: null };
    };
    const q = {
      select() { return q; }, insert(v) { mode = 'insert'; values = v; return q; }, update(v) { mode = 'update'; values = v; return q; }, delete() { mode = 'delete'; return q; },
      eq(k, v) { filters.push([k, 'eq', v]); return q; }, neq(k, v) { filters.push([k, 'neq', v]); return q; }, in(k, v) { filters.push([k, 'in', v]); return q; },
      single: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; },
      maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); },
    };
    return q;
  };
  const client = {
    from: table => { assert.equal(table, 'reference_photos'); return query(); },
    storage: { from: bucket => { assert.equal(bucket, 'care-companion-reference-photos'); return {
      copy: async (from, to) => { if (failCopy || !db.objects.has(from)) return { data: null, error: { message: 'copy failed' } }; db.objects.add(to); return { data: { path: to }, error: null }; },
      remove: async paths => { paths.forEach(p => db.objects.delete(p)); return { data: [], error: null }; },
    }; } },
  };
  return { db, client };
}
const router = { id: 'r1', user_id: FATHER, name: 'Living room router', description: null, location: 'Shelf', storage_path: 'father/a.png', use_in_lessons: true, share_group: null };
let n = 0; const ids = () => `id${++n}`;

test('linking copies the image into the other person\'s folder and ties both rows together', async () => {
  const w = world({ rows: [router], objects: ['father/a.png'] });
  const result = await sharing.linkPhoto(w.client, router, MOTHER, ids);
  assert.equal(result.ok, true);
  const [father, mother] = w.db.rows;
  assert.equal(father.share_group, result.group); assert.equal(mother.share_group, result.group);
  assert.equal(mother.user_id, MOTHER); assert.match(mother.storage_path, /^mother\/id\d+\.png$/);
  assert.equal(mother.name, 'Living room router'); assert.equal(mother.use_in_lessons, true);
  assert.ok(w.db.objects.has(mother.storage_path), 'image copied');
});

test('a failed copy or a full photo limit leaves nothing behind', async () => {
  const failed = world({ rows: [router], objects: ['father/a.png'], failCopy: true });
  assert.equal(clone(await sharing.linkPhoto(failed.client, router, MOTHER, ids)).reason, 'failed');
  assert.equal(failed.db.rows.length, 1); assert.equal(failed.db.rows[0].share_group, null);
  const full = world({ rows: [router], objects: ['father/a.png'], failInsert: 'A profile can have at most 10 reference photos.' });
  assert.equal(clone(await sharing.linkPhoto(full.client, router, MOTHER, ids)).reason, 'limit');
  assert.equal(full.db.rows[0].share_group, null);
  assert.equal((await sharing.linkPhoto(full.client, router, FATHER, ids)).ok, false, 'never link to the same person');
});

test('lessons switch and replacement apply to every copy; removing one copy keeps the other and unshares it', async () => {
  const w = world({ rows: [router], objects: ['father/a.png'] });
  const { group } = await sharing.linkPhoto(w.client, router, MOTHER, ids);
  const father = { ...w.db.rows[0] }, mother = { ...w.db.rows[1] };
  assert.equal(await sharing.setLessonsForGroup(w.client, father, false), true);
  assert.deepEqual(w.db.rows.map(r => r.use_in_lessons), [false, false]);
  // Father's image replaced with father/b.png → Mother's copy follows; her old object is removed.
  w.db.objects.add('father/b.png');
  assert.equal(await sharing.refreshCopy(w.client, 'father/b.png', mother, ids), true);
  const motherNow = w.db.rows.find(r => r.user_id === MOTHER);
  assert.notEqual(motherNow.storage_path, mother.storage_path); assert.ok(w.db.objects.has(motherNow.storage_path)); assert.ok(!w.db.objects.has(mother.storage_path));
  assert.equal(await sharing.removeCopy(w.client, motherNow), true);
  await sharing.tidyGroup(w.client, group);
  assert.equal(w.db.rows.length, 1); assert.equal(w.db.rows[0].user_id, FATHER); assert.equal(w.db.rows[0].share_group, null, 'single remaining copy is no longer shared');
});

test('a failed refresh restores the other copy\'s image path', async () => {
  const w = world({ rows: [router, { ...router, id: 'm1', user_id: MOTHER, storage_path: 'mother/x.png', share_group: 'g' }], objects: ['father/a.png', 'mother/x.png'], failCopy: true });
  assert.equal(await sharing.refreshCopy(w.client, 'father/b.png', w.db.rows[1], ids), false);
  assert.equal(w.db.rows[1].storage_path, 'mother/x.png'); assert.ok(w.db.objects.has('mother/x.png'));
});
