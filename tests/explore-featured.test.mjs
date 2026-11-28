import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Home's featured lessons: the newest published lessons a parent can open right now, topped up by the built-in ones.
function load(file, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => deps[name], AbortSignal });
  return exports;
}
const guide = (title, steps = 3) => ({ kind: 'guide', title, steps: Array.from({ length: steps }, () => ({ media: null })) });
const future = '2999-01-01';
const lesson = (id, title, over = {}) => ({ id, title, language: 'en', aliases: [`Show me ${title}`], reviewDue: future, guide: guide(title), ...over });
const curated = [{ id: 'google-maps-directions', reviewDue: future, guide: guide('Maps lesson', 9) }, { id: 'google-translate-text', reviewDue: future, guide: guide('Translate lesson', 6) }];
const deps = { 'server-only': {}, './explore-curated': { curatedLessons: curated }, './explore-published': {
  approvedPublishedLesson: ({ content, lesson_id, language }, today) => content.id === lesson_id && content.language === language && content.reviewDue >= today && !content.guide.steps.some(step => step.media && !step.media.reviewed) ? content : null,
  selectPublishedLesson: async (input, language, supabase) => supabase.override?.[input.task] ?? null,
} };
const mod = load('lib/explore-featured.ts', deps);
const db = (rows, error = null) => ({ from: () => ({ select: () => ({ eq: () => ({ order: () => ({ order: () => ({ limit: () => ({ abortSignal: async () => ({ data: rows, error }) }) }) }) }) }) }) });
const row = (l, version = 1) => ({ lesson_id: l.id, language: 'en', version, content: l, published_at: '2026-11-20' });

test('shows the newest published lessons (up to 3), one per lesson, each with the request that starts it', async () => {
  const a = lesson('a', 'A'), b = lesson('b', 'B'), c = lesson('c', 'C'), d = lesson('d', 'D');
  const result = await mod.featuredLessons('en', db([row(a, 2), row(a, 1), row(b), row(c), row(d)]));
  assert.equal(JSON.stringify(result), JSON.stringify([{ id: 'a', title: 'A', task: 'Show me A', steps: 3 }, { id: 'b', title: 'B', task: 'Show me B', steps: 3 }, { id: 'c', title: 'C', task: 'Show me C', steps: 3 }]));
});

test('skips lessons a parent could not open: overdue review, unreviewed media, no start request, wrong id or language', async () => {
  const bad = [lesson('old', 'Old', { reviewDue: '2020-01-01' }), lesson('media', 'Media', { guide: { ...guide('Media'), steps: [{ media: { reviewed: false } }] } }), lesson('none', 'None', { aliases: [] }), lesson('x', 'X'), lesson('my', 'My', { language: 'my' })];
  const rows = bad.map(l => row(l)); rows[3].lesson_id = 'other';
  const result = await mod.featuredLessons('en', db(rows));
  assert.equal(JSON.stringify(result.map(r => r.id)), JSON.stringify(['google-maps-directions', 'google-translate-text']), 'only the built-in lessons remain');
});

test('built-in lessons fill the remaining places (English only); the database being down still shows them', async () => {
  const one = await mod.featuredLessons('en', db([row(lesson('a', 'A'))]));
  assert.equal(JSON.stringify(one.map(r => r.id)), JSON.stringify(['a', 'google-maps-directions', 'google-translate-text']));
  assert.equal(one[1].task, 'How do I use Google Maps?');
  const down = await mod.featuredLessons('en', db(null, { message: 'down' }));
  assert.equal(down.length, 2);
  assert.equal((await mod.featuredLessons('my', db([]))).length, 0, 'no built-in Burmese lessons');
});

test('the route is read only, needs a signed-in parent, and returns nothing when Explore is switched off', () => {
  const route = fs.readFileSync('app/api/companion/explore/featured/route.ts', 'utf8');
  assert.match(route, /export async function GET/); assert.ok(!/export async function (POST|PUT|PATCH|DELETE)/.test(route));
  assert.match(route, /access\.mode !== "end-user"/); assert.match(route, /features\.explore\) return json\(\{ lessons: \[\] \}\)/);
});

test('a published built-in alias never opens a different lesson than the Home tile advertises', async () => {
  const source = db([]);
  source.override = {
    'How do I use Google Maps?': { provenance: { id: 'published-maps' }, guide: guide('Published Maps', 4) },
  };
  const result = await mod.featuredLessons('en', source);
  assert.deepEqual(JSON.parse(JSON.stringify(result[0])), {
    id: 'published-maps', title: 'Published Maps', task: 'How do I use Google Maps?', steps: 4,
  });
});
