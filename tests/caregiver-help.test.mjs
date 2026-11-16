import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { appSettingsFake } from './helpers/app-settings-fake.mjs';
import { serverTiming } from './helpers/server-timing.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw new Error(`unmocked import ${name} in ${file}`); return deps[name]; }, Response, Request, URL, Buffer, JSON, Number, Object, Array, crypto, ...extra });
  return exports;
}
const clone = value => JSON.parse(JSON.stringify(value));
const adaptive = load('lib/explore-adaptive.ts', {});
const PROFILE = 'profile-a', OTHER = 'profile-b', PARENT = 'aaaaaaaa-0000-4000-8000-0000000000aa', CARER = 'cccccccc-0000-4000-8000-0000000000cc';
const THREAD = '11111111-0000-4000-8000-000000000001', REQ = '22222222-0000-4000-8000-000000000002';

// A signed lesson as the server would verify it (signature checked by the mocked verifier).
const guide = { kind: 'guide', title: 'Send a photo on WhatsApp', notice: '', sources: [], steps: [0, 1, 2].map(i => ({ heading: `Question ${i + 1}?`, instruction: `Yes path ${i + 1}`, checkpoint: { version: 1, noInstruction: `No path ${i + 1}` }, sourceIds: [] })) };
const snapshot = { version: 1, id: '33333333-0000-4000-8000-000000000003', language: 'en', generatedAt: '2026-11-16T00:00:00Z', device: 'iphone', guide };
const savedServer = {
  verifySavedGuide: (envelope, profile) => envelope?.signature === 'valid' && profile === PROFILE ? envelope.snapshot : null,
  parseSavedSnapshot: value => value,
};
const helpThreads = load('lib/help-threads.ts', { 'server-only': {}, 'node:crypto': { randomUUID: () => REQ }, './explore-adaptive': adaptive, './explore-saved-server': savedServer });

// ---------- context & parsing ----------
test('lesson context comes only from a signed lesson issued to this profile or the built-in lesson', () => {
  const context = helpThreads.buildHelpContext({ envelope: { snapshot, signature: 'valid' }, checkpoint: 'step-1', answer: 'no' }, PROFILE, 'en');
  assert.deepEqual(clone(context), { lessonId: snapshot.id, lessonTitle: 'Send a photo on WhatsApp', stepIndex: 1, stepCount: 3, stepQuestion: 'Question 2?', answer: 'no', shownInstruction: 'No path 2', language: 'en', device: 'iphone' });
  assert.equal(helpThreads.buildHelpContext({ envelope: { snapshot, signature: 'forged' }, checkpoint: 'step-1', answer: 'no' }, PROFILE, 'en'), null, 'tampered');
  assert.equal(helpThreads.buildHelpContext({ envelope: { snapshot, signature: 'valid' }, checkpoint: 'step-1', answer: 'no' }, OTHER, 'en'), null, 'issued to another profile');
  assert.equal(helpThreads.buildHelpContext({ envelope: { snapshot, signature: 'valid' }, checkpoint: 'step-9', answer: null }, PROFILE, 'en'), null, 'unknown step');
  const builtIn = helpThreads.buildHelpContext({ checkpoint: 'directions', answer: null }, PROFILE, 'my');
  assert.equal(builtIn.lessonId, 'built-in-google-maps'); assert.equal(builtIn.language, 'my'); assert.equal(builtIn.shownInstruction, null);
  assert.equal(builtIn.stepIndex, 5); assert.equal(builtIn.stepCount, 9);
  assert.equal(helpThreads.buildHelpContext({ checkpoint: 'step-0', answer: null }, PROFILE, 'en'), null, 'guide step ids need an envelope');
});

test('help requests require a 1–1000 character message, a request id and a valid answer', () => {
  const valid = { checkpoint: 'step-0', answer: 'yes', message: '  I am stuck  ', requestId: REQ };
  assert.equal(helpThreads.parseHelpCreate(valid).message, 'I am stuck');
  assert.equal(helpThreads.parseHelpCreate({ ...valid, answer: undefined }).answer, null);
  for (const bad of [null, [], { ...valid, message: '   ' }, { ...valid, message: 'x'.repeat(1001) }, { ...valid, message: 'bad\u0000' }, { ...valid, requestId: 'nope' }, { ...valid, answer: 'maybe' }, { ...valid, checkpoint: 5 }]) {
    assert.equal(helpThreads.parseHelpCreate(bad), null, JSON.stringify(bad)?.slice(0, 60));
  }
});

test('thread views mark unread from the other side only and never expose identities', () => {
  const row = { id: THREAD, profile_id: PROFILE, status: 'open', lesson_title: 'L', step_index: 0, step_count: 2, step_question: 'Q?', answer: 'no', shown_instruction: 'I', language: 'en', device: 'iphone', created_at: '2026-11-16T10:00:00Z', last_message_at: '2026-11-16T10:05:00Z', caregiver_read_at: '2026-11-16T10:01:00Z', parent_read_at: '2026-11-16T10:00:00Z' };
  const messages = [
    { id: 'm1', thread_id: THREAD, sender_role: 'parent', body: 'Help', created_at: '2026-11-16T10:00:00Z', sender_auth_id: PARENT },
    { id: 'm2', thread_id: THREAD, sender_role: 'caregiver', body: 'Try this', created_at: '2026-11-16T10:05:00Z', sender_auth_id: CARER },
    { id: 'x', thread_id: 'other', sender_role: 'parent', body: 'not mine', created_at: '2026-11-16T09:00:00Z' },
  ];
  const parentView = helpThreads.toThreadView(row, messages, 'parent'), caregiverView = helpThreads.toThreadView(row, messages, 'caregiver');
  assert.equal(parentView.unread, true, 'caregiver replied after the parent last read');
  assert.equal(caregiverView.unread, false, 'own reply is not unread');
  assert.deepEqual(parentView.messages.map(m => m.id), ['m1', 'm2']);
  assert.equal(parentView.context.step, 1);
  assert.ok(!JSON.stringify(parentView).includes(PARENT) && !JSON.stringify(parentView).includes(CARER) && !JSON.stringify(parentView).includes(PROFILE));
});

test('database errors map to friendly responses', () => {
  assert.equal(helpThreads.helpRpcError('CH429').status, 429);
  assert.equal(helpThreads.helpRpcError('CH404').status, 404);
  assert.equal(helpThreads.helpRpcError('42501').status, 403);
  assert.equal(helpThreads.helpRpcError('22023').status, 400);
  assert.equal(helpThreads.helpRpcError('XX000').status, 503);
});

// ---------- routes ----------
function world({ feature = true, origin = true, parentAccess = true, approved = true, owned = [PROFILE], rpc = {}, threadProfile = PROFILE } = {}) {
  const calls = [], notifications = [];
  const settings = appSettingsFake({ features: { caregiverHelp: feature } });
  const query = (table) => {
    const state = { table, filters: [] };
    const chain = {
      select() { return chain; }, order() { return chain; },
      eq(field, value) { state.filters.push([field, value]); return chain; },
      in(field, values) { state.filters.push([field, values]); return chain; },
      limit: async () => { calls.push(['select', table, state.filters]); return { data: table === 'help_threads' ? [] : [], error: null }; },
      maybeSingle: async () => { calls.push(['select', table, state.filters]); return { data: threadProfile ? { profile_id: threadProfile } : null, error: null }; },
    };
    return chain;
  };
  const privileged = { from: query, rpc: async (name, args) => { calls.push(['rpc', name, args]); return rpc[name] ?? { data: { thread_id: THREAD, message_id: 'm1', created_at: 'now', duplicate: false }, error: null }; } };
  const access = load('lib/help-access.ts', {
    'server-only': {},
    './companion-authorization': { resolveCompanionAccess: async () => parentAccess ? { ok: true, mode: 'end-user', profile: { id: PROFILE, language: 'English' }, user: { id: PARENT } } : { ok: false, status: 401 } },
    './caregiver-approval': { isApprovedCaregiver: async () => approved },
    './supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: CARER, is_anonymous: false } }, error: null }) }, from: () => ({ select: () => ({ eq: async (field, value) => { calls.push(['owned', field, value]); return { data: owned.map(id => ({ id })), error: null }; } }) }) }) },
    './app-settings': settings,
    './learner-copy': { getLearnerCopy: () => ({ lang: 'en' }) },
  });
  const common = {
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => privileged },
    '@/lib/help-access': access,
    '@/lib/server-timing': serverTiming,
    '@/lib/help-threads': helpThreads,
    '@/lib/help-notify': { notifyHelpMessage: n => notifications.push(n) },
  };
  const threadGuard = load('lib/help-caregiver-thread.ts', { 'server-only': {}, './supabase/admin': common['@/lib/supabase/admin'], './help-access': access, './help-threads': helpThreads, './companion-request-origin': common['@/lib/companion-request-origin'] });
  const routes = {
    parent: load('app/api/companion/help/route.ts', common),
    parentReply: load('app/api/companion/help/[threadId]/messages/route.ts', common),
    caregiverList: load('app/api/profiles/[profileId]/help/route.ts', common),
    caregiverReply: load('app/api/profiles/[profileId]/help/[threadId]/messages/route.ts', { ...common, '@/lib/help-caregiver-thread': threadGuard }),
    caregiverStatus: load('app/api/profiles/[profileId]/help/[threadId]/status/route.ts', { ...common, '@/lib/help-caregiver-thread': threadGuard }),
    unread: load('app/api/caregiver/help/unread/route.ts', common),
  };
  return { routes, calls, notifications };
}
const json = (url, body) => new Request(`http://localhost${url}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const createBody = { checkpoint: 'directions', answer: 'no', message: 'I cannot find Directions', requestId: REQ, stepQuestion: 'INJECTED CONTEXT' };

test('parent help requests are refused when switched off, cross-origin, or not paired — before any database work', async () => {
  for (const [options, status] of [[{ feature: false }, 503], [{ origin: false }, 403], [{ parentAccess: false }, 403]]) {
    const w = world(options);
    assert.equal((await w.routes.parent.POST(json('/api/companion/help', createBody))).status, status);
    assert.equal(w.calls.filter(c => c[0] === 'rpc').length, 0);
  }
  const off = world({ feature: false });
  assert.equal((await (await off.routes.parent.GET()).json()).code, 'feature_disabled');
});

test('the server builds the context itself; client-supplied context text is ignored', async () => {
  const w = world();
  const response = await w.routes.parent.POST(json('/api/companion/help', createBody));
  assert.equal(response.status, 200);
  const [, name, args] = w.calls.find(c => c[0] === 'rpc');
  assert.equal(name, 'create_help_thread');
  assert.equal(args.p_profile_id, PROFILE, 'profile from the verified pairing');
  assert.equal(args.p_auth_user_id, PARENT);
  assert.equal(args.p_context.stepQuestion, adaptive.adaptiveCheckpoints('en')[5].question);
  assert.ok(!JSON.stringify(args).includes('INJECTED'));
  assert.deepEqual(clone(w.notifications), [{ profileId: PROFILE, from: 'parent' }]);
  const unverifiable = world();
  assert.equal((await unverifiable.routes.parent.POST(json('/api/companion/help', { ...createBody, checkpoint: 'step-2' }))).status, 400);
  assert.equal(unverifiable.calls.filter(c => c[0] === 'rpc').length, 0);
});

test('retries are idempotent (no second notification) and the daily cap returns 429', async () => {
  const duplicate = world({ rpc: { create_help_thread: { data: { thread_id: THREAD, message_id: 'm1', created_at: 'now', duplicate: true }, error: null } } });
  assert.equal((await duplicate.routes.parent.POST(json('/api/companion/help', createBody))).status, 200);
  assert.equal(duplicate.notifications.length, 0);
  const capped = world({ rpc: { create_help_thread: { data: null, error: { code: 'CH429' } } } });
  const response = await capped.routes.parent.POST(json('/api/companion/help', createBody));
  assert.equal(response.status, 429); assert.equal((await response.json()).code, 'help_daily_limit');
});

test('parents only ever read their own profile, and replies validate thread id and message', async () => {
  const w = world();
  await w.routes.parent.GET();
  assert.deepEqual(clone(w.calls.find(c => c[1] === 'help_threads')[2]), [['profile_id', PROFILE]]);
  const params = { params: Promise.resolve({ threadId: 'not-a-uuid' }) };
  assert.equal((await w.routes.parentReply.POST(json('/x', { message: 'hi', requestId: REQ }), params)).status, 400);
  const ok = await w.routes.parentReply.POST(json('/x', { message: 'Thanks', requestId: REQ }), { params: Promise.resolve({ threadId: THREAD }) });
  assert.equal(ok.status, 200);
  assert.equal(w.calls.find(c => c[1] === 'post_help_message')[2].p_auth_user_id, PARENT);
});

test('caregivers need approval and ownership; threads from another profile are refused before the RPC', async () => {
  assert.equal((await world({ approved: false }).routes.caregiverList.GET(new Request('http://localhost/x'), { params: Promise.resolve({ profileId: PROFILE }) })).status, 403);
  assert.equal((await world().routes.caregiverList.GET(new Request('http://localhost/x'), { params: Promise.resolve({ profileId: OTHER }) })).status, 404);
  const mismatch = world({ threadProfile: OTHER });
  const response = await mismatch.routes.caregiverReply.POST(json('/x', { message: 'Hi', requestId: REQ }), { params: Promise.resolve({ profileId: PROFILE, threadId: THREAD }) });
  assert.equal(response.status, 404);
  assert.equal(mismatch.calls.filter(c => c[0] === 'rpc').length, 0);
  const ok = world();
  assert.equal((await ok.routes.caregiverReply.POST(json('/x', { message: 'Tap the blue arrow', requestId: REQ }), { params: Promise.resolve({ profileId: PROFILE, threadId: THREAD }) })).status, 200);
  assert.deepEqual(clone(ok.notifications), [{ profileId: PROFILE, from: 'caregiver' }]);
  assert.equal((await ok.routes.caregiverStatus.POST(json('/x', { status: 'deleted' }), { params: Promise.resolve({ profileId: PROFILE, threadId: THREAD }) })).status, 400);
  assert.equal((await ok.routes.caregiverStatus.POST(json('/x', { status: 'resolved' }), { params: Promise.resolve({ profileId: PROFILE, threadId: THREAD }) })).status, 200);
});

test('unread badge counts only conversations of owned profiles', async () => {
  const none = world({ owned: [] });
  assert.deepEqual(clone(await (await none.routes.unread.GET()).json()), { unread: 0, byProfile: {} });
  const w = world({ owned: [PROFILE, 'profile-c'] });
  await w.routes.unread.GET();
  assert.deepEqual(clone(w.calls.find(c => c[1] === 'help_threads')[2]), [['profile_id', [PROFILE, 'profile-c']]]);
});

test('parent unread badge counts conversations with a caregiver reply after the parent last read', () => {
  const threads = [
    { id: 't1', parent_read_at: '2026-11-16T10:00:00Z' }, // replied after read → unread
    { id: 't2', parent_read_at: '2026-11-16T12:00:00Z' }, // reply before read → read
    { id: 't3', parent_read_at: null },                   // never read, has reply → unread
    { id: 't4', parent_read_at: null },                   // no caregiver reply → not unread
  ];
  const replies = [
    { thread_id: 't1', created_at: '2026-11-16T11:00:00Z' }, { thread_id: 't2', created_at: '2026-11-16T11:00:00Z' },
    { thread_id: 't3', created_at: '2026-11-16T09:00:00Z' }, { thread_id: 'other', created_at: '2026-11-17T00:00:00Z' },
  ];
  assert.equal(helpThreads.countParentUnread(threads, replies), 2);
  assert.equal(helpThreads.countParentUnread([], replies), 0);
});
