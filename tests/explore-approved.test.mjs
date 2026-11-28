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
    exports, require: name => deps[name], Buffer, AbortSignal, structuredClone,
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
