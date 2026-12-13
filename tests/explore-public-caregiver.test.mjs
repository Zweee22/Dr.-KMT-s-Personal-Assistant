import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, deps) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { exports, require: name => deps[name], AbortSignal, Buffer, Response, URL });
  return exports;
}
const course = 'draft-12345678-1234-1234-1234-123456789abc';
const lessonOf = content => content.ok ? { topic: 'messaging', guide: { title: content.title, steps: content.steps } } : null;
const deps = {
  'server-only': {},
  './explore-cms': { materializeCmsLesson: lesson => ({ kind: 'guide', title: lesson.guide.title, steps: lesson.guide.steps }) },
  './explore-published': { approvedPublishedLesson: row => lessonOf(row.content) },
  './explore-private': { privateEditionLesson: edition => lessonOf(edition.content) },
  './caregiver-draft-content': { draftIdPattern: /^draft-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/ },
};
const api = load('lib/explore-public.ts', deps);
const edition = (over = {}) => ({ id: 'e1', course_id: course, owner_id: 'o', language: 'my', version: 2, state: 'active',
  content: { ok: true, title: 'Viber video call', steps: [{ heading: 'a', photoKeywords: ['x'] }] }, ...over });
const caregiverRow = (over = {}) => ({ course_id: course, language: 'my', author_name: 'Daw Aye', withdrawn_at: null, published_at: '2026-12-13', edition: edition(), ...over });
const adminRow = { lesson_id: 'grab-ride', language: 'en', version: 1, withdrawn_at: null,
  edition: { lesson_id: 'grab-ride', language: 'en', version: 1, content: { ok: true, title: 'Book a Grab', steps: [{}] } } };

function fakeDb(tables, broken = []) {
  return { from(table) {
    const filters = {};
    const rows = () => broken.includes(table) ? null : (tables[table] ?? []).filter(row => Object.entries(filters).every(([k, v]) => row[k] === v));
    const result = () => broken.includes(table) ? { data: null, error: new Error('relation does not exist') } : { data: rows(), error: null };
    const q = {
      select: () => q, eq(k, v) { filters[k] = v; return q; }, is(k, v) { filters[k] = v; return q; },
      order: () => q, range: () => q, abortSignal: () => q,
      async maybeSingle() { const r = result(); return r.error ? r : { data: r.data[0] ?? null, error: null }; },
      then(resolve) { return Promise.resolve(resolve(result())); },
    };
    return q;
  } };
}

test('caregiver public lesson opens with its author while the edition is active and eligible', async () => {
  const lesson = await api.publicLesson(fakeDb({ explore_caregiver_public_editions: [caregiverRow()] }), 'my', course);
  assert.equal(lesson.author, 'Daw Aye');
  assert.equal(lesson.editionId, 'e1');
  assert.equal(lesson.version, 2);
  assert.equal(lesson.guide.title, 'Viber video call');
  assert.equal(lesson.guide.steps[0].photoKeywords, undefined);
});

for (const [name, row, language] of [
  ['archived edition', caregiverRow({ edition: edition({ state: 'archived' }) }), 'my'],
  ['withdrawn', caregiverRow({ withdrawn_at: '2026-12-13' }), 'my'],
  ['language mismatch', caregiverRow(), 'en'],
  ['ineligible (expired review)', caregiverRow({ edition: edition({ content: { ok: false } }) }), 'my'],
  ['edition from another course', caregiverRow({ edition: edition({ course_id: 'draft-00000000-0000-0000-0000-000000000000' }) }), 'my'],
]) test(`caregiver public lesson is hidden: ${name}`, async () => {
  assert.equal(await api.publicLesson(fakeDb({ explore_caregiver_public_editions: [row] }), language, course), null);
  if (name !== 'language mismatch') assert.equal((await api.publicCourses(fakeDb({ explore_caregiver_public_editions: [row] }), '', '', 0)).items.length, 0);
});

test('catalogue lists admin and caregiver lessons; only caregiver items carry an author', async () => {
  const { items } = await api.publicCourses(fakeDb({ explore_public_editions: [adminRow], explore_caregiver_public_editions: [caregiverRow()] }), '', '', 0);
  assert.deepEqual(JSON.parse(JSON.stringify(items)), [
    { id: 'grab-ride', language: 'en', title: 'Book a Grab', topic: 'messaging', steps: 1 },
    { id: course, language: 'my', title: 'Viber video call', topic: 'messaging', steps: 1, author: 'Daw Aye' },
  ]);
});

test('caregiver table unavailable (not yet migrated): admin lessons still list, caregiver URL is not found', async () => {
  const db = fakeDb({ explore_public_editions: [adminRow] }, ['explore_caregiver_public_editions']);
  assert.equal((await api.publicCourses(db, '', '', 0)).items.length, 1);
  assert.equal(await api.publicLesson(db, 'my', course), null);
});

test('public media for a caregiver lesson comes from its pinned edition folder in the private bucket', async () => {
  const key = '12345678-1234-1234-1234-123456789abc.webp';
  const downloads = [];
  const db = { storage: { from: bucket => ({ download: async path => { downloads.push(`${bucket}:${path}`); return { data: new Blob(['RIFF1234WEBPdata']) }; } }) } };
  const route = load('app/api/learn/[language]/[lessonId]/media/[key]/route.ts', {
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
    '@/lib/explore-private': { PRIVATE_EDITION_BUCKET: 'explore-private-edition-media' },
    '@/lib/explore-public': { publicLesson: async (_db, language, id) => id === course && language === 'my'
      ? { editionId: 'e1', author: 'Daw Aye', guide: { steps: [{ media: { key, reviewed: true } }] } } : null },
  });
  const get = (k, id = course) => route.GET(new Request('https://example.test'), { params: Promise.resolve({ language: 'my', lessonId: id, key: k }) });
  assert.equal((await get(key)).status, 200);
  assert.deepEqual(downloads, [`explore-private-edition-media:e1/${key}`]);
  assert.equal((await get('12345678-1234-1234-1234-123456789abd.webp')).status, 404, 'key from another edition');
  assert.equal((await get(key, 'draft-00000000-0000-0000-0000-000000000000')).status, 404, 'not public');
  assert.equal(downloads.length, 1);
});

test('catalogue cards show the caregiver author in the card language', () => {
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('app/learn/public-catalogue.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports, require: name => ({
    'react/jsx-runtime': { jsx, jsxs: jsx }, 'next/link': { default: 'a' }, './course-search': { default: 'search' },
    '@/lib/explore-public': {}, '@/lib/supabase/admin': {}, '@/app/ui/portal/kit': { Strip: 'strip' },
    '@/app/ui/portal/line-art': { TopicArt: 'art', topicSlug: t => t }, './catalogue-query': {},
  })[name] });
  const text = items => JSON.stringify(exports.CatalogueGrid({ items }));
  const base = { id: 'x', language: 'en', title: 'T', topic: 'messaging', steps: 2 };
  assert.match(text([{ ...base, author: 'Daw Aye' }]), /By Daw Aye/);
  assert.match(text([{ ...base, language: 'my', author: 'Daw Aye' }]), /Daw Aye ရေးသားသည်/);
  assert.doesNotMatch(text([base]), /By |ရေးသားသည်/);
});
