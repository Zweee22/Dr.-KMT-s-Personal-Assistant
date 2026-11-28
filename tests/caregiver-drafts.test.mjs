import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, deps) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  vm.runInNewContext(outputText, {
    exports, require: name => deps[name], Buffer, Response, Request, URL, structuredClone,
  });
  return exports;
}

const draftId = 'draft-00000000-0000-0000-0000-000000000001';
const key = '00000000-0000-0000-0000-000000000002.webp';
const original = {
  id: 'maps', language: 'en', topic: 'google-maps', aliases: ['Original'], version: 2, reviewDue: '2099-01-01',
  guide: { kind: 'guide', title: 'Maps', notice: '', steps: [
    { heading: 'Find the map?', instruction: 'Read the map.', sourceIds: [], checkpoint: { version: 1, noInstruction: 'Look again.', completion: true } },
  ] },
};
const helpers = {
  './explore-cms-editor': { categoryLabels: { 'google-maps': 'Google Maps' } },
  './explore-visuals': { visualActions: ['none'], visualApplications: ['other'], visualIntents: ['none'] },
};
const model = load('lib/caregiver-draft-content.ts', helpers);

test('draft normalization accepts incomplete content and protects identities, media and mandatory checkpoint ordering', () => {
  const existing = { ...original, id: draftId };
  const edited = structuredClone(original);
  edited.guide.title = '';
  edited.guide.steps.push({ heading: '', instruction: '', sourceIds: [] });
  const saved = model.draftContent(edited, existing);
  assert.equal(saved.id, draftId);
  assert.equal(saved.version, undefined);
  assert.equal(saved.guide.title, '');
  assert.equal(saved.guide.steps[0].checkpoint.completion, false);
  assert.equal(saved.guide.steps[1].checkpoint.completion, true);
  edited.guide.steps[0].media = { key };
  assert.throws(() => model.draftContent(edited, existing), /illustration from this draft/);
  assert.equal(original.guide.steps.length, 1);
});

test('adaptation is caregiver-only, checks the exact public edition and copies the content under a fresh ID', async () => {
  let approval = false, available = false;
  const writes = [];
  const route = load('app/api/explore/drafts/route.ts', {
    'node:crypto': { randomUUID: () => draftId.slice(6) },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: req => req.headers.get('origin') === 'https://test.invalid' },
    '@/lib/explore-cms': { readCmsBody: req => req.json() },
    '@/lib/explore-cms-editor': { newCmsLesson: id => ({ ...original, id, reviewDue: '2099-02-01' }) },
    '@/lib/caregiver-drafts-server': {
      caregiverDraftSession: async () => approval ? { owner: 'caregiver' } : null,
      adaptationSource: async (_db, lang, id, version) => available && lang === 'en' && id === 'maps' && version === 2 ? original : null,
    },
    '@/lib/caregiver-draft-content': model,
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (_name, args) => { writes.push(args); return { data: 1 }; } }) },
  });
  const adapt = (version = 2, origin = 'https://test.invalid') => route.POST(new Request('https://test.invalid/api/explore/drafts', {
    method: 'POST', headers: { origin }, body: JSON.stringify({ action: 'adapt', lessonId: 'maps', language: 'en', version, owner: 'forged' }),
  }));
  assert.equal((await adapt()).status, 403);
  approval = true;
  assert.equal((await adapt(2, 'https://other.invalid')).status, 403);
  assert.equal((await adapt()).status, 409);
  available = true;
  assert.equal((await adapt(1)).status, 409);
  assert.equal((await adapt()).status, 201);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].p_owner, 'caregiver');
  assert.equal(writes[0].p_source_version, 2);
  assert.equal(writes[0].p_content.id, draftId);
  assert.equal(writes[0].p_content.guide.steps[0].instruction, original.guide.steps[0].instruction);
  assert.equal(original.id, 'maps');
});

test('draft media requires an owned draft and serves only the specific owned or still-approved source key', async () => {
  const calls = [];
  let approved = false, ownsDraft = false, ownedMedia = false, sourceActive = false, validBytes = true;
  const content = structuredClone(original);
  content.guide.steps[0].media = { key };
  const route = load('app/api/explore/drafts/[id]/media/[key]/route.ts', {
    '@/lib/caregiver-draft-content': model,
    '@/lib/caregiver-drafts-server': {
      DRAFT_BUCKET: 'draft-bucket',
      draftMediaPath: (owner, id, file) => `${owner}/${id}/${file}`,
      caregiverDraftSession: async () => approved ? { owner: 'owner', session: {} } : null,
      getCaregiverDraft: async (_session, owner, id) => ownsDraft && owner === 'owner' && id === draftId
        ? { content, owned_media: ownedMedia ? [key] : [] } : null,
      sourceImages: async () => new Set(sourceActive ? [key] : []),
    },
    '@/lib/explore-media-server': { LESSON_MEDIA_BUCKET: 'cms-bucket', LESSON_MEDIA_BYTES: 5 * 1024 * 1024 },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ storage: { from: bucket => ({
      download: async path => { calls.push([bucket, path]); return { data: new Blob([validBytes ? 'RIFF1234WEBP' : 'invalid data']) }; },
    }) } }) },
  });
  const read = (file = key) => route.GET(new Request('https://test.invalid'), { params: Promise.resolve({ id: draftId, key: file }) });
  assert.equal((await read()).status, 404);
  approved = true;
  assert.equal((await read()).status, 404);
  ownsDraft = true;
  assert.equal((await read()).status, 404);
  assert.equal(calls.length, 0);
  sourceActive = true;
  assert.equal((await read()).status, 200);
  assert.deepEqual(calls.at(-1), ['cms-bucket', key]);
  sourceActive = false;
  ownedMedia = true;
  const response = await read();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.deepEqual(calls.at(-1), ['draft-bucket', `owner/${draftId}/${key}`]);
  validBytes = false;
  assert.equal((await read()).status, 404);
  const before = calls.length;
  assert.equal((await read('../other')).status, 404);
  assert.equal(calls.length, before);
});

test('owned draft mutations reject stale revisions and preview replaces unavailable source media with text', async () => {
  const content = structuredClone(original);
  content.id = draftId;
  content.guide.steps[0].media = { key, width: 1, height: 1, alt: 'Map', attribution: 'Original', reviewed: true };
  let canRead = true, approved = true;
  const writes = [];
  const route = load('app/api/explore/drafts/[id]/route.ts', {
    'node:crypto': { randomUUID: () => key.slice(0, -5) },
    '@/lib/caregiver-draft-content': model,
    '@/lib/caregiver-drafts-server': {
      DRAFT_BUCKET: 'draft-bucket',
      caregiverDraftSession: async () => approved ? { owner: 'owner', session: {} } : null,
      getCaregiverDraft: async (_session, owner, id) => canRead && owner === 'owner' && id === draftId
        ? { content, revision: 3, owned_media: [] } : null,
      sourceImages: async () => new Set(),
      cleanupDraftMedia: async () => {},
    },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => true },
    '@/lib/explore-cms': {
      readCmsBody: req => req.json(),
      validateCmsLesson: lesson => ({ lesson }),
      materializeCmsLesson: lesson => lesson.guide,
    },
    '@/lib/explore-media-server': {},
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (_name, args) => {
      writes.push(args);
      return { data: 4 };
    } }) },
  });
  const post = (action, revision = 3) => route.POST(new Request('https://test.invalid/api/explore/drafts', {
    method: 'POST', body: JSON.stringify({ action, revision, lesson: content }),
  }), { params: Promise.resolve({ id: draftId }) });
  assert.equal((await post('save', 2)).status, 409);
  approved = false;
  assert.equal((await post('save')).status, 403);
  approved = true;
  canRead = false;
  assert.equal((await post('delete')).status, 404);
  canRead = true;
  const preview = await (await post('preview')).json();
  assert.deepEqual(preview.missing, [1]);
  assert.equal(preview.preview.steps[0].media, undefined);
  assert.equal(preview.preview.steps[0].instruction, content.guide.steps[0].instruction);
  assert.equal(content.guide.steps[0].media.key, key);
  assert.equal(writes.length, 0);
  assert.equal((await post('delete')).status, 200);
  assert.equal(writes[0].p_content, null);
  assert.equal(writes[0].p_revision, 3);
});

test('image replacement writes only a normalized, revision-bound object in the owned draft namespace', async () => {
  const events = [];
  const content = structuredClone(original);
  content.id = draftId;
  const path = `owner/${draftId}/${key}`;
  let commit = false;
  const route = load('app/api/explore/drafts/[id]/route.ts', {
    'node:crypto': { randomUUID: () => key.slice(0, -5) },
    '@/lib/caregiver-drafts-server': {
      DRAFT_BUCKET: 'draft-bucket',
      draftMediaPath: (owner, id, file) => `${owner}/${id}/${file}`,
      caregiverDraftSession: async () => ({ owner: 'owner', session: {} }),
      getCaregiverDraft: async () => ({ content, revision: 3 }),
      cleanupDraftMedia: async () => events.push(['cleanup']),
    },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => true },
    '@/lib/explore-cms': {},
    '@/lib/explore-media-server': {
      LESSON_MEDIA_BYTES: 64,
      normalizeLessonImage: async (bytes, mime) => {
        events.push(['normalize', bytes.toString(), mime]);
        return { data: Buffer.from('normalized'), width: 5, height: 6 };
      },
    },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({
      storage: { from: () => ({
        upload: async (destination, bytes, options) => {
          events.push(['upload', destination, bytes.toString(), options.upsert]);
          return {};
        },
        remove: async keys => { events.push(['remove', ...keys]); return {}; },
      }) },
      rpc: async (_name, args) => {
        events.push(['write', args.p_owner, args.p_id, args.p_revision, args.p_upload]);
        return { data: commit ? 4 : null };
      },
    }) },
  });
  const upload = (type, body = 'provided bytes') => route.POST(new Request('https://test.invalid/api/explore/drafts?step=0&revision=3', {
    method: 'POST', headers: { 'Content-Type': type }, body,
  }), { params: Promise.resolve({ id: draftId }) });
  assert.equal((await upload('image/svg+xml')).status, 400);
  assert.equal((await upload('image/png', 'x'.repeat(65))).status, 413);
  assert.deepEqual(events, []);
  assert.equal((await upload('image/png')).status, 409);
  assert.deepEqual(events.splice(0), [
    ['normalize', 'provided bytes', 'image/png'], ['upload', path, 'normalized', false],
    ['write', 'owner', draftId, 3, key], ['remove', path],
  ]);
  commit = true;
  const response = await upload('image/png');
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.revision, 4);
  assert.deepEqual(body.lesson.guide.steps[0].media, {
    key, width: 5, height: 6, alt: 'Instructional illustration', attribution: 'Caregiver supplied', reviewed: false,
  });
  assert.deepEqual(events.at(-1), ['cleanup']);
});
