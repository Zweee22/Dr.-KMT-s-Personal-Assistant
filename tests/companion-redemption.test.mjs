// Run with: node --test tests/companion-redemption.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const pairingId = 'A'.repeat(43);
const version = '00000000-0000-4000-8000-000000000001';
function harness(options = {}) {
  const events = [];
  const outputs = {};
  const rpcResults = {
    admit_companion_redemption: { data: true, error: null },
    precheck_companion_redemption: { data: version, error: null },
    redeem_companion_access: { data: true, error: null },
    release_companion_access: { data: true, error: null },
    ...options.rpcResults,
  };
  const deps = {
    'server-only': {},
    '@/lib/companion-access-pin': {
      isValidCompanionPin: pin => typeof pin === 'string' && /^[0-9]{4,6}$/.test(pin),
      createCompanionPinVerifier: pin => { events.push(['hmac', pin]); return '\\x' + 'ab'.repeat(32); },
    },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({
      rpc: async (name, args) => {
        events.push([name, args]);
        if (options.throwRpc) throw new Error('private failure');
        return rpcResults[name];
      },
    }) },
  };
  const code = ts.transpileModule(fs.readFileSync('lib/companion-redemption.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(code, { exports: outputs, require: name => deps[name], Response });
  const resolve = async () => {
    events.push(['resolve-session']);
    return { auth: { getUser: async () => {
      events.push(['verified-auth']);
      return { data: { user: options.user === undefined ? { id: 'verified-uid', is_anonymous: true } : options.user }, error: options.authError || null };
    } } };
  };
  return { ...outputs, events, resolve };
}

test('admission and PIN precheck precede identity resolution; UID is Auth-derived', async () => {
  const h = harness();
  const response = await h.redeemCompanion({ pairingId, pin: '0123', uid: 'untrusted' }, h.resolve);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(h.events.map(e => e[0]), ['admit_companion_redemption', 'hmac', 'precheck_companion_redemption', 'resolve-session', 'verified-auth', 'redeem_companion_access']);
  assert.equal(h.events[1][1], '0123');
  assert.equal(h.events.at(-1)[1].p_end_user_auth_id, 'verified-uid');
});

test('malformed submissions consume admission without HMAC or identity creation', async () => {
  for (const input of [null, {}, { pairingId, pin: 1234 }, { pairingId, pin: '１２３４' }, { pairingId, pin: '123' }, { pairingId: 'bad', pin: '1234' }]) {
    const h = harness();
    assert.equal((await h.redeemCompanion(input, h.resolve)).status, 400);
    assert.deepEqual(h.events.map(e => e[0]), ['admit_companion_redemption']);
  }
});

test('rate limits and limiter failures stop before PIN/session work, fail closed', async () => {
  for (const [result, status] of [[{ data: false }, 429], [{ data: true, error: {} }, 503], [{ data: null }, 503]]) {
    const h = harness({ rpcResults: { admit_companion_redemption: result } });
    assert.equal((await h.redeemCompanion({ pairingId, pin: '1234' }, h.resolve)).status, status);
    assert.deepEqual(h.events.map(e => e[0]), ['admit_companion_redemption']);
  }
  const h = harness({ throwRpc: true });
  assert.equal((await h.redeemCompanion({ pairingId, pin: '1234' }, h.resolve)).status, 503);
});

test('unknown target, wrong PIN, mapped target and rejected final claim share ordinary failure', async () => {
  const bodies = [];
  // SQL precheck returns NULL for each of the first three cases.
  for (const rpcResults of [
    { precheck_companion_redemption: { data: null } },
    { precheck_companion_redemption: { data: null } },
    { precheck_companion_redemption: { data: null } },
    { redeem_companion_access: { data: false } },
  ]) {
    const h = harness({ rpcResults });
    const response = await h.redeemCompanion({ pairingId, pin: '1234' }, h.resolve);
    assert.equal(response.status, 400);
    bodies.push(await response.text());
    if (rpcResults.precheck_companion_redemption) assert.ok(!h.events.some(e => e[0] === 'resolve-session'));
  }
  assert.equal(new Set(bodies).size, 1);
});

test('permanent/missing/unverified identities cannot reach final claim or release', async () => {
  for (const options of [{ user: { id: 'caregiver', is_anonymous: false } }, { user: null }, { authError: {} }]) {
    const h = harness(options);
    assert.equal((await h.redeemCompanion({ pairingId, pin: '1234' }, h.resolve)).status, 400);
    assert.equal((await h.releaseCompanion(h.resolve)).status, 400);
    assert.ok(!h.events.some(e => ['redeem_companion_access', 'release_companion_access'].includes(e[0])));
  }
});

test('release uses only current verified UID and no credential data appears in responses', async () => {
  const h = harness();
  const response = await h.releaseCompanion(h.resolve);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(h.events.at(-1)[1].p_end_user_auth_id, 'verified-uid');
  assert.deepEqual(await response.json(), { ok: true });
});
