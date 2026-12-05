import { createHash } from "node:crypto";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import * as jsxRuntime from 'react/jsx-runtime';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule } from './helpers/astryx-fakes.mjs';
import { appSettingsDeps, appSettingsFake } from './helpers/app-settings-fake.mjs';
import { serverTiming } from './helpers/server-timing.mjs';
import nodeCryptoModule from 'node:crypto';

function load(file, deps, extra = {}) {
  if (deps.react) deps.react.useLayoutEffect ??= deps.react.useEffect;
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require: name => deps[name] ?? imageDeps[name] ?? uiDeps[name] ?? astryxModule(name), Response, Request, FormData, File, URL, URLSearchParams, Buffer, Set, AbortSignal, setTimeout, clearTimeout, document: { addEventListener() {}, removeEventListener() {}, hidden: false, getElementById: () => null }, requestAnimationFrame: fn => fn(), ...extra });
  return exports;
}
const imageDeps = { '@/lib/explore-session': { clearActiveGuide() {}, readActiveGuide() { return null; } }, '@/lib/explore-session-server': { exploreSessionScope: (profile, user) => createHash('sha256').update(JSON.stringify(['explore-session-v1', profile, user])).digest('hex') }, '../install-instructions': { default: 'install-instructions' }, '@/app/companion-logo': { default: 'companion-logo' } };
imageDeps['@/lib/companion-time'] = load('lib/companion-time.ts', { 'server-only': {} });
imageDeps['@/lib/companion-ui-language'] = load('lib/companion-ui-language.ts', {});
imageDeps['@/lib/companion-history'] = load('lib/companion-history.ts', { 'server-only': {} });
imageDeps['@/lib/companion-history-scroll'] = load('lib/companion-history-scroll.ts', {});
const approval = load('lib/caregiver-approval.ts', { 'server-only': {} });
imageDeps['@/lib/caregiver-approval'] = approval;
const imageLimits = load('lib/companion-image-limits.ts', {});
imageDeps['@/lib/companion-image-limits'] = imageDeps['./companion-image-limits'] = imageLimits;
const imageServer = load('lib/companion-image-server.ts', { 'server-only': {}, sharp: { default: sharp } });
imageDeps['@/lib/companion-image-server'] = imageDeps['./companion-image-server'] = imageServer;
imageDeps['@/lib/companion-image-client'] = { prepareCompanionChatImage: async image => image };
imageDeps['@/lib/learning-cards'] = load('lib/learning-cards.ts', { '../data/care_companion_card_library.json': { default: JSON.parse(fs.readFileSync('data/care_companion_card_library.json', 'utf8')) }, '../data/card-image-manifest.json': { default: JSON.parse(fs.readFileSync('data/card-image-manifest.json', 'utf8')) } });
imageDeps['@/lib/learner-copy'] = load('lib/learner-copy.ts', {});
imageDeps['@/lib/chat-limits'] = load('lib/chat-limits.ts', {});
Object.assign(imageDeps, appSettingsDeps());
imageDeps['@/lib/companion-request-origin'] = { isSameOriginCompanionRequest: request => request.headers.get('origin') !== 'https://attacker.example' };
imageDeps['@/lib/server-timing'] = serverTiming;
imageDeps['@/app/ui/states/offline'] = { OfflineBanner: () => null };
imageDeps['@/app/ui/states/state-views'] = { Skeleton: ({ label }) => label };
imageDeps['@/lib/explore'] = load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts', {}), './explore-visuals': load('lib/explore-visuals.ts', {}) });
imageDeps['@/lib/explore-copy'] = load('lib/explore-copy.ts', { './learner-copy': imageDeps['@/lib/learner-copy'] });
imageDeps['./explore'] = { default: 'explore' };
imageDeps['./learner-home'] = { default: 'learner-home' };
imageDeps['./card-learning-game'] = { default: 'learning-explorer' };
imageDeps['./reference-information'] = { default: 'reference-information' };
imageDeps['./learning-reply'] = { default: 'learning-reply' };
imageDeps['./learning-card-preview'] = { default: 'learning-card-preview' };
const photoId = '11111111-1111-4111-8111-111111111111';
const messageId = '33333333-3333-4333-8333-333333333333';
const foreignMessageId = '44444444-4444-4444-8444-444444444444';
const foreignPhotoId = '22222222-2222-4222-8222-222222222222';
const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
function fixture(options = {}) {
  const user = options.user === undefined ? { id: 'anonymous-a', is_anonymous: true } : options.user;
  const profiles = [{ id: 'profile-a', caregiver_id: 'caregiver', end_user_auth_id: 'anonymous-a', name: 'A', language: options.language, timezone: options.timezone, notes: 'Only A context' }, { id: 'profile-b', caregiver_id: 'caregiver', end_user_auth_id: 'anonymous-b', name: 'B', notes: 'Only B context' }];
  const events = [], modelInputs = [], selections = [];
  let responseCount = 0;
  function query(table, privileged = false) {
    const filters = [], q = {
      select(columns) { selections.push({ table, columns }); return this; }, eq(k,v) { filters.push([k,v]); return this; }, order() { return this; }, limit() { return this; },
      update(value) { events.push({ table, action: 'update', value, filters }); return this; },
      async insert(value) { events.push({ table, action: 'insert', value }); return { error: null }; },
      async maybeSingle() { return execute(true); },
      then(resolve, reject) { return execute(false).then(resolve, reject); },
    };
    async function execute(single) {
      events.push({ table, filters: [...filters], privileged });
      if (options.queryError) return { error: { message: 'PRIVATE database error' }, data: null };
      const id = filters.find(([k]) => k === 'user_id')?.[1];
      let rows = [];
      if (table === 'profiles') rows = profiles;
      else if (table === 'companion_access_codes') rows = [{ profile_id: 'profile-a', pairing_id: 'pair-a' }, { profile_id: 'profile-b', pairing_id: 'pair-b' }];
      else if (table === 'messages') rows = options.historyRows || [{ id: messageId, user_id: 'profile-a', role: options.historicalPhoto ? 'assistant' : 'user', content: options.historyText || 'A history', reference_photo_id: options.historicalPhoto ? photoId : null }, { id: foreignMessageId, user_id: 'profile-b', role: 'assistant', content: 'B history', reference_photo_id: foreignPhotoId }];
      else if (table === 'reference_photos' && options.photos) rows = [{ id: photoId, user_id: 'profile-a', name: 'A object', storage_path: options.photoPath || 'profile-a/photo.png' }, { id: foreignPhotoId, user_id: 'profile-b', name: 'B object', storage_path: 'profile-b/photo.png' }];
      else if (table === 'memories') rows = [{ user_id: 'profile-a', content: 'A memory' }];
      else if (table === 'health_info') rows = [{ user_id: 'profile-a', conditions: 'A condition' }];
      else if (table === 'home_services') rows = [{ user_id: 'profile-a', home_address: 'A address', ...(options.household || {}) }];
      rows = rows.filter(row => filters.every(([k,v]) => row[k] === v));
      if (table !== 'profiles' && table !== 'companion_access_codes' && id) assert.equal(id, 'profile-a');
      return { data: single ? rows[0] || null : rows, error: null };
    }
    return q;
  }
  const session = { rpc: async () => ({ data: options.approved !== false, error: options.approvalError || null }), auth: { getUser: async () => ({ data: { user }, error: options.authError || null }), getClaims: async () => ({ data: user ? { claims: { sub: user.id, is_anonymous: user.is_anonymous } } : null, error: options.authError || null }) }, from: table => query(table), storage: { from: () => ({ download: async path => { events.push({ action: 'download', path }); return { data: new Blob([options.storageBytes || png], { type: options.storageMime || 'image/png' }), error: null }; } }) } };
  const admin = { from: table => query(table, true), rpc: async (name,args) => { events.push({ action: name === 'admit_companion_ai_message' ? 'admission' : 'rpc', name, args }); return { data: name === "admit_companion_ai_message" ? options.admissionData ?? !options.dailyLimit : !options.claimRevoked, error: (name === "admit_companion_ai_message" ? options.admissionError : options.rpcError) ? { message: 'PRIVATE RPC error' } : null }; } };
  const auth = load('lib/companion-authorization.ts', { 'server-only': {}, '@/lib/supabase/server': { createServerSupabaseClient: async () => session }, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin } });
  const context = load('lib/buildContext.ts', { './constitution': { constitution: 'Companion rules' } });
  class OpenAI { constructor(config) { assert.equal(config.timeout, 30_000); assert.equal(config.maxRetries, 1); this.responses = { create: async (input, requestOptions) => {
    assert.ok(requestOptions.signal instanceof AbortSignal);
    assert.ok(input.instructions.includes('AUTHORITATIVE SERVER CLOCK'));
    assert.ok(input.instructions.includes('Parent timezone: ' + (options.timezone || 'Asia/Yangon')));
    modelInputs.push(input); responseCount++;
    if (options.modelError) throw new Error('PRIVATE model error');
    if (options.beforeReply) await options.beforeReply();
    if (options.photoCalls && responseCount === 1) return { id: 'response', output_text: '', output: options.photoCalls.map(id => ({ type: 'function_call', name: 'get_reference_photo_image', call_id: 'call', arguments: JSON.stringify({ photo_id: id }) })) };
    return { id: 'response', output_text: options.reply || 'Safe reply', output: [] };
  } }; } }
  const photoHelper = load('lib/companion-reference-photo.ts', { 'server-only': {} });
  const historicalRoute = load('app/api/chat/messages/[messageId]/reference-photo/route.ts', { '@/lib/companion-photo-cache': load('lib/companion-photo-cache.ts', { 'server-only': {}, 'node:crypto': nodeCryptoModule }), '@/lib/companion-image-server': options.displayFailure ? { ...imageServer, createCompanionDisplayImage: async () => { throw new Error('private'); }, createCompanionDisplayWebp: async () => { throw new Error('private'); } } : imageServer, '@/lib/companion-authorization': auth, '@/lib/companion-reference-photo': photoHelper });
  const route = load('app/api/chat/route.ts', { '@/lib/explore-chat': { approvedChatLesson: options.approvedChatLesson ?? (async () => null) }, '@/lib/explore-approved-server': { exploreLanguage: () => 'en' }, '@/lib/companion-image-server': options.displayFailure ? { ...imageServer, createCompanionDisplayImage: async () => { throw new Error('private'); }, createCompanionDisplayWebp: async () => { throw new Error('private'); } } : imageServer, '@/lib/companion-reference-photo': photoHelper, openai: { default: OpenAI }, '@/lib/router': { needsWebSearch: () => false }, '@/lib/buildContext': context, '@/lib/supabase/server': {}, '@/lib/companion-authorization': auth, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin }, ...(options.settings ? { '@/lib/app-settings': appSettingsFake(options.settings) } : {}), ...(options.webSearch ? { '@/lib/router': { needsWebSearch: () => true } } : {}) }, { process: { env: {} } });
  function post({ profileId, message = 'Question', image } = {}) {
    const body = new FormData(); body.append('message', message);
    if (profileId !== undefined) body.append('profileId', profileId);
    if (image !== undefined) body.append('image', image);
    return route.POST(new Request('http://localhost/api/chat', { method: 'POST', body }));
  }
  return { auth, route, historicalRoute, post, events, modelInputs, selections, session };
}

test('verified identity controls resolution; anonymous supplied IDs never select a profile', async () => {
  const f = fixture();
  assert.equal((await f.auth.resolveCompanionAccess()).profile.id, 'profile-a');
  assert.equal((await f.auth.resolveCompanionAccess('profile-a')).ok, true);
  assert.equal((await f.auth.resolveCompanionAccess('profile-b')).ok, false);
  assert.equal((await f.auth.resolveCompanionAccess('')).ok, false);
  for (const user of [null, { id: 'unmapped', is_anonymous: true }, { id: 'caregiver' }]) assert.equal((await fixture({ user }).auth.resolveCompanionAccess('profile-a')).ok, false);
  const caregiver = fixture({ user: { id: 'caregiver', is_anonymous: false } });
  assert.equal((await caregiver.auth.resolveCompanionAccess()).ok, false);
  for (const id of ['profile-a','profile-b']) assert.equal((await caregiver.auth.resolveCompanionAccess(id)).mode, 'caregiver');
  assert.equal((await caregiver.auth.resolveCompanionAccess('foreign')).ok, false);
  assert.equal((await caregiver.auth.resolveCompanionAccess(null, 'pair-a')).ok, false);
});

test('a caregiver login on the pairing page gets an explanation instead of a PIN form that cannot work', async () => {
  const nodes = node => node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : [];
  const Pin = () => null;
  for (const [status, permanent, expected] of [[403, true, 'caregiver-signed-in'], [403, false, Pin], [401, true, Pin]]) {
    let asked = false;
    const page = load('app/companion/[pairingId]/page.tsx', { 'react/jsx-runtime': jsxRuntime, 'node:crypto': { createHash },
      '@/lib/companion-authorization': { resolveCompanionAccess: async () => ({ ok: false, status }) }, '@/app/assistant/assistant-client': { default: () => null },
      './pin-form': { default: Pin }, './caregiver-signed-in': { default: 'caregiver-signed-in' }, '../install-instructions': { default: 'install' },
      '@/lib/companion-session-kind': { hasPermanentSession: async () => { asked = true; return permanent; } } });
    const tree = nodes(await page.default({ params: Promise.resolve({ pairingId: 'pair-a' }) }));
    assert.ok(tree.some(n => n.type === expected), `status ${status}, permanent ${permanent}`);
    assert.equal(tree.some(n => n.type === (expected === Pin ? 'caregiver-signed-in' : Pin)), false);
    if (status === 401) assert.equal(asked, false, 'no session: no extra lookup');
  }
});

test('parent rendering requires the exact active pairing row and exposes no internal identity props', async () => {
  const f = fixture();
  assert.equal((await f.auth.resolveCompanionAccess(null, 'pair-b')).ok, false);
  const Chat = () => null, Pin = () => null;
  const page = load('app/companion/[pairingId]/page.tsx', { 'react/jsx-runtime': jsxRuntime, 'node:crypto': { createHash }, '@/lib/companion-authorization': f.auth, '@/app/assistant/assistant-client': { default: Chat }, './pin-form': { default: Pin }, './caregiver-signed-in': { default: 'caregiver-signed-in' }, '@/lib/companion-session-kind': { hasPermanentSession: async () => false } });
  const result = await page.default({ params: Promise.resolve({ pairingId: 'pair-a' }) });
  assert.equal(result.type, Chat);
  assert.deepEqual(Object.keys(result.props).sort(), ['exploreScope','learnerProgressId','mode','profileLanguage','profileName','publicSettings']);
  assert.deepEqual(Object.keys(result.props.publicSettings).sort(), ['features','maxMessageChars','notice','voiceEnabled'], 'parents never receive AI instructions or daily limits');
  assert.equal(result.props.mode, 'end-user');
  assert.match(result.props.learnerProgressId, /^[a-f0-9]{64}$/);
  assert.notEqual(result.props.learnerProgressId, 'profile-a');
  assert.notEqual((await page.default({ params: Promise.resolve({ pairingId: 'pair-b' }) })).type, Chat);
});

test('history is mapped-only, uncached and denies unsigned/unmapped/tampered requests', async () => {
  const f = fixture();
  const response = await f.route.GET(new Request('http://localhost/api/chat'));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { messages: [{ id: messageId, hasReferencePhoto: false, sender: 'user', text: 'A history' }], nextCursor: null });
  const tamper = await f.route.GET(new Request('http://localhost/api/chat?profileId=profile-b'));
  assert.equal(tamper.status, 403); assert.ok(!(await tamper.text()).includes('profile-b'));
  for (const user of [null, { id: 'unmapped', is_anonymous: true }]) assert.ok(!(await fixture({ user }).route.GET(new Request('http://localhost/api/chat'))).ok);
});

test('parent context and writes use only resolved profile; name capture cannot update profile', async () => {
  const f = fixture();
  const response = await f.post({ message: 'my name is New name' }); assert.equal(response.status, 200);
  assert.ok(f.modelInputs[0].instructions.includes('Only A context'));
  for (const value of ['A history','A memory','A condition','A address']) assert.ok(JSON.stringify(f.modelInputs[0]).includes(value));
  assert.ok(!JSON.stringify(f.modelInputs).includes('Only B context'));
  assert.ok(!f.events.some(e => e.action === 'update' || e.action === 'insert'));
  const rpc = f.events.find(e => e.action === 'rpc'); assert.equal(rpc.name, 'persist_companion_end_user_exchange');
  assert.equal(rpc.args.p_expected_profile_id, 'profile-a'); assert.equal(rpc.args.p_end_user_auth_id, 'anonymous-a');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('caregiver retains owned history, context, name capture and ordinary message inserts', async () => {
  const f = fixture({ user: { id: 'caregiver', is_anonymous: false } });
  assert.equal((await f.route.GET(new Request('http://localhost/api/chat?profileId=profile-a'))).status, 200);
  assert.equal((await f.post({ profileId: 'profile-a', message: 'my name is New name' })).status, 200);
  assert.ok(f.events.some(e => e.action === 'update' && e.value.name === 'New name'));
  const insert = f.events.find(e => e.action === 'insert'); assert.equal(insert.value.length, 2);assert.equal(insert.value[0].user_id, 'profile-a');
  assert.ok(!f.events.some(e => e.action === 'rpc'));
});

test('revoked final mapping or RPC failure returns generic failure with no privileged insert fallback', async () => {
  for (const options of [{ claimRevoked: true }, { rpcError: true }, { modelError: true }]) {
    const f = fixture(options); const response = await f.post(); assert.equal(response.status, 503);
    const body = await response.text(); for (const value of ['PRIVATE','profile-a','anonymous-a']) assert.ok(!body.includes(value));
    assert.ok(!f.events.some(e => e.action === 'insert'));
  }
  const f = fixture(); assert.equal((await f.post({ profileId: 'profile-b' })).status, 403); assert.equal(f.modelInputs.length, 0);
});

test('reference photos retain allowlist, profile path, MIME and one-image restrictions in both modes', async () => {
  for (const user of [{ id: 'anonymous-a', is_anonymous: true }, { id: 'caregiver', is_anonymous: false }]) {
    const f = fixture({ user, photos: true, photoCalls: [photoId,foreignPhotoId] });
    const response = await f.post(user.is_anonymous ? {} : { profileId: 'profile-a' }); assert.equal(response.status, 200);
    assert.equal(f.events.filter(e => e.action === 'download').length, 1);
    assert.equal((await response.json()).referencePhoto.name, 'A object');
  }
  for (const options of [{ photoCalls: [foreignPhotoId] }, { photoCalls: [photoId], photoPath: 'profile-b/photo.png' }, { photoCalls: [photoId], storageMime: 'text/plain' }]) {
    const f = fixture({ photos: true, ...options }); const response = await f.post(); assert.equal(response.status, 200); assert.ok(!(await response.json()).referencePhoto);
  }
});

test('attachments are bounded and MIME/signature validated before model or persistence', async () => {
  for (const image of [new File(['bad'], 'bad.png', { type: 'image/png' }), new File([png], 'bad.txt', { type: 'text/plain' }), new File([], 'empty.png', { type: 'image/png' }), new File([Buffer.alloc(2*1024*1024+1)], 'large.png', { type: 'image/png' }), 'malformed']) {
    const f = fixture(); assert.equal((await f.post({ image })).status, 400); assert.equal(f.modelInputs.length, 0); assert.ok(!f.events.some(e => e.action === 'rpc'));
  }
  const f = fixture(); assert.equal((await f.post({ message: '', image: new File([png], 'valid.png', { type: 'image/png' }) })).status, 200);
  assert.ok(f.modelInputs[0].input.at(-1).content.some(item => item.type === 'input_image'));
  const oversize = await f.route.POST(new Request('http://localhost/api/chat', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=test' }, body: 'x'.repeat(6*1024*1024+1) }));assert.equal(oversize.status,400);
});

test('dashboard and assistant explicitly exclude anonymous sessions without rendering caregiver UI', async () => {
  const redirect = path => { throw new Error('redirect:' + path); };
  const f = fixture();
  const dashboard = load('app/dashboard/page.tsx', { 'react/jsx-runtime': jsxRuntime, 'next/navigation': { redirect }, '@/lib/supabase/server': { createServerSupabaseClient: async () => f.session }, './dashboard-client': { default: () => null }, '@/lib/session-draft': { signInHref: next => `/login?next=${encodeURIComponent(next)}` } });
  await assert.rejects(dashboard.default({ searchParams: Promise.resolve({ library: "1" }) }), /redirect:\/login\?next=%2Fdashboard%3Flibrary%3D1/);
  const assistant = load('app/assistant/page.tsx', { 'react/jsx-runtime': jsxRuntime, 'next/navigation': { redirect }, '@/lib/companion-authorization': f.auth, './assistant-client': { default: () => null } });
  await assert.rejects(assistant.default({ searchParams: Promise.resolve({ profileId: 'profile-a' }) }), /redirect:\//);
});

test('mapping lost during generation rejects the final write and withholds the generated reply', async () => {
  const options = {};
  options.beforeReply = async () => { options.claimRevoked = true; };
  const f = fixture(options);
  const response = await f.post();
  assert.equal(f.modelInputs.length, 1);
  assert.ok(f.events.some(e => e.action === 'rpc'));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes('Safe reply'));
  assert.ok(!f.events.some(e => e.action === 'insert'));
});

test('shared UI omits parent profile selection and retains caregiver requests/navigation', async () => {
  for (const mode of ['end-user','caregiver']) {
    const calls = [], effects = [];
    let state = 0;
    const states = ['Question', [], false, false, null, '', null, false, null, mode === 'end-user' ? 'chat' : 'home']; // message … learnerView
    let draft = states[0];
    const react = { useState: initial => { const i = state++; return [i in states ? states[i] : initial, value => { if (i === 0) draft = typeof value === 'function' ? value(draft) : value; }]; }, useRef: initial => ({ current: initial }), useEffect: effect => effects.push(effect) };
    const client = load('app/assistant/assistant-client.tsx', { ...uiDeps, react, 'react/jsx-runtime': jsxRuntime, 'next/link': { default: 'a' }, './companion-logout': { default: 'logout-control' }, './voice-input': { default: 'voice-control' } }, {
      window: { addEventListener() {}, removeEventListener() {} }, AbortController,
      fetch: async (url, options) => { calls.push({ url, options }); return Response.json(options?.method === 'POST' ? { reply: 'Reply' } : { messages: [] }); },
    });
    const tree = client.default({ mode, profileName: 'Test', ...(mode === 'caregiver' ? { profileId: 'profile-a' } : {}) });
    function elements(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(elements)] : []; }
    const nodes = elements(tree);
    assert.equal(nodes.some(n => n.props?.href === '/dashboard'), mode === 'caregiver');
    // Parents: the companion shell holds the logout control; caregivers keep their own page frame.
    assert.equal(nodes.find(n => n.type === 'companion-shell')?.props.accountMenu.type, mode === 'end-user' ? 'logout-control' : undefined);
    assert.equal(nodes.some(n => n.props?.['data-parent-chat'] === 'true'), mode === 'end-user');
    assert.equal(nodes.some(n => n.type === 'main'), mode === 'caregiver');
    if (mode === 'caregiver') assert.equal(nodes.find(n => n.type === 'input' && n.props.type === 'text').props['aria-label'], 'Your message');
    else assert.equal(nodes.find(n => n.type === 'learner-chat').props.labels.question, 'Your question'); // the parent's chat is its own component
    const learnerChat = nodes.find(n => n.type === 'learner-chat');
    assert.equal(learnerChat?.props.voice?.type === 'voice-control', mode === 'end-user');
    assert.equal(nodes.some(n => n.type === 'companion-logo'), false);
    assert.ok(mode === 'end-user' ? Boolean(learnerChat) : nodes.some(n => n.props?.['data-conversation'] !== undefined));

    effects.forEach(effect => effect());
    const send = () => (mode === 'caregiver' ? nodes.find(n => n.type === 'button' && n.props.children === 'Send').props.onClick() : learnerChat.props.onSend());
    send(); send();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(calls.filter(c => c.options?.method === 'POST').length, 1);
    assert.equal(calls[0].url, mode === 'caregiver' ? '/api/chat?profileId=profile-a' : '/api/chat');
    const form = calls.find(c => c.options?.method === 'POST').options.body;
    assert.equal(form.get('profileId'), mode === 'caregiver' ? 'profile-a' : null);
    assert.equal(form.get('message'), 'Question');
    if (mode === 'end-user') { draft = 'Existing typed words'; learnerChat.props.voice.props.onTranscript('spoken words'); assert.equal(draft, 'Existing typed words spoken words'); assert.equal(calls.filter(c => c.options?.method === 'POST').length, 1); }
  }
});


test('selected saved photo is persisted only on assistant messages; live response hides its ID/path', async () => {
  for (const user of [{ id: 'anonymous-a', is_anonymous: true }, { id: 'caregiver', is_anonymous: false }]) {
    const f = fixture({ user, photos: true, photoCalls: [photoId] });
    const response = await f.post(user.is_anonymous ? {} : { profileId: 'profile-a' });
    const data = await response.json(); assert.deepEqual(Object.keys(data.referencePhoto).sort(), ['dataUrl','name']);
    if (user.is_anonymous) assert.equal(f.events.find(e => e.action === 'rpc').args.p_reference_photo_id, photoId);
    else {
      const pair = f.events.find(e => e.action === 'insert').value;
      assert.equal(pair[0].reference_photo_id, undefined); assert.equal(pair[1].reference_photo_id, photoId);
    }
  }
  const f = fixture(); await f.post(); assert.equal(f.events.find(e => e.action === 'rpc').args.p_reference_photo_id, null);
});

test('historical endpoint uses message association and current profile; IDs are never authority', async () => {
  for (const user of [{ id: 'anonymous-a', is_anonymous: true }, { id: 'caregiver', is_anonymous: false }]) {
    const f = fixture({ user, photos: true, historicalPhoto: true });
    const query = user.is_anonymous ? '' : '?profileId=profile-a';
    const get = id => f.historicalRoute.GET(new Request('http://localhost/api/chat/messages/'+id+'/reference-photo'+query), { params: Promise.resolve({ messageId: id }) });
    const response = await get(messageId);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
    const body = await response.json();assert.deepEqual(Object.keys(body.referencePhoto).sort(),['dataUrl','name']);
    assert.equal((await get(foreignMessageId)).status,404);
    assert.equal((await get('malformed')).status,404);
    const tamper = await f.historicalRoute.GET(new Request('http://localhost/api/chat/messages/'+messageId+'/reference-photo'+query+(query ? '&' : '?')+'photoId='+foreignPhotoId), { params: Promise.resolve({ messageId }) });
    assert.equal((await tamper.json()).referencePhoto.name, 'A object');
    const history = await f.route.GET(new Request('http://localhost/api/chat'+query));
    const data = await history.json();assert.equal(data.messages[0].hasReferencePhoto,true);assert.ok(!JSON.stringify(data).includes(photoId));assert.ok(!JSON.stringify(data).includes('storage_path'));
  }
  for (const options of [{ user: null }, { user: { id: 'unmapped', is_anonymous: true } }, { historicalPhoto: false }, { photoPath: 'profile-b/photo.png' }, { storageMime: 'text/plain' }, { photos: false }]) {
    const f = fixture({ photos: true, historicalPhoto: true, ...options });
    const response = await f.historicalRoute.GET(new Request('http://localhost/api/chat/messages/'+messageId+'/reference-photo'),{ params: Promise.resolve({ messageId }) });assert.equal(response.status,404);
    assert.equal(await response.text(),JSON.stringify({error:'Photo unavailable.'}));
  }
});

test('client restores historical photos through authenticated message endpoint and keeps text on failure', async () => {
  for (const mode of ['end-user','caregiver']) for (const available of [true,false]) {
    const calls=[],effects=[];let state=0;let messages=[];
    const states=['',[],false,true,null,''];
    const react={useState:()=>{const index=state++;return [states[index],value=>{if(index===1)messages=typeof value==='function'?value(messages):value;}];},useRef:initial=>({current:initial}),useEffect:effect=>effects.push(effect)};
    const client=load('app/assistant/assistant-client.tsx', { ...uiDeps,react,'react/jsx-runtime':jsxRuntime,'next/link':{default:'a'},'./companion-logout':{default:'logout-control'},'./voice-input':{default:'voice-control'}},{window:{addEventListener(){},removeEventListener(){}},AbortController,fetch:async(url)=>{
      calls.push(url);
      if(url.includes('/messages/'))return available?Response.json({referencePhoto:{dataUrl:'data:image/png;base64,test',name:'Fixture'}}):Response.json({error:'Photo unavailable.'},{status:404});
      return Response.json({messages:[{id:messageId,sender:'assistant',text:'Historical answer',hasReferencePhoto:true},{id:foreignMessageId,sender:'user',text:'Old question',hasReferencePhoto:false}]});
    }});
    client.default({mode,profileName:'Test',...(mode==='caregiver'?{profileId:'profile-a'}:{})});effects.forEach(effect=>effect());await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(messages[0].text,'Historical answer');assert.equal(Boolean(messages[0].referencePhoto),available);
    assert.equal(messages[1].text,'Old question');assert.equal(messages[1].referencePhoto,undefined);
    assert.equal(calls.filter(url=>url.includes('/messages/')).length,1);
    assert.equal(calls[1],'/api/chat/messages/'+messageId+'/reference-photo'+(mode==='caregiver'?'?profileId=profile-a':''));
  }
});

test('history positions once at newest, accommodates saved photos, and stops following after browsing', async () => {
  for (const empty of [false, true]) {
    const states = [], refs = [], dependencies = [], listeners = {}; let s = 0, r = 0, e = 0, pending = [], scrolls = 0;
    const viewport = { scrollHeight: 900, scrollTop: 0, setAttribute() {} };
    const react = {
      useState(initial) { const i = s++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef(initial) { const i = r++; return refs[i] ??= { current: initial }; },
      useEffect(fn, deps) { const i = e++; if (!dependencies[i] || deps.some((v, j) => v !== dependencies[i][j])) pending.push(fn); dependencies[i] = deps; },
    };
    const client = load('app/assistant/assistant-client.tsx', { ...uiDeps, react, 'react/jsx-runtime': jsxRuntime, 'next/link': { default: 'a' }, './companion-logout': { default: 'logout-control' }, './voice-input': { default: 'voice-control' } }, {
      AbortController, window: { addEventListener: (name, fn) => { listeners[name] = fn; }, removeEventListener() {} },
      fetch: async url => Response.json(url.includes('/messages/') ? { referencePhoto: { dataUrl: 'data:image/png;base64,test', name: 'Saved' } } : { messages: empty ? [] : [{ id: messageId, sender: 'assistant', text: 'Latest', hasReferencePhoto: true }] }),
    });
    const render = () => {
      s = r = e = 0; pending = [];
      const tree = client.default({ mode: 'end-user', profileName: 'Test' });
      function elements(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(elements)] : []; }
      const nodes = elements(tree); const chat = nodes.find(n => n.type === 'learner-chat'); if (chat) chat.props.rootRef.current = { ownerDocument: { scrollingElement: viewport } }; // the page scrolls the parent's chat
      pending.forEach(fn => fn()); return nodes;
    };
    render(); await new Promise(resolve => setTimeout(resolve, 0));
    const home = render(); home.find(node => node.type === 'companion-shell').props.onSelect('chat');
    const nodes = render(); assert.equal(viewport.scrollTop, 900); assert.equal(scrolls, 0);
    assert.equal(nodes.find(n => n.type === 'companion-shell').props.back, undefined); // Ask opened from the nav: no back (the nav is there); from a lesson or game it has one (learner-experience tests)
    if (!empty) {
      // After the first positioning the client never drags the reader back down (the chat layout owns following new messages).
      viewport.scrollTop = 20;
      states[1] = [...states[1], { sender: 'assistant', text: 'New reply' }]; render(); assert.equal(viewport.scrollTop, 20);
    } else {
      states[1] = [{ sender: 'assistant', text: 'First reply' }]; render(); assert.equal(scrolls, 0);
    }
  }
});

test('large private originals stay intact for vision while live/history display payloads are bounded', async () => {
  const pixels = Buffer.alloc(1200 * 1200 * 3);
  let seed = 7; for (let i = 0; i < pixels.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; pixels[i] = seed >>> 24; }
  const original = await sharp(pixels, { raw: { width: 1200, height: 1200, channels: 3 } }).png().toBuffer();
  assert.ok(original.length > 2 * 1024 * 1024 && original.length <= 5 * 1024 * 1024);
  for (const user of [{ id: 'anonymous-a', is_anonymous: true }, { id: 'caregiver', is_anonymous: false }]) {
    const f = fixture({ user, photos: true, historicalPhoto: true, photoCalls: [photoId], storageBytes: original });
    const live = await f.post(user.is_anonymous ? {} : { profileId: 'profile-a' });
    assert.equal(live.status, 200); const text = await live.text(); assert.ok(Buffer.byteLength(text) < 4_000_000);
    assert.ok(JSON.stringify(f.modelInputs).includes(original.toString('base64')));
    const payload = JSON.parse(text); assert.ok(Buffer.from(payload.referencePhoto.dataUrl.split(',')[1], 'base64').length <= 2 * 1024 * 1024);
    const historical = await f.historicalRoute.GET(new Request('http://localhost/api/chat/messages/'+messageId+'/reference-photo'+(user.is_anonymous ? '' : '?profileId=profile-a')), { params: Promise.resolve({ messageId }) });
    assert.equal(historical.status, 200); assert.ok(Buffer.byteLength(await historical.text()) < 4_000_000);
  }
});

test('display conversion failure preserves text, association and one atomic exchange without a retry error', async () => {
  const f = fixture({ photos: true, historicalPhoto: true, photoCalls: [photoId], displayFailure: true });
  const response = await f.post(); assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: 'Safe reply' });
  const writes = f.events.filter(e => e.action === 'rpc'); assert.equal(writes.length, 1); assert.equal(writes[0].args.p_reference_photo_id, photoId);
  assert.equal(writes[0].args.p_assistant_message, 'Safe reply');
  const historical = await f.historicalRoute.GET(new Request('http://localhost/api/chat/messages/'+messageId+'/reference-photo'), { params: Promise.resolve({ messageId }) });
  assert.equal(historical.status, 404); assert.equal(await historical.text(), JSON.stringify({ error: 'Photo unavailable.' }));
});

test('large legacy history and model output stay within full JSON response budgets', async () => {
  const f = fixture({ historyText: '"'.repeat(3_000_000), reply: '\\'.repeat(3_000_000) });
  const history = await f.route.GET(new Request('http://localhost/api/chat'));
  assert.equal(history.status, 200); assert.ok(Buffer.byteLength(await history.text()) < 4_000_000);
  const post = await f.post(); assert.equal(post.status, 200); const payload = await post.text(); assert.ok(Buffer.byteLength(payload) < 4_000_000);
  assert.equal(JSON.parse(payload).reply, f.events.find(e => e.action === 'rpc').args.p_assistant_message);
  const rejected = fixture(); assert.equal((await rejected.post({ message: 'x'.repeat(100_001) })).status, 400); assert.equal(rejected.modelInputs.length, 0);
});

test('oversized streaming multipart is cancelled before model/persistence; transport boundary stays at 2 MiB', async () => {
  const f = fixture(); let cancelled = false;
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(4_000_001)); }, cancel() { cancelled = true; } });
  const response = await f.route.POST(new Request('http://localhost/api/chat', { method: 'POST', body: stream, duplex: 'half', headers: { 'content-type': 'multipart/form-data; boundary=test' } }));
  assert.equal(response.status, 400); assert.equal(cancelled, true); assert.equal(f.modelInputs.length, 0);
  const exact = Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024 - png.length)]);
  assert.equal((await fixture().post({ image: new File([exact], 'boundary.png', { type: 'image/png' }) })).status, 200);
  assert.equal((await fixture().post({ image: new File([exact, new Uint8Array(1)], 'over.png', { type: 'image/png' }) })).status, 400);
});

 test('unapproved caregiver and approval failure cannot generate chat while anonymous access skips approval', async () => {
   for (const options of [{ approved: false }, { approvalError: { message: 'private' } }]) {
     const f = fixture({ ...options, user: { id: 'caregiver', is_anonymous: false } });
     assert.equal((await f.auth.resolveCompanionAccess('profile-a')).status, 403);
     assert.equal(f.modelInputs.length, 0);
   }
   const f = fixture({ approved: false, approvalError: { message: 'private' } });
   assert.equal((await f.auth.resolveCompanionAccess()).ok, true);
 });

 test('daily quota is admitted before AI; limits and database failures fail closed', async () => {
   for (const options of [{ dailyLimit: true }, { admissionError: true }, { admissionData: 'invalid' }]) {
     const f = fixture(options);
     const result = await f.post();
     assert.equal(result.status, options.dailyLimit ? 429 : 503);
     if (options.dailyLimit) assert.equal((await result.json()).code, 'daily_ai_limit');
     assert.equal(f.modelInputs.length, 0);
     assert.ok(!f.events.some(e => e.action === 'rpc' || e.action === 'insert'));
   }
   const f = fixture({ photos: true, photoCalls: [photoId] });
   assert.equal((await f.post()).status, 200);
   assert.equal(f.events.filter(e => e.action === 'admission').length, 1);
   assert.ok(f.modelInputs.every(input => input.max_output_tokens === 800));
 });

test('chat supplies a fresh profile-scoped clock on successive submissions', async () => {
  const f = fixture({ timezone: 'Europe/Berlin' });
  assert.equal((await f.post()).status, 200);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal((await f.post()).status, 200);
  const times = f.modelInputs.map(input => input.instructions.match(/UTC timestamp: ([^\n]+)/)[1]);
  assert.notEqual(times[0], times[1]);
  assert.ok(f.modelInputs.every(input => input.instructions.includes('Parent timezone: Europe/Berlin')));
});

test('parent earlier-page action prepends once and preserves scroll before paint', async () => {
  const states=[],refs=[],deps=[];let s=0,r=0,e=0,pending=[];
  const calls=[], viewport={scrollHeight:400,scrollTop:0,setAttribute(){}};
  const react={useState(initial){const i=s++;if(!(i in states))states[i]=initial;return [states[i],value=>states[i]=typeof value==='function'?value(states[i]):value];},useRef(initial){const i=r++;return refs[i]??={current:initial};},useEffect(fn,values){const i=e++;if(!deps[i]||values.some((v,j)=>v!==deps[i][j]))pending.push(fn);deps[i]=values;}};
  react.useLayoutEffect=react.useEffect;
  const client=load('app/assistant/assistant-client.tsx', { ...uiDeps,react,'react/jsx-runtime':jsxRuntime,'next/link':{default:'a'},'./companion-logout':{default:'logout'},'./voice-input':{default:'voice'}},{AbortController,window:{addEventListener(){},removeEventListener(){}},fetch:async url=>{calls.push(url);return Response.json(url.includes('before=')?{messages:[{id:'older',sender:'user',text:'Older'}],nextCursor:null}:{messages:[{id:messageId,sender:'assistant',text:'Latest'}],nextCursor:messageId});}});
  function nodes(node){return node&&typeof node==='object'?[node,...[node.props?.children].flat(Infinity).flatMap(nodes)]:[];}
  function render(){s=r=e=0;pending=[];const tree=nodes(client.default({mode:'end-user',profileName:'Fixture'}));const chat=tree.find(n=>n.type==='learner-chat');if(chat)chat.props.rootRef.current={ownerDocument:{scrollingElement:viewport}};pending.forEach(fn=>fn());return tree;}
  let tree=render();assert.equal(tree.find(n=>n.type==='companion-shell').props.current,'home');
  await new Promise(resolve=>setTimeout(resolve,0));tree=render();tree.find(node => node.type === 'companion-shell').props.onSelect('chat');tree=render();assert.equal(viewport.scrollTop,400);
  viewport.scrollTop=30;
  const chat=tree.find(n=>n.type==='learner-chat');chat.props.onLoadEarlier();chat.props.onLoadEarlier();
  await new Promise(resolve=>setTimeout(resolve,0));viewport.scrollHeight=650;render();
  assert.equal(viewport.scrollTop,280);assert.equal(calls.filter(url=>url.includes('before=')).length,1);
  assert.equal(states[1][0].id,'older');assert.equal(states[1][1].id,messageId);
});

// The "scroll to latest" button, geometry observers and keyboard handling of the parent chat now belong to the Astryx
// ChatLayout (docs/Companion_Layout.md, L3). They were checked in a real browser: the button appears when scrolled up and
// returns to the newest message, and a simulated 300px keyboard keeps Send above it. The client keeps none of that code:
test('the client keeps no latest-button or geometry-observer code for the parent chat', () => {
  const ui = fs.readFileSync('app/assistant/assistant-client.tsx', 'utf8');
  assert.ok(!/data-latest-control|latestButton|ResizeObserver/.test(ui));
});

function optimisticFixture(fetchImpl, prepare = async value => value, runtime = {}) {
  const states = ['Hello', [], false, false, null, '', null, false, null, 'chat'], refs = []; let stateIndex = 0, refIndex = 0; // message … learnerView ('chat')
  const react = { useState: initial => { const i = stateIndex++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; }, useRef: initial => { const i = refIndex++; return refs[i] ??= { current: initial }; }, useEffect() {}, useLayoutEffect() {} };
  const component = load('app/assistant/assistant-client.tsx', { ...uiDeps, react, 'react/jsx-runtime': jsxRuntime, 'next/link': { default: 'a' }, './companion-logout': { default: 'logout' }, './voice-input': { default: 'voice' }, '@/lib/companion-image-client': { prepareCompanionChatImage: prepare } }, { AbortController, fetch: fetchImpl, ...runtime });
  function nodes(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : []; }
  const render = () => { stateIndex = refIndex = 0; return nodes(component.default({ mode: 'end-user', profileName: 'Test' })); };
  const chat = () => render().find(n => n.type === 'learner-chat');
  // The visible buttons live in LearnerChat (tests/learner-chat.test.mjs); the client hands it one action per button.
  const button = label => {
    const c = chat(), pending = c.props.pendingSend, needsAction = pending && pending.status !== 'sending';
    if (label === 'Send') return { props: { onClick: c.props.onSend } };
    if (label === 'Retry message') return needsAction && pending.status === 'retry' ? { props: { onClick: c.props.onRetryOrCheck } } : undefined;
    if (label === 'Check conversation') return needsAction && pending.status !== 'retry' ? { props: { onClick: c.props.onRetryOrCheck } } : undefined;
    if (label === 'Keep text in input') return needsAction && ['checked', 'retry'].includes(pending.status) ? { props: { onClick: c.props.onKeepText } } : undefined;
    return undefined;
  };
  return { states, render, chat, button };
}

test('parent message appears before response, clears draft, blocks double submissions and adds only one reply', async () => {
 let resolve, posts = 0;
 const waiting = new Promise(done => { resolve = done; });
 const f = optimisticFixture(async () => { posts++; return waiting; });
 f.button('Send').props.onClick(); f.button('Send').props.onClick();
 assert.equal(f.states[0], ''); assert.equal(f.states[1].length, 1); assert.equal(f.states[1][0].text, 'Hello');
 assert.ok(f.chat().props.isLoading && f.chat().props.pendingSend.status === 'sending'); // LearnerChat shows "Care Companion is replying…"
 await new Promise(done => setTimeout(done, 0)); assert.equal(posts, 1);
 resolve(Response.json({ reply: 'Reply' })); await new Promise(done => setTimeout(done, 0));
 assert.deepEqual(Array.from(f.states[1], m => m.sender), ['user', 'assistant']);
});

test('uncertain result checks authoritative IDs without another POST and preserves text as an unconfirmed draft', async () => {
 let posts = 0, gets = 0;
 const f = optimisticFixture(async (_url, options) => {
  if (options?.method === 'POST') { posts++; throw new Error('Network lost after possible persistence'); }
  gets++; return Response.json({ messages: [{ id: 'saved-user', sender: 'user', text: 'Hello' }, { id: 'saved-reply', sender: 'assistant', text: 'Reply' }] });
 });
 f.button('Send').props.onClick(); await new Promise(done => setTimeout(done, 0));
 assert.equal(f.states[1].length, 1); assert.ok(f.button('Check conversation'));
 await f.button('Check conversation').props.onClick(); await new Promise(done => setTimeout(done, 0));
 assert.equal(posts, 1); assert.equal(gets, 1); assert.equal(f.states[1].length, 2);
 assert.equal(f.states[1].filter(m => m.text === 'Hello').length, 1);
 assert.equal(f.chat().props.pendingSend.status, 'checked'); // LearnerChat shows "Your saved draft (delivery not confirmed):"
 f.button('Keep text in input').props.onClick(); assert.equal(f.states[0], 'Hello'); assert.equal(posts, 1);
});

test('preparation failure retries the same optimistic row without submitting the failed preparation', async () => {
 let attempts = 0, posts = 0;
 const f = optimisticFixture(async () => { posts++; return Response.json({ reply: 'Reply' }); }, async image => { if (++attempts === 1) throw new Error('Conversion failed'); return image; });
 f.states[4] = new File(['image'], 'test.png', { type: 'image/png' });
 f.button('Send').props.onClick(); await new Promise(done => setTimeout(done, 0));
 assert.equal(posts, 0); assert.equal(f.states[1].length, 1);
 f.button('Retry message').props.onClick(); await new Promise(done => setTimeout(done, 0));
 assert.equal(posts, 1); assert.equal(f.states[1].length, 2);
});

test('request timeout is uncertain and a failed history check keeps the original text without resending', async () => {
 let timeout, posts = 0;
 const f = optimisticFixture(async (_url, options) => {
  if (options.method === 'POST') { posts++; return new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('Timeout')))); }
  return Response.json({ error: 'Unavailable' }, { status: 503 });
 }, undefined, { setTimeout: callback => { timeout = callback; return 1; }, clearTimeout() {} });
 f.button('Send').props.onClick(); await new Promise(done => setTimeout(done, 0));
 timeout(); await new Promise(done => setTimeout(done, 0));
 assert.equal(posts, 1); assert.equal(f.states[1][0].text, 'Hello');
 f.button('Check conversation').props.onClick(); await new Promise(done => setTimeout(done, 0));
 assert.equal(posts, 1); assert.equal(f.states[1][0].text, 'Hello');
 assert.match(f.states[5], /message is still here/);
 assert.equal(f.button('Retry message'), undefined);
});


test('card extraction, deterministic selection and preferred language reach every model round', async () => {
  const f = fixture({ language: 'Burmese', historyText: 'Explain Spades 7', photos: true, photoCalls: [photoId] });
  assert.equal((await f.post({ message: 'What does that mean?' })).status, 200);
  assert.equal(f.modelInputs.length, 2);
  for (const request of f.modelInputs) {
    assert.equal(request.model, 'gpt-4.1');
    assert.ok(request.instructions.includes('Language: Burmese'));
    assert.ok(request.instructions.includes('"card_ids":["spades-7"]'));
    assert.ok(request.instructions.includes('"source":"conversation_history"'));
    assert.ok(request.instructions.includes('The blue dot shows approximately'));
    assert.ok(request.instructions.includes('"id":"diamonds-k"'));
    assert.ok(request.instructions.includes('visually_verified'));
    assert.ok(!request.instructions.includes('B history'));
  }
  const save = f.events.find(event => event.action === 'rpc');
  assert.equal(save.args.p_user_message, 'What does that mean?');
});

test('current card overrides scoped history, and invalid references do not reuse it', async () => {
  for (const [message, expected] of [['Explain ♥3', '"card_ids":["hearts-3"]'], ['Explain Spades 70', '"card_ids":[]']]) {
    const f = fixture({ historyText: 'Explain Spades 7' });
    assert.equal((await f.post({ message })).status, 200);
    assert.ok(f.modelInputs[0].instructions.includes(expected));
    assert.ok(f.modelInputs[0].instructions.includes('"source":"current_message"'));
  }
});


test('chat returns card previews for both modes and restores them from profile-scoped history', async () => {
  for (const user of [undefined, { id: 'caregiver', is_anonymous: false }]) {
    const f = fixture({ user });
    const response = await f.post({ message: 'Show Clubs 10', ...(user ? { profileId: 'profile-a' } : {}) });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.cardPreviews[0].id, 'clubs-10');
    assert.match(body.cardPreviews[0].url, /^\/learning-cards\/[a-f0-9]{12}\/clubs-10\.webp$/);
    assert.ok(f.modelInputs[0].instructions.includes('CARD PREVIEWS ATTACHED BY THE APP:\n[{"id":"clubs-10"'));
    assert.ok(!body.referencePhoto);
  }
  const f = fixture({ historyRows: [
    { id: messageId, user_id: 'profile-a', role: 'assistant', content: 'Here is the card', reference_photo_id: null },
    { id: 'user-message', user_id: 'profile-a', role: 'user', content: 'Show Clubs 10' },
    { id: foreignMessageId, user_id: 'profile-b', role: 'user', content: 'Hearts 7' },
  ] });
  const history = await (await f.route.GET(new Request('http://localhost/api/chat'))).json();
  assert.equal(history.messages[1].cardPreviews[0].id, 'clubs-10');
  assert.ok(!JSON.stringify(history).includes('hearts-7'));
});

test('live card preview survives the existing end-user message delivery flow', async () => {
  const card = imageDeps['@/lib/learning-cards'].getLearningCardPreviews('Clubs 10', [])[0];
  const f = optimisticFixture(async () => Response.json({ reply: 'Hotspot explanation', cardPreviews: [card] }));
  f.button('Send').props.onClick();
  await new Promise(done => setTimeout(done, 0));
  assert.equal(f.states[1].at(-1).cardPreviews[0].id, 'clubs-10');
  assert.equal(f.chat().props.messages.at(-1).cardPreviews[0].id, 'clubs-10'); // LearnerChat renders it (tests/learner-chat.test.mjs)
});


test('household free-text notes and legacy credentials never enter automatic AI context or message persistence', async () => {
  const secret = 'SYNTHETIC_HOUSEHOLD_SECRET_87';
  const f = fixture({ household: { home_notes: secret, electricity_notes: secret, gas_notes: secret, water_notes: secret, notes: secret, wifi_password: secret } });
  assert.equal((await f.post({ message: 'Explain Clubs 10' })).status, 200);
  assert.ok(!JSON.stringify(f.modelInputs).includes(secret));
  assert.ok(!JSON.stringify(f.events.filter(event => event.action === 'rpc')).includes(secret));
  const projection = f.selections.find(item => item.table === 'home_services').columns;
  for (const field of ['home_notes', 'electricity_notes', 'gas_notes', 'water_notes', 'notes', 'wifi_password']) assert.ok(!projection.split(', ').includes(field));
});

test('chat POST rejects cross-origin requests before reading the form, authorizing or calling the model', async () => {
  const f = fixture();
  const body = new FormData(); body.append('message', 'Question');
  const response = await f.route.POST(new Request('http://localhost/api/chat', { method: 'POST', headers: { origin: 'https://attacker.example' }, body }));
  assert.equal(response.status, 403);
  assert.equal(f.modelInputs.length, 0);
  assert.ok(!f.events.some(e => e.action === 'rpc'));
});

test('chat accepts messages up to 4,000 characters and rejects longer ones before any model call', async () => {
  assert.equal((await fixture().post({ message: 'x'.repeat(4_000) })).status, 200);
  const rejected = fixture();
  assert.equal((await rejected.post({ message: 'x'.repeat(4_001) })).status, 400);
  assert.equal(rejected.modelInputs.length, 0);
});

test('chat never stores conversations at OpenAI and replays tool rounds locally without previous_response_id', async () => {
  const f = fixture({ photos: true, photoCalls: [photoId] });
  assert.equal((await f.post()).status, 200);
  assert.equal(f.modelInputs.length, 2);
  for (const input of f.modelInputs) {
    assert.equal(input.store, false);
    assert.equal('previous_response_id' in input, false);
  }
  const replay = f.modelInputs[1].input;
  const callIndex = replay.findIndex(item => item.type === 'function_call');
  assert.ok(callIndex > 0, 'second round resends the conversation plus the function call');
  assert.equal(replay[callIndex].call_id, 'call');
  assert.equal(replay[callIndex].name, 'get_reference_photo_image');
  assert.equal('id' in replay[callIndex], false, 'server item IDs are not replayed');
  assert.equal(replay[callIndex + 1].type, 'function_call_output');
  assert.equal(replay[callIndex + 1].call_id, 'call');
});

test('chat uses the administrator model, reply length and message cap, and web search only when switched on', async () => {
  const tuned = fixture({ settings: { ai: { chat: { model: 'gpt-4.1-mini', maxOutputTokens: 400, timeoutSeconds: 60 } }, limits: { maxMessageChars: 600 } } });
  assert.equal((await tuned.post({ message: 'x'.repeat(600) })).status, 200);
  assert.equal(tuned.modelInputs[0].model, 'gpt-4.1-mini');
  assert.equal(tuned.modelInputs[0].max_output_tokens, 400);
  assert.equal((await tuned.post({ message: 'x'.repeat(601) })).status, 400);
  const searching = fixture({ webSearch: true });
  await searching.post();
  assert.ok((searching.modelInputs[0].tools ?? []).some(tool => tool.type === 'web_search_preview'));
  const noSearch = fixture({ webSearch: true, settings: { features: { webSearch: false } } });
  await noSearch.post();
  assert.ok(!(noSearch.modelInputs[0].tools ?? []).some(tool => tool.type === 'web_search_preview'));
});

test('chat sends the administrator persona and extra guidance, always followed by the locked rules', async () => {
  const f = fixture({ settings: { instructions: { persona: 'You are Test Persona. Speak like a friendly librarian.', extraGuidance: 'Mention the library card game when relevant.' } } });
  assert.equal((await f.post()).status, 200);
  const sent = f.modelInputs[0].instructions;
  const persona = sent.indexOf('You are Test Persona.'), extra = sent.indexOf('Mention the library card game'), locked = sent.indexOf('NON-NEGOTIABLE RULES');
  assert.ok(persona >= 0 && extra > persona && locked > extra, 'persona, then guidance, then locked rules');
  assert.ok(sent.slice(locked).includes('Never diagnose.'));
  assert.ok(!sent.includes('You are Care Companion.'), 'default persona replaced');
});

test('chat tells the Companion about "Ask my caregiver" only while that feature is switched on', async () => {
  const on = fixture({ settings: { features: { caregiverHelp: true } } });
  await on.post({ message: 'Please tell my daughter I need help' });
  assert.ok(on.modelInputs[0].instructions.includes('CAREGIVER MESSAGES'));
  assert.ok(on.modelInputs[0].instructions.includes('Messages from my caregiver'));
  const off = fixture({ settings: { features: { caregiverHelp: false } } });
  await off.post();
  assert.ok(!off.modelInputs[0].instructions.includes('CAREGIVER MESSAGES'));
});

test('knowledge switches keep switched-off caregiver data and photo tools out of the model input', async () => {
  const all = fixture({ photos: true });
  await all.post();
  assert.ok(all.modelInputs[0].instructions.includes('MEDICAL INFORMATION'));
  const limited = fixture({ photos: true, settings: { behavior: { chat: { knowledge: { health: false, contacts: false, home: false, memories: false, referencePhotos: false } } } } });
  await limited.post();
  const sent = limited.modelInputs[0];
  for (const hidden of ['MEDICAL INFORMATION', 'EMERGENCY CONTACTS', 'INTERNET / WI-FI', 'MEMORIES AND PERSONAL CONTEXT']) assert.ok(!sent.instructions.includes(hidden), hidden);
  assert.ok(!(sent.tools ?? []).some(tool => tool.name === 'get_reference_photo_image'), 'no photo tool');
  assert.ok(sent.instructions.includes('COMPANION PROFILE'));
});

test('learner course requests use the authorized selector while ordinary chat retains informational replies', async () => {
  const requests = [];
  const f = fixture({
    approvedChatLesson: async (message, language, supabase, enabled) => {
      requests.push({ message, language, enabled, hasPrivilegedClient: typeof supabase.rpc === 'function' });
      return message.startsWith('Find a lesson') ? 'You can find the approved lesson in Explore.' : null;
    },
  });
  const request = 'Find a lesson on text translation';
  const selected = await f.post({ message: request });
  assert.deepEqual(await selected.json(), { reply: 'You can find the approved lesson in Explore.' });
  assert.deepEqual(requests[0], { message: request, language: 'en', enabled: true, hasPrivilegedClient: true });
  assert.equal(f.modelInputs.length, 0);
  const general = await f.post({ message: 'What is text translation?' });
  assert.equal((await general.json()).reply, 'Safe reply');
  assert.match(f.modelInputs[0].instructions, /Answer general informational questions in chat/);
  assert.match(f.modelInputs[0].instructions, /Never create, simulate, name, link to, or claim availability/);
});
