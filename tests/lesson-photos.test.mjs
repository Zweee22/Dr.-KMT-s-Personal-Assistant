import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { serverTiming } from './helpers/server-timing.mjs';
import nodeCrypto from 'node:crypto';

export function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw new Error(`unmocked ${name} in ${file}`); return deps[name]; }, Response, Request, URL, JSON, Number, Object, Array, Set, Map, Buffer, ...extra });
  return exports;
}
const clone = v => JSON.parse(JSON.stringify(v));
const match = load('lib/lesson-photo-match.ts');
const router = { id: 'p-router', name: 'Living room router', location: 'Shelf next to the TV', description: null, createdAt: '2026-11-10' };
const kettle = { id: 'p-kettle', name: 'Kettle', location: 'Kitchen', description: 'Electric kettle', createdAt: '2026-11-11' };
const remote = { id: 'p-remote', name: 'TV remote', location: 'Sofa', description: null, createdAt: '2026-11-12' };
const wifiSteps = [
  { heading: 'Can you open your device’s Settings?', instruction: 'Look for the gear icon called Settings.' },
  { heading: 'Can you find Wi-Fi in Settings?', instruction: 'Tap Wi-Fi to see the networks near you.' },
  { heading: 'Is your home network in the list?', instruction: 'Choose the network name written on your router.' },
];

test('a router photo matches an explicit router instruction, not Wi-Fi controls', () => {
  const result = clone(match.matchStepPhotos(wifiSteps, [router, kettle]));
  assert.deepEqual(result.map(r => [r.step, r.photoId]), [[2, 'p-router']]);
  assert.equal(result[0].name, 'Living room router');
  assert.equal(match.matchStepPhotos([{ heading: 'Boil water', instruction: 'Fill the kettle.' }], [router, remote]).length, 0);
});

test('explicit step keywords narrow an instructional object without introducing unrelated objects', () => {
  const steps = [{ heading: 'Turn it on', instruction: 'Press the power button on the remote control.', photoKeywords: ['remote control'] }];
  assert.deepEqual(clone(match.matchStepPhotos(steps, [router, remote, kettle])).map(r => r.photoId), ['p-remote']);
  const none = [{ heading: 'Can you find Wi-Fi?', instruction: 'Tap Wi-Fi.', photoKeywords: ['kettle'] }];
  assert.deepEqual(clone(match.matchStepPhotos(none, [router, kettle])).map(r => r.photoId), [], 'keywords cannot introduce an unrelated object');
});

test('one photo per step; equal scores pick the most recent photo; Burmese keywords match', () => {
  const routerOld = { ...router, id: 'old', createdAt: '2026-01-01' }, routerNew = { ...router, id: 'new', createdAt: '2026-11-15' };
  assert.deepEqual(clone(match.matchStepPhotos([wifiSteps[2]], [routerOld, routerNew])).map(r => r.photoId), ['new']);
  const burmese = { id: 'p-my', name: 'ဝိုင်ဖိုင် ဆက်တင် မျက်နှာပြင်', location: 'ဧည့်ခန်း', description: null };
  assert.deepEqual(clone(match.matchStepPhotos([{ heading: 'Wi-Fi ကို ရှာပါ', instruction: 'ဝိုင်ဖိုင် ကို နှိပ်ပါ။' }], [burmese])).map(r => r.photoId), ['p-my']);
});

test('photo keywords are validated: up to 8 short words, letters/numbers/spaces/hyphens only', () => {
  assert.deepEqual(clone(match.cleanPhotoKeywords(['router', 'Wi-Fi', 'ဝိုင်ဖိုင်'])), ['router', 'Wi-Fi', 'ဝိုင်ဖိုင်']);
  assert.equal(match.cleanPhotoKeywords(undefined), undefined);
  for (const bad of [['<script>'], Array(9).fill('a'), ['x'.repeat(41)], 'router', [42], []]) assert.equal(match.cleanPhotoKeywords(bad), undefined, JSON.stringify(bad));
});

// ---------- routes ----------
import { appSettingsFake } from './helpers/app-settings-fake.mjs';
const PROFILE = 'profile-a', OTHER = 'profile-b';
const PHOTO_ID = 'aaaaaaaa-0000-4000-8000-000000000001', HIDDEN_ID = 'aaaaaaaa-0000-4000-8000-000000000002';
const guide = { kind: 'guide', title: 'Connect to Wi-Fi', notice: '', sources: [], steps: wifiSteps.map(s => ({ ...s, checkpoint: { version: 1, noInstruction: 'Ask for help.' }, sourceIds: [] })) };
const snapshot = { curated: { id: "test-lesson" }, version: 1, id: 'lesson-1', language: 'en', generatedAt: '2026-11-16T00:00:00Z', device: 'iphone', guide };
const rows = [
  { id: PHOTO_ID, user_id: PROFILE, name: 'Living room router', description: null, location: 'Shelf', created_at: '2026-11-10', use_in_lessons: true, storage_path: `${'profile-a'}/router.jpg` },
  { id: HIDDEN_ID, user_id: PROFILE, name: 'Bedroom router', description: null, location: null, created_at: '2026-11-15', use_in_lessons: false },
  { id: 'aaaaaaaa-0000-4000-8000-000000000003', user_id: OTHER, name: 'Other router', description: null, location: null, created_at: '2026-11-16', use_in_lessons: true },
];
function routeWorld({ feature = true, origin = true, mode = 'end-user', profile = PROFILE, personSwitch = true } = {}) {
  const supabase = {
    from(table) {
      if (table === 'profiles') { const c = { select() { return c; }, eq() { return c; }, maybeSingle: async () => ({ data: { lesson_photos: personSwitch }, error: null }) }; return c; }
      assert.equal(table, 'reference_photos');
      const filters = [];
      const chain = {
        select() { return chain; }, limit() { return chain; },
        eq(column, value) { filters.push([column, value]); return chain; },
        maybeSingle() { return Promise.resolve({ data: result()[0] ?? null, error: null }); },
        then(resolve) { return Promise.resolve({ data: result(), error: null }).then(resolve); },
      };
      const result = () => rows.filter(row => filters.every(([c, v]) => row[c] === v));
      return chain;
    },
  };
  const loaded = [];
  const deps = {
    '@/lib/server-timing': serverTiming,
    '@/lib/companion-authorization': { resolveCompanionAccess: async () => ({ ok: true, mode, profile: { id: profile, language: 'English' }, supabase }) },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/app-settings': appSettingsFake({ features: { lessonPhotos: feature } }),
    '@/lib/explore-saved-server': {
      readSavedBody: async request => request.json(),
      verifySavedGuide: (envelope, p) => envelope?.signature === 'valid' && p === PROFILE ? envelope.snapshot : null,
    },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({}) },
    '@/lib/explore-approved-server': { approvedSnapshot: async value => value?.curated ? value : null, exploreLanguage: () => 'en' },
    '@/lib/explore-adaptive': load('lib/explore-adaptive.ts'),
    '@/lib/learner-copy': { getLearnerCopy: () => ({ lang: 'en' }) },
    '@/lib/lesson-photo-match': match,
    '@/lib/companion-image-server': { createCompanionDisplayWebp: async () => Buffer.from('WEBPDATA') },
    '@/lib/companion-photo-cache': load('lib/companion-photo-cache.ts', { 'server-only': {}, 'node:crypto': nodeCrypto }),
    '@/lib/companion-image-limits': { IMAGE_PAYLOAD_BYTES: 4_000_000 },
    '@/lib/companion-reference-photo': { loadCompanionReferencePhoto: async (_s, p, id) => { loaded.push(id); return { bytes: Buffer.from('x'), mime: 'image/jpeg', name: 'Living room router', storagePath: 'profile-a/router.jpg' }; } },
  };
  return {
    loaded,
    matches: load('app/api/companion/explore/photo-matches/route.ts', deps),
    photo: load('app/api/companion/explore/photo/[photoId]/route.ts', deps),
  };
}
const post = body => new Request('http://localhost/api/companion/explore/photo-matches', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const get = (route, id) => route.GET(new Request(`http://localhost/api/companion/explore/photo/${id}`), { params: Promise.resolve({ photoId: id }) });

test('photo-matches returns only ticked photos of this profile for a signed lesson', async () => {
  const response = await routeWorld().matches.POST(post({ envelope: { snapshot, signature: 'valid' } }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual((await response.json()).matches.map(m => [m.step, m.photoId]), [[2, PHOTO_ID]]);
});

test('photo-matches rejects forged envelopes, other modes, cross-origin requests and the switched-off feature', async () => {
  assert.equal((await routeWorld().matches.POST(post({ envelope: { snapshot, signature: 'forged' } }))).status, 400);
  assert.equal((await routeWorld({ profile: OTHER }).matches.POST(post({ envelope: { snapshot, signature: 'valid' } }))).status, 400, 'issued to another profile');
  assert.equal((await routeWorld({ mode: 'caregiver' }).matches.POST(post({ envelope: { snapshot, signature: 'valid' } }))).status, 403);
  assert.equal((await routeWorld({ origin: false }).matches.POST(post({ envelope: { snapshot, signature: 'valid' } }))).status, 403);
  const off = await routeWorld({ feature: false }).matches.POST(post({ envelope: { snapshot, signature: 'valid' } }));
  assert.equal((await off.json()).code, 'feature_disabled');
  const builtIn = await routeWorld().matches.POST(post({ builtIn: 'google-maps' }));
  assert.equal(builtIn.status, 400, 'the legacy unsigned path is closed');
});

test('the photo route serves only a ticked photo of this profile as a re-checked, version-tagged WebP', async () => {
  const w = routeWorld();
  const ok = await get(w.photo, PHOTO_ID);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/webp');
  assert.equal(ok.headers.get('cache-control'), 'private, no-cache', 'browser must re-ask every time');
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  const tag = ok.headers.get('etag'); assert.match(tag, /^"rp-[\w-]{22}"$/);
  assert.equal(Buffer.from(await ok.arrayBuffer()).toString(), 'WEBPDATA');
  // Same version again: answered from the browser's copy (304), no storage read.
  const again = await w.photo.GET(new Request(`http://localhost/api/companion/explore/photo/${PHOTO_ID}`, { headers: { 'if-none-match': tag } }), { params: Promise.resolve({ photoId: PHOTO_ID }) });
  assert.equal(again.status, 304); assert.equal(again.headers.get('etag'), tag);
  // A fresh browser: served from the server's memory copy, still no second storage read.
  assert.equal((await get(w.photo, PHOTO_ID)).status, 200);
  assert.deepEqual(w.loaded, [PHOTO_ID], 'storage read once; refused photos never read');
  assert.equal((await get(w.photo, HIDDEN_ID)).status, 404, 'unticked photo');
  assert.equal((await get(w.photo, 'aaaaaaaa-0000-4000-8000-000000000003')).status, 404, 'another profile');
  assert.equal((await get(w.photo, 'not-a-uuid')).status, 404);
  assert.equal((await get(routeWorld({ mode: 'caregiver' }).photo, PHOTO_ID)).status, 404);
  assert.equal((await (await get(routeWorld({ feature: false }).photo, PHOTO_ID)).json()).code, 'feature_disabled');
});

test("the caregiver's per-person switch keeps photos out of that person's lessons", async () => {
  const off = routeWorld({ personSwitch: false });
  const response = await off.matches.POST(post({ envelope: { snapshot, signature: 'valid' } }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).matches.length, 0);
  assert.equal((await get(off.photo, PHOTO_ID)).status, 404);
  assert.deepEqual(off.loaded, [], 'storage is never read when the switch is off');
});

test('phone-control checkpoints reject household background objects, room mentions and unrelated keywords', () => {
 const household = { ...router, name: 'Wi-Fi router', description: 'Connect to Wi-Fi through phone Settings', location: 'Next to the Settings tutorial and television' };
 const screen = { id: 'settings-screen', name: 'Phone Settings screen', description: null, location: null };
 const step = { heading: 'Can you locate the phone Settings app?', instruction: 'Find Settings to configure your Wi-Fi router.', photoKeywords: ['router'] };
 assert.equal(match.matchStepPhotos([step], [household]).length, 0);
 assert.equal(match.matchStepPhotos([{ ...step, photoKeywords: undefined }], [household, screen])[0].photoId, screen.id);
 assert.equal(match.matchStepPhotos([{ heading: 'Find the TV remote', instruction: 'Pick up the remote.' }], [router]).length, 0, 'nearby TV is not photo identity');
 assert.equal(match.matchStepPhotos([{ heading: 'Wait in the living room', instruction: 'Stay in the living room.' }], [{ ...kettle, name: 'Living room kettle' }]).length, 0);
 assert.equal(match.matchStepPhotos([{ heading: 'Check the router label', instruction: 'Find the label on your router.' }], [household])[0].photoId, household.id);
});

test('No-branch background objects do not influence question-photo matching', async () => {
 const isolated = structuredClone(snapshot);
 isolated.guide.steps = [{ heading: 'Can you locate Settings?', instruction: 'Open Settings.', checkpoint: { noInstruction: 'Ask your caregiver to check the router.' } }];
 const w = routeWorld();
 // The fake verifier accepts this synthetic envelope; the production route uses signed content.
 const response = await w.matches.POST(post({ envelope: { snapshot: isolated, signature: 'valid' } }));
 assert.equal(response.status, 200); assert.deepEqual((await response.json()).matches, []);
});
