import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, deps) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
   compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
 }).outputText, { exports, require: name => deps[name], Buffer, Response, Request, URL, Date, Blob });
 return exports;
}
const id = '00000000-0000-0000-0000-000000000001';
const asset = '00000000-0000-0000-0000-000000000002.webp';
const course = 'draft-00000000-0000-0000-0000-000000000003';
const edition = { id, course_id: course, state: 'staging' };
const lesson = { id: course, language: 'en', guide: { steps: [{ media: { key: asset, reviewed: true } }] } };
const validImage = () => new Blob(['RIFF0000WEBP']);

function publisher({ owned = true, fails = false, confirmed = true, invalid = false, activationLost = false } = {}) {
 const events = [];
 let state = 'staging';
 const draft = { content: lesson, revision: 2, owned_media: owned ? [asset] : [] };
 const db = {
   rpc: async (_method, args) => {
     events.push([args.p_action, args]);
     if (args.p_action === 'activate') {
       state = 'active';
       if (activationLost) return { error: Error('lost response') };
     }
     if (args.p_action === 'fail') state = 'failed';
     return { data: id };
   },
   from: () => ({
     select() { return this; }, eq() { return this; }, order() { return this; }, async limit() { return { data: [], error: null }; },
   }),
   storage: { from: bucket => ({
     download: async path => { events.push(['download', bucket, path]); return { data: invalid ? new Blob(['bad']) : validImage() }; },
     upload: async path => { events.push(['upload', bucket, path]); return { error: fails ? Error('unavailable') : null }; },
     remove: async paths => { events.push(['remove', bucket, paths]); return {}; },
   }) },
 };
 let uuid = 5;
 const route = load('app/api/explore/private/[courseId]/route.ts', {
   'node:crypto': { randomUUID: () => `00000000-0000-0000-0000-00000000000${uuid++}` },
   '@/lib/caregiver-drafts-server': {
     caregiverDraftSession: async () => ({ owner: 'owner', session: {} }), getCaregiverDraft: async () => draft,
     DRAFT_BUCKET: 'drafts', draftMediaPath: (owner, draftId, key) => `${owner}/${draftId}/${key}`,
   },
   '@/lib/caregiver-draft-content': { draftIdPattern: { test: value => value === course } },
   '@/lib/companion-request-origin': { isSameOriginCompanionRequest: request => request.headers.get('origin') === 'https://test.invalid' },
   '@/lib/explore-cms': { readCmsBody: request => request.json(), validateCmsLesson: value => ({ lesson: JSON.parse(JSON.stringify(value)) }) },
   '@/lib/explore-private': { PRIVATE_EDITION_BUCKET: 'editions', privateEdition: async () => ({ ...edition, state }) },
   '@/lib/explore-saved-server': {}, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
 });
 const publish = (revision = 2, origin = 'https://test.invalid') => route.POST(new Request('https://test.invalid/api', {
   method: 'POST', headers: { origin }, body: JSON.stringify({ action: 'publish', revision, reviewed: confirmed }),
 }), { params: Promise.resolve({ courseId: course }) });
 return { publish, events };
}

test('private publication requires origin, review and current draft and refuses unlicensed inherited uploads', async () => {
 const unlicensed = publisher({ owned: false });
 assert.equal((await unlicensed.publish(2, 'https://other.invalid')).status, 403);
 assert.equal((await unlicensed.publish(1)).status, 409);
 assert.equal((await publisher({ confirmed: false }).publish()).status, 409);
 const denied = await unlicensed.publish();
 assert.equal(denied.status, 400);
 assert.match((await denied.json()).error, /reuse permission/);
 assert.ok(!unlicensed.events.some(([event]) => event === 'stage' || event === 'download'));
});

test('publication stages first, validates and copies private media before activation, and keeps active copies after a lost response', async () => {
 for (const activationLost of [false, true]) {
   const f = publisher({ activationLost });
   const res = await f.publish();
   assert.equal(res.status, 201);
   const published = (await res.json()).id;
   assert.deepEqual(f.events.map(([event]) => event), ['sweep', 'stage', 'download', 'upload', 'activate']);
   assert.equal(f.events[2][2], `owner/${course}/${asset}`);
   assert.match(f.events[3][2], new RegExp(`^${published}/`));
   assert.equal(f.events[1][1].p_content.guide.steps[0].media.reviewed, true);
   assert.equal(lesson.guide.steps[0].media.key, asset);
 }
});

test('failed uploads are never activated and failed staging objects are offered for cleanup', async () => {
 for (const options of [{ fails: true }, { invalid: true }]) {
   const f = publisher(options);
   assert.equal((await f.publish()).status, 503);
   const actions = f.events.map(([event]) => event);
   assert.ok(!actions.includes('activate'));
   assert.deepEqual(actions.slice(-2), ['fail', 'remove']);
 }
});

test('learner media rechecks grant and exact key before private download', async () => {
 let authorized = true, granted = true;
 let downloads = 0;
 const route = load('app/api/companion/explore/private-media/[grant]/[key]/route.ts', {
   '@/lib/companion-authorization': { resolveCompanionAccess: async () => ({ ok: authorized, mode: 'end-user', profile: { id: 'owner-learner' } }) },
   '@/lib/explore-approved-server': { exploreLanguage: () => 'en' },
   '@/lib/caregiver-draft-content': { draftMediaPattern: /^[a-f0-9-]{36}\.webp$/ },
   '@/lib/explore-private': { PRIVATE_EDITION_BUCKET: 'private', resolvePrivateGrant: async (_db, profile, grant, language) => {
     assert.deepEqual([profile, grant, language], ['owner-learner', id, 'en']);
     return granted ? { edition, lesson } : null;
   } },
   '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ storage: { from: bucket => ({
     download: async path => { assert.equal(bucket, 'private'); assert.equal(path, `${id}/${asset}`); downloads++; return { data: validImage() }; },
   }) } }) },
 });
 const read = key => route.GET(new Request('https://test.invalid'), { params: Promise.resolve({ grant: id, key }) });
 const allowed = await read(asset);
 assert.equal(allowed.status, 200);
 assert.match(allowed.headers.get('cache-control'), /private, no-store/);
 assert.equal((await read(`${id}.webp`)).status, 404);
 granted = false;
 assert.equal((await read(asset)).status, 404);
 authorized = false;
 assert.equal((await read(asset)).status, 404);
 assert.equal(downloads, 1);
});
