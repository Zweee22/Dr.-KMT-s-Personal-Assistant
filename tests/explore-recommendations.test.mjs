import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, require: name => deps[name], URL, Response, AbortSignal });
  return exports;
}

const id = '332bda8a-cc23-4800-9ea0-d768ace396b0';
const edition = { lesson_id: 'directions', language: 'en', version: 2, content: { guide: { title: 'Directions' } } };
const helper = load('lib/explore-recommendations.ts', {
  './explore-published': { approvedPublishedLesson: row => row.expired ? null : { id: row.lesson_id, guide: row.content.guide } },
});

test('recommendation retrieval scopes the lookup before validating its exact edition', async () => {
  let row = { id, edition };
  const db = { from(table) {
    assert.equal(table, 'explore_recommendations');
    const filters = {};
    const query = {
      select: () => query, eq(key, value) { filters[key] = value; return query; },
      abortSignal: () => query, async maybeSingle() {
        assert.equal(filters.id, id);
        return { data: filters.profile_id === 'owned' ? row : null };
      },
    };
    return query;
  } };
  assert.equal((await helper.findRecommendation(db, 'owned', 'en', id)).version, 2);
  assert.equal(await helper.findRecommendation(db, 'foreign', 'en', id), null);
  assert.equal(await helper.findRecommendation(db, 'owned', 'my', id), null);
  row = { id, edition: { ...edition, expired: true } };
  assert.equal(await helper.findRecommendation(db, 'owned', 'en', id), null);
});

test('caregiver preview, share and withdrawal require an owned profile and scoped mutations', async () => {
  const mutations = [];
  const db = {};
  let role = 'caregiver', valid = true;
  const caregiver = { rpc: async (name, args) => {
    mutations.push([name, JSON.stringify(args)]);
    return { data: name === 'share_explore_edition' ? id : true };
  } };
  const route = load('app/api/profiles/[profileId]/explore/route.ts', {
    '@/lib/companion-authorization': { resolveCompanionAccess: async profileId => profileId === 'owned'
      ? { ok: true, mode: role, profile: { id: 'owned' }, supabase: caregiver } : { ok: false } },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: request => request.headers.get('origin') === 'https://example.test' },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
    '@/lib/explore-approved-server': { exploreLanguage: () => 'en' },
    '@/lib/explore-cms': { materializeCmsLesson: lesson => lesson.guide },
    '@/lib/explore-recommendations': { ...helper, courseLibrary: async () => [], listRecommendations: async () => [],
      findCourseEdition: async (client, language, key) => {
        assert.equal(client, db);
        assert.equal(language, 'en');
        return valid && key.lessonId === 'directions' && key.version === 2 ? edition.content : null;
      } },
    '@/lib/help-threads': { isUuid: value => value === id, readJsonBody: request => request.json() },
  });
  const context = profileId => ({ params: Promise.resolve({ profileId }) });
  const request = (method, body, origin = 'https://example.test') => new Request('https://example.test/api/explore', {
    method, body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json' },
  });
  const preview = new Request('https://example.test/api/explore?lessonId=directions&version=2');
  assert.equal((await route.GET(preview, context('owned'))).status, 200);
  assert.equal((await route.GET(preview, context('foreign'))).status, 403);
  role = 'end-user';
  assert.equal((await route.GET(preview, context('owned'))).status, 403);
  role = 'caregiver';
  const key = { lessonId: 'directions', version: 2, profileId: 'foreign', language: 'my' };
  assert.equal((await route.POST(request('POST', key, 'https://another.test'), context('owned'))).status, 403);
  assert.equal((await route.POST(request('POST', key), context('foreign'))).status, 403);
  valid = false;
  assert.equal((await route.POST(request('POST', key), context('owned'))).status, 404);
  assert.equal(mutations.length, 0);
  valid = true;
  assert.equal((await route.POST(request('POST', key), context('owned'))).status, 200);
  assert.equal((await route.DELETE(request('DELETE', { id }), context('foreign'))).status, 403);
  assert.equal((await route.DELETE(request('DELETE', { id }), context('owned'))).status, 200);
  assert.deepEqual(mutations.map(([name, args]) => [name, JSON.parse(args)]), [
    ['share_explore_edition', { p_profile_id: 'owned', p_lesson_id: 'directions', p_language: 'en', p_version: 2 }],
    ['withdraw_explore_recommendation', { p_profile_id: 'owned', p_id: id }],
  ]);
});

test('the caregiver library presents the latest valid published editions for the selected language', async () => {
  const rows = [
    { ...edition, version: 3 },
    edition,
    { ...edition, lesson_id: 'expired', expired: true },
    { ...edition, lesson_id: 'older', version: 2, expired: true },
    { ...edition, lesson_id: 'older', version: 1 },
  ];
  const db = { from(table) {
    assert.equal(table, 'explore_lesson_editions');
    const query = {
      select: () => query, eq(column, value) {
        assert.equal(column, 'language');
        assert.equal(value, 'en');
        return query;
      },
      order: () => query, range: () => query, abortSignal: async () => ({ data: rows }),
    };
    return query;
  } };
  const approvals = load('lib/explore-recommendations.ts', {
    './explore-published': { approvedPublishedLesson: row => row.expired ? null : { id: row.lesson_id, topic: 'google-maps', guide: row.content.guide } },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(await approvals.courseLibrary(db, 'en'))), [
    { lessonId: 'directions', version: 3, title: 'Directions', topic: 'google maps' },
  ]);
});

test('the shared library can browse and preview without a selected person and lists only owned recipients', async () => {
  let allowed = true;
  const requestedProfiles = [];
  const client = {
    from(table) {
      assert.equal(table, 'profiles');
      const query = {
        select: () => query,
        eq(column, id) { assert.equal(column, 'caregiver_id'); assert.equal(id, 'caregiver'); return query; },
        order: async () => ({ data: [{ id: 'owned', name: 'Learner', preferred_name: null, language: 'Burmese' }] }),
      };
      return query;
    },
  };
  const route = load('app/api/explore/course-library/route.ts', {
    '@/lib/caregiver-approval': { resolveCourseLibraryCaregiver: async session => {
      assert.equal(session, client);
      return allowed ? { id: 'caregiver' } : null;
    } },
    '@/lib/supabase/server': { createServerSupabaseClient: async () => client },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({}) },
    '@/lib/explore-approved-server': { exploreLanguage: value => value === 'Burmese' ? 'my' : 'en' },
    '@/lib/explore-cms': { materializeCmsLesson: value => value },
    '@/lib/explore-recommendations': { ...helper,
      courseLibrary: async (_db, language) => [{ title: language }],
      findCourseEdition: async (_db, language, key) => {
        assert.equal(language, 'en');
        assert.equal(key.lessonId, 'directions');
        return edition.content.guide;
      },
      listRecommendations: async (_db, profile) => {
        requestedProfiles.push(profile);
        return [{ id, edition }];
      },
    },
  });
  const call = (query = '') => route.GET(new Request(`https://example.test/api/explore/course-library${query}`));
  const catalog = await call('?profileId=foreign');
  const body = await catalog.json();
  assert.deepEqual(body.courses.map(course => course.language), ['en', 'my']);
  assert.deepEqual(body.recipients, [{ id: 'owned', name: 'Learner', language: 'my' }]);
  assert.deepEqual(requestedProfiles, ['owned']);
  assert.equal(body.recommendations[0].profileId, 'owned');
  assert.equal((await call('?lessonId=directions&version=2&language=en')).status, 200);
  assert.equal((await call('?lessonId=directions&version=2&language=other')).status, 400);
  allowed = false;
  assert.equal((await call()).status, 403);
  assert.deepEqual(requestedProfiles, ['owned']);
});
