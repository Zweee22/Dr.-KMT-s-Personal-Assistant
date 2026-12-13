import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';

function load(path, deps = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(code, {
    exports, require: name => deps[name], Buffer, AbortSignal, structuredClone, Request, Response, URL,
    process: { env: { COMPANION_ACCESS_CODE_HMAC_KEY: 'phase-one-test-secret-'.repeat(3) } },
  });
  return exports;
}
const visuals = load('lib/explore-visuals.ts');
const photos = load('lib/lesson-photo-match.ts');
const explore = load('lib/explore.ts', { './explore-visuals': visuals, './lesson-photo-match': photos });
const matching = load('lib/explore-visual-matching.ts', { './explore-visuals': visuals });
const reliability = load('lib/explore-reliability.ts');
const sources = load('lib/explore-sources.ts', { './explore-reliability': reliability });
const saved = load('lib/explore-saved-server.ts', {
  'node:crypto': crypto, './explore': explore, './explore-sources': sources,
  './explore-visual-matching': matching, './explore-saved': { MAX_SNAPSHOT_BYTES: 262144 },
});
const curated = load('lib/explore-curated.ts', Object.fromEntries(
  ['google-maps-directions', 'google-translate-text'].map(id => {
    const path = `content/explore/${id}.en.v2.json`;
    return [`../${path}`, { default: JSON.parse(fs.readFileSync(path, 'utf8')) }];
  }),
));
const cms = load('lib/explore-cms.ts', {
  './explore': explore, './explore-visuals': visuals, './lesson-photo-match': photos,
  './explore-sources': sources, './explore-visual-matching': matching, './explore-reliability': reliability,
});
const published = load('lib/explore-published.ts', {
  './explore-cms': cms, './explore-curated': curated, './explore-cms-format': load('lib/explore-cms-format.ts'),
});
const { approvedSnapshot } = load('lib/explore-approved-server.ts', {
  './explore-saved-server': saved, './explore-curated': curated, './explore-published': published,
  './explore-cms': cms, './explore': explore, './explore-sources': sources,
});
const { approvedChatLesson } = load('lib/explore-chat.ts', {
  './explore-published': published, './explore-curated': curated,
});
const edition = {
  lesson_id: 'reviewed-translation', version: 4, language: 'en',
  content: {
    id: 'reviewed-translation', version: 4, topic: 'google-translate', guide: curated.curatedLessons[1].guide,
    language: 'en', aliases: ['Translate a practice sentence'], reviewDue: '2999-01-01',
  },
};

function learnerDb(rows = [], error = null) {
  return {
    from(table) {
      assert.equal(table, 'explore_lesson_editions', 'the catalog reads only published editions');
      const filters = {};
      const matchingRows = () => rows.filter(row => Object.entries(filters).every(([key, value]) => row[key] === value));
      const query = {
        select: () => query, eq(key, value) { filters[key] = value; return query; },
        order: () => query, limit: () => query, abortSignal: () => query, range: () => query,
        async maybeSingle() { return { data: matchingRows()[0] ?? null, error }; },
        then(resolve) { return Promise.resolve(resolve({ data: matchingRows(), error })); },
      };
      return query;
    },
  };
}

test('approval requires matching materialized content and the exact accessible edition in the learner language', async () => {
  const guide = cms.materializeCmsLesson(cms.validateCmsLesson(edition.content).lesson);
  const curated = { id: edition.lesson_id, version: edition.version, startingPoint: 'beginning' };
  const signed = saved.issueSavedGuide(guide, 'learner-a', 'en', 'unknown', curated);
  assert.equal(saved.verifySavedGuide(signed, 'learner-b'), null);
  assert.ok(await approvedSnapshot(saved.verifySavedGuide(signed, 'learner-a'), learnerDb([edition]), 'en'));
  assert.equal(await approvedSnapshot(signed.snapshot, learnerDb([edition]), 'my'), null);
  assert.equal(await approvedSnapshot(signed.snapshot, learnerDb([]), 'en'), null);
  assert.ok(await approvedSnapshot(signed.snapshot, learnerDb([{ ...edition, version: 5 }, edition]), 'en'), 'a still-reviewed historical edition remains approved');
  assert.equal(await approvedSnapshot(signed.snapshot, learnerDb([{ ...edition, version: 5 }]), 'en'), null);
  assert.equal(await approvedSnapshot(signed.snapshot, learnerDb([{ ...edition, content: { ...edition.content, reviewDue: '2020-01-01' } }]), 'en'), null);
  const altered = structuredClone(guide);
  altered.steps[0].instruction = 'A replacement instruction.';
  assert.equal(await approvedSnapshot(saved.issueSavedGuide(altered, 'learner-a', 'en', 'unknown', curated).snapshot, learnerDb([edition]), 'en'), null);
  const legacy = saved.issueSavedGuide(guide, 'learner-a', 'en', 'unknown');
  assert.ok(saved.verifySavedGuide(legacy, 'learner-a'), 'legacy signature still verifies');
  assert.equal(await approvedSnapshot(legacy.snapshot, learnerDb([edition]), 'en'), null);
});

test('chat only recommends an accessible approved match and leaves informational chat alone', async () => {
  assert.match(await approvedChatLesson('Find a course on Translate a practice sentence', 'en', learnerDb([edition]), true), /in Explore/);
  for (const [db, lang, enabled] of [[learnerDb(), 'en', true], [learnerDb([edition]), 'my', true], [learnerDb([edition]), 'en', false]]) {
    const reply = await approvedChatLesson('Start a course on Translate a practice sentence', lang, db, enabled);
    assert.doesNotMatch(reply, /practice sentence|in Explore/);
  }
  assert.match(await approvedChatLesson('Generate an interactive lesson on an unmatched topic', 'en', learnerDb(), true), /couldn’t find a lesson/);
  assert.equal(await approvedChatLesson('What is text translation?', 'en', learnerDb(), true), null);
});

test('current reviewed built-ins retain their complete and explicitly shortened variants', async () => {
  const input = { task: 'How do I use Google Maps?', clarification: '', device: 'iphone', country: '' };
  for (const clarification of ['', 'I have Google Maps open']) {
    const selection = curated.selectCuratedLesson({ ...input, clarification }, 'en');
    const used = new Set(selection.guide.steps.flatMap(step => step.sourceIds));
    const refs = sources.savedSourceReferences.filter(ref => used.has(ref.id)).map(({ id, label, url }) =>
      ({ id, label, url, checkedAt: '2026-11-09T00:00:00.000Z' }));
    const envelope = saved.issueSavedGuide({ ...selection.guide, sources: refs }, 'learner-a', 'en', 'iphone', selection.provenance);
    assert.ok(await approvedSnapshot(envelope.snapshot, learnerDb(), 'en'));
  }
});

test('published media requires the same approved content validation and learner language as lessons', async () => {
  const media = {
    key: '12345678-1234-1234-1234-123456789abc.webp', width: 40, height: 40,
    alt: 'Example field', attribution: 'Test', reviewed: true,
  };
  const content = structuredClone(edition.content);
  content.guide.steps[0].media = media;
  const row = { ...edition, content };
  function catalog(rows) {
    return {
      from(table) {
        assert.equal(table, 'explore_lesson_editions');
        const query = {
          select: () => query, eq(column, language) {
            assert.equal(column, 'language');
            rows = rows.filter(entry => entry.language === language);
            return query;
          },
          contains(column, value) {
            assert.equal(column, 'content');
            assert.equal(value.guide.steps[0].media.key, media.key);
            assert.equal(value.guide.steps[0].media.reviewed, true);
            return query;
          },
          order: () => query, range: () => query, abortSignal: async () => ({ data: rows }),
        };
        return query;
      },
    };
  }
  assert.equal(await published.canOpenPublishedMedia(media.key, 'en', catalog([row])), true);
  assert.equal(await published.canOpenPublishedMedia(media.key, 'my', catalog([row])), false);
  assert.equal(await published.canOpenPublishedMedia(media.key, 'en', catalog([{ ...row, content: { ...content, reviewDue: '2020-01-01' } }])), false);
  assert.equal(await published.canOpenPublishedMedia(media.key, 'en', catalog([{ ...row, content: { ...content, id: 'invalid-edition' } }])), false);
  assert.equal(await published.canOpenPublishedMedia(media.key, 'en', catalog([{ ...row, version: 5 }])), false);
  content.guide.steps[0].media.reviewed = false;
  assert.equal(await published.canOpenPublishedMedia(media.key, 'en', catalog([row])), false);
});

const publicApi = load('lib/explore-public.ts', {
  './explore-cms': cms, './explore-published': published, 'server-only': {},
  './explore-private': { privateEditionLesson: () => null }, './caregiver-draft-content': { draftIdPattern: /^draft-/ },
});
const approval = { lesson_id: edition.lesson_id, language: 'en', version: 4, withdrawn_at: null, edition };
function publicDb(rows) {
  return { from(table) {
    if (table === 'explore_caregiver_public_editions') { const none = { then: resolve => resolve({ data: [] }) }; for (const m of ['select', 'eq', 'is', 'order', 'range', 'abortSignal']) none[m] = () => none; return none; }
    assert.equal(table, 'explore_public_editions');
    const filters = {};
    let from = 0, to = 99;
    const matches = () => rows.filter(row => Object.entries(filters).every(([key, val]) => row[key] === val));
    const q = {
      select(query) { assert.match(query, /edition:explore_lesson_editions/); return q; },
      eq(key, value) { filters[key] = value; return q; },
      is(key, value) { filters[key] = value; return q; },
      order: () => q, range(a, b) { from = a; to = b; return q; }, abortSignal: () => q,
      async maybeSingle() { return { data: matches()[0] ?? null }; },
      then(resolve) { return Promise.resolve(resolve({ data: matches().slice(from, to + 1) })); },
    };
    return q;
  } };
}

test('anonymous catalogue and stable URLs follow only the explicit public edition pointer', async () => {
  const rows = [];
  const db = publicDb(rows);
  assert.equal((await publicApi.publicCourses(db, '', '', 0)).items.length, 0);
  assert.equal(await publicApi.publicLesson(db, 'en', edition.lesson_id), null);
  rows.push(approval);
  assert.equal((await publicApi.publicCourses(db, 'google translate', 'en', 0)).items[0].id, edition.lesson_id);
  assert.equal((await publicApi.publicCourses(db, 'google translate', 'my', 0)).items.length, 0);
  assert.equal((await publicApi.publicCourses(db, 'unrelated query', '', 0)).items.length, 0);
  const open = () => publicApi.publicLesson(db, 'en', edition.lesson_id);
  assert.equal((await open()).version, 4);
  const newer = { ...edition, version: 5, content: { ...edition.content, version: 5 } };
  rows[0] = { ...approval, edition: newer };
  assert.equal(await open(), null, 'a join to a revision that lacks explicit approval fails closed');
  rows[0] = { ...approval, version: 5, edition: newer };
  assert.equal((await open()).version, 5, 'the same URL follows the newly approved pointer');
  rows[0] = { ...approval, edition: { ...edition, content: { ...edition.content, reviewDue: '2000-01-01' } } };
  assert.equal(await open(), null);
  assert.equal((await publicApi.publicCourses(db, '', '', 0)).items.length, 0);
  rows[0] = { ...approval, withdrawn_at: '2026-11-28T00:00:00Z' };
  assert.equal(await open(), null);
  assert.equal((await publicApi.publicCourses(db, '', '', 0)).items.length, 0);
});

test('public media checks current approval, course scope, review and response bytes before serving', async () => {
  const key = '12345678-1234-1234-1234-123456789abc.webp';
  const wrongKey = '12345678-1234-1234-1234-123456789abd.webp';
  let visible = true, reviewed = true, validBytes = true, downloads = 0;
  const db = { storage: { from(bucket) {
    assert.equal(bucket, 'explore-lesson-media');
    return { download: async requested => {
      assert.equal(requested, key);
      downloads++;
      return { data: new Blob([validBytes ? 'RIFF1234WEBPdata' : 'This is not an image']) };
    } };
  } } };
  const route = load('app/api/learn/[language]/[lessonId]/media/[key]/route.ts', {
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
    '@/lib/explore-public': { publicLesson: async (_db, language, lessonId) =>
      visible && language === 'en' && lessonId === 'approved' ? { guide: { steps: [{ media: { key, reviewed } }] } } : null },
  });
  const fetch = (lessonId = 'approved', k = key) => route.GET(new Request('https://example.test'), {
    params: Promise.resolve({ language: 'en', lessonId, key: k }),
  });
  assert.equal((await fetch('unapproved')).status, 404);
  assert.equal((await fetch('approved', wrongKey)).status, 404);
  reviewed = false;
  assert.equal((await fetch()).status, 404);
  assert.equal(downloads, 0);
  reviewed = true;
  const media = await fetch();
  assert.equal(media.status, 200);
  assert.equal(media.headers.get('cache-control'), 'no-store');
  validBytes = false;
  assert.equal((await fetch()).status, 404);
  visible = false;
  assert.equal((await fetch()).status, 404);
  assert.equal(downloads, 2);
});

test('public approval requires a same-origin administrator and exact confirmed edition', async () => {
  let administrator = false;
  const calls = [];
  const db = {};
  const route = load('app/api/admin/explore/public/route.ts', {
    '@/lib/explore-admin': { resolveExploreAdmin: async () => administrator ? {
      supabase: { rpc: async (name, args) => { calls.push([name, args]); return { data: true }; } },
    } : null },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: request => request.headers.get('origin') === 'https://example.test' },
    '@/lib/explore-recommendations': {
      parseEditionKey: value => value?.lessonId === 'reviewed-translation' && Number.isInteger(value.version) ? value : null,
      findCourseEdition: async (client, language, key) => {
        assert.equal(client, db);
        return language === 'en' && key.version === 4 ? edition.content : null;
      },
    },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
    '@/lib/help-threads': { readJsonBody: request => request.json() },
  });
  const input = { lessonId: edition.lesson_id, language: 'en', version: 4, action: 'approve', reviewed: true };
  const post = (body = input, origin = 'https://example.test') => route.POST(new Request('https://example.test/api/admin/explore/public', {
    method: 'POST', body: JSON.stringify(body), headers: { origin, 'Content-Type': 'application/json' },
  }));
  assert.equal((await post()).status, 403);
  administrator = true;
  assert.equal((await post(input, 'https://foreign.test')).status, 403);
  assert.equal((await post({ ...input, reviewed: false })).status, 409);
  assert.equal((await post({ ...input, version: 5 })).status, 409);
  assert.equal(calls.length, 0);
  assert.equal((await post()).status, 200);
  assert.equal((await post({ ...input, action: 'withdraw', reviewed: false })).status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ['set_explore_public_edition', { p_lesson_id: edition.lesson_id, p_language: 'en', p_version: 4, p_make_public: true, p_review_confirmed: true }],
    ['set_explore_public_edition', { p_lesson_id: edition.lesson_id, p_language: 'en', p_version: 4, p_make_public: false, p_review_confirmed: false }],
  ]);
});
