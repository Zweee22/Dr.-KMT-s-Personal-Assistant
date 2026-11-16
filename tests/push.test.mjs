import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import crypto from 'node:crypto';
import { appSettingsFake } from './helpers/app-settings-fake.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw new Error(`unmocked import ${name} in ${file}`); return deps[name]; }, Response, Request, URL, Buffer, JSON, Number, Object, Array, Promise, ...extra });
  return exports;
}
const clone = value => JSON.parse(JSON.stringify(value));

// A real matching VAPID key pair.
const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const VAPID = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: ecdh.getPublicKey().toString('base64url'), VAPID_PRIVATE_KEY: ecdh.getPrivateKey().toString('base64url'), VAPID_SUBJECT: 'mailto:team@example.invalid' };
const client = crypto.createECDH('prime256v1'); client.generateKeys();
const KEYS = { p256dh: client.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') };
const sub = (endpoint) => ({ endpoint, keys: KEYS });

function pushLib(sendNotification = async () => ({}), extra = {}) {
  const sent = [];
  const lib = load('lib/push.ts', { 'server-only': {}, 'node:crypto': crypto, 'web-push': { default: { sendNotification: async (subscription, payload, options) => { sent.push({ subscription, payload, options }); return sendNotification(subscription); } } } }, extra);
  return { lib, sent };
}

test('VAPID configuration must be a matching key pair with a mailto contact', () => {
  const { lib } = pushLib();
  assert.ok(lib.pushConfig(VAPID));
  const other = crypto.createECDH('prime256v1'); other.generateKeys();
  assert.equal(lib.pushConfig({ ...VAPID, VAPID_PRIVATE_KEY: other.getPrivateKey().toString('base64url') }), null, 'mismatched pair');
  assert.equal(lib.pushConfig({ ...VAPID, VAPID_SUBJECT: 'team@example.invalid' }), null, 'bare email is invalid');
  assert.equal(lib.pushConfig({ ...VAPID, NEXT_PUBLIC_VAPID_PUBLIC_KEY: undefined }), null);
});

test('only well-formed subscriptions from known push services are accepted', () => {
  const { lib } = pushLib();
  for (const endpoint of ['https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://db5p.notify.windows.com/w/?token=abc']) {
    assert.ok(lib.validateSubscription(sub(endpoint)), endpoint);
  }
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.example/push', 'https://fcm.googleapis.com.evil.example/x', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x']) {
    assert.equal(lib.validateSubscription(sub(endpoint)), null, endpoint);
  }
  assert.equal(lib.validateSubscription({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'short', auth: KEYS.auth } }), null);
  assert.equal(lib.validateSubscription(null), null);
});

test('push payloads carry only the type and language; 404/410 mark endpoints gone, other errors failed', async () => {
  let call = 0;
  const { lib, sent } = pushLib(async () => { call += 1; if (call === 2) throw Object.assign(new Error('x'), { statusCode: 410 }); if (call === 3) throw Object.assign(new Error('x'), { statusCode: 500 }); });
  const config = lib.pushConfig(VAPID);
  const targets = ['a', 'b', 'c'].map(id => ({ endpoint: `https://fcm.googleapis.com/${id}`, ...KEYS }));
  const results = await lib.sendPush(targets, 'help-reply', config, 'my');
  assert.deepEqual(clone(results.map(r => r.outcome)), ['ok', 'gone', 'failed']);
  assert.deepEqual(JSON.parse(sent[0].payload), { type: 'help-reply', lang: 'my' });
  assert.equal(sent[0].options.vapidDetails.subject, 'mailto:team@example.invalid');
});

function notifier({ push = true, help = true, targets = [{ endpoint: 'https://fcm.googleapis.com/a', ...KEYS }], language = 'Burmese', outcomes = ['ok'] } = {}) {
  const rpcs = [], sends = [];
  const db = {
    rpc: async (name, args) => { rpcs.push([name, args]); return name === 'push_targets' ? { data: targets, error: null } : { data: null, error: null }; },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { language }, error: null }) }) }) }),
  };
  const lib = load('lib/help-notify.ts', {
    'server-only': {}, 'next/server': { after: fn => fn() },
    './app-settings': appSettingsFake({ features: { pushNotifications: push, caregiverHelp: help } }),
    './push': { pushConfig: () => ({ publicKey: 'p', privateKey: 'k', subject: 'mailto:a@b.c' }), sendPush: async (t, kind, config, lang) => { sends.push({ kind, lang, count: t.length }); return t.map((target, i) => ({ endpoint: target.endpoint, outcome: outcomes[i] ?? 'ok' })); } },
    './supabase/admin': { createPrivilegedSupabaseClient: () => db },
  }, { console: { warn() {} } });
  return { lib, rpcs, sends };
}

test('parent messages notify the caregiver; caregiver replies notify the parent in their language', async () => {
  const toCaregiver = notifier();
  assert.equal(await toCaregiver.lib.deliverHelpPush({ profileId: 'p-a', from: 'parent' }), 1);
  assert.deepEqual(clone(toCaregiver.rpcs[0]), ['push_targets', { p_profile_id: 'p-a', p_role: 'caregiver' }]);
  assert.deepEqual(clone(toCaregiver.sends[0]), { kind: 'help-request', lang: 'en', count: 1 });
  const toParent = notifier({ outcomes: ['gone'] });
  await toParent.lib.deliverHelpPush({ profileId: 'p-a', from: 'caregiver' });
  assert.deepEqual(clone(toParent.rpcs[0]), ['push_targets', { p_profile_id: 'p-a', p_role: 'parent' }]);
  assert.deepEqual(clone(toParent.sends[0]), { kind: 'help-reply', lang: 'my', count: 1 });
  assert.deepEqual(clone(toParent.rpcs.at(-1)), ['record_push_result', { p_endpoint: 'https://fcm.googleapis.com/a', p_outcome: 'gone' }], 'dead endpoint reported for removal');
});

test('no push work at all when push is switched off or nobody has subscribed', async () => {
  const off = notifier({ push: false });
  assert.equal(await off.lib.deliverHelpPush({ profileId: 'p-a', from: 'parent' }), 0);
  assert.equal(off.rpcs.length, 0);
  const nobody = notifier({ targets: [] });
  assert.equal(await nobody.lib.deliverHelpPush({ profileId: 'p-a', from: 'parent' }), 0);
  assert.equal(nobody.sends.length, 0);
});

function subscriptionRoute({ push = true, origin = true, user = { id: 'carer', is_anonymous: false }, approved = true, parentAccess = { ok: true, mode: 'end-user', profile: { id: 'p-a' }, user: { id: 'parent' } } } = {}) {
  const rpcs = [];
  const route = load('app/api/push/subscription/route.ts', {
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/companion-authorization': { resolveCompanionAccess: async () => parentAccess },
    '@/lib/caregiver-approval': { isApprovedCaregiver: async () => approved },
    '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error: null }) } }) },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name, args) => { rpcs.push([name, args]); return { data: 'id', error: null }; } }) },
    '@/lib/app-settings': appSettingsFake({ features: { pushNotifications: push, caregiverHelp: true } }),
    '@/lib/push': pushLib(undefined, { process: { env: VAPID } }).lib,
    '@/lib/help-access': { helpJson: (body, status = 200) => Response.json(body, { status }) },
    '@/lib/help-threads': { readJsonBody: async request => request.json().catch(() => undefined) },
  }, { process: { env: VAPID } });
  const post = body => route.POST(new Request('http://localhost/api/push/subscription', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { route, post, rpcs };
}

test('the subscription API exposes only the public key and stores subscriptions for the verified person', async () => {
  const offGet = await (await subscriptionRoute({ push: false }).route.GET()).json();
  assert.deepEqual(clone(offGet), { enabled: false });
  const onGet = await (await subscriptionRoute().route.GET()).json();
  assert.equal(onGet.publicKey, VAPID.NEXT_PUBLIC_VAPID_PUBLIC_KEY); assert.ok(!JSON.stringify(onGet).includes(VAPID.VAPID_PRIVATE_KEY));
  assert.equal((await subscriptionRoute({ push: false }).post(sub('https://fcm.googleapis.com/a'))).status, 503);
  assert.equal((await subscriptionRoute({ origin: false }).post(sub('https://fcm.googleapis.com/a'))).status, 403);
  assert.equal((await subscriptionRoute({ approved: false }).post(sub('https://fcm.googleapis.com/a'))).status, 403);
  assert.equal((await subscriptionRoute().post(sub('https://evil.example/a'))).status, 400);
  const caregiver = subscriptionRoute();
  assert.equal((await caregiver.post(sub('https://fcm.googleapis.com/a'))).status, 200);
  assert.deepEqual(clone(caregiver.rpcs[0][1]).p_role, 'caregiver'); assert.equal(caregiver.rpcs[0][1].p_profile_id, null);
  const parent = subscriptionRoute({ user: { id: 'parent', is_anonymous: true } });
  assert.equal((await parent.post(sub('https://web.push.apple.com/a'))).status, 200);
  assert.equal(parent.rpcs[0][1].p_role, 'parent'); assert.equal(parent.rpcs[0][1].p_profile_id, 'p-a'); assert.equal(parent.rpcs[0][1].p_auth_user_id, 'parent');
});

test('service workers show fixed wording only and open fixed same-origin pages', () => {
  for (const file of ['public/companion/sw.js', 'public/dashboard/sw.js']) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(!/addEventListener\('fetch'/.test(source), `${file}: no fetch handler`);
    assert.ok(!/caches\./.test(source), `${file}: no cache`);
    assert.ok(!/data\.(body|title|url|message|name)/.test(source), `${file}: never displays payload text`);
  }
  assert.ok(fs.readFileSync('public/dashboard/sw.js', 'utf8').includes("new URL('/dashboard', self.location.origin)"));
});
