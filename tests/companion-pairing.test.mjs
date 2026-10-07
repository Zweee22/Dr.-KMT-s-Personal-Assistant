import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';

const pairingId = 'A'.repeat(43);
function load(file, dependencies, extra = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports, require: name => dependencies[name], Response, URL, TextDecoder, ...extra });
  return exports;
}
function fixture(options = {}) {
  const events = [];
  let user = options.permanent ? { id: 'existing-caregiver', is_anonymous: false } : options.existing ? { id: 'existing-anonymous', is_anonymous: true } : null;
  let cookieMethods;
  const client = {
    auth: {
      getUser: async () => { events.push('verify'); return { data: { user }, error: options.unverifiable ? { name: 'AuthApiError' } : user ? null : { name: 'AuthSessionMissingError' } }; },
      signInAnonymously: async () => {
        events.push('create'); user = { id: 'new-anonymous', is_anonymous: true };
        cookieMethods.setAll([{ name: 'session', value: 'new-session', options: { path: '/', sameSite: 'lax' } }]);
        return { data: { user }, error: null };
      },
    },
  };
  const admin = {
    rpc: async (name) => {
      events.push(name);
      if (name === 'admit_companion_redemption') return { data: !options.limited, error: null };
      if (name === 'precheck_companion_redemption') return { data: options.invalidPin ? null : 'version', error: null };
      return { data: !options.failedClaim, error: null };
    },
    auth: { admin: { deleteUser: async id => { events.push('delete:' + id); return { error: null }; } } },
  };
  const sessionModule = load('lib/companion-pairing-session.ts', {
    'server-only': {},
    '@supabase/ssr': { createServerClient: (_url, _key, settings) => { cookieMethods = settings.cookies; return client; } },
    'next/server': { NextRequest, NextResponse },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin },
  }, { process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://test.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-public-key' } } });
  const backend = load('lib/companion-redemption.ts', {
    'server-only': {},
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin },
    '@/lib/companion-access-pin': { isValidCompanionPin: pin => typeof pin === 'string' && /^[0-9]{4,6}$/.test(pin), createCompanionPinVerifier: () => 'test-verifier' },
  });
  const route = load('app/api/companion/[pairingId]/redeem/route.ts', {
    'next/server': { NextRequest, NextResponse },
    '@/lib/companion-request-origin': load('lib/companion-request-origin.ts', { 'server-only': {} }, { process: { env: { NODE_ENV: 'development', DEV_ALLOWED_ORIGINS: 'lan-test.example' } } }),
    '@/lib/companion-redemption': backend,
    '@/lib/companion-pairing-session': { ...sessionModule, isOwnCompanion: async () => Boolean(options.ambiguousSuccess) },
  });
  const request = (body = { pin: '0123' }, headers = {}) => new NextRequest(`http://localhost:3000/api/companion/${pairingId}/redeem`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { route, request, events, sessionModule };
}
const context = { params: Promise.resolve({ pairingId }) };

test('new anonymous session is post-precheck, verified, and cookie is published only on success', async () => {
  const f = fixture();
  const response = await f.route.POST(f.request(), context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(response.headers.get('set-cookie').includes('session=new-session'));
  assert.ok(f.events.indexOf('precheck_companion_redemption') < f.events.indexOf('create'));
  assert.ok(f.events.lastIndexOf('verify') < f.events.indexOf('redeem_companion_access'));
  assert.deepEqual(await response.json(), { ok: true });
});

test('wrong/unknown, malformed, oversized, cross-origin and rate-denied attempts create no identity', async () => {
  for (const [options, body, headers, status] of [
    [{ invalidPin: true }, { pin: '1234' }, {}, 400],
    [{}, { pin: 1234 }, {}, 400],
    [{}, '{', {}, 400],
    [{}, 'x'.repeat(1025), {}, 400],
    [{}, { pin: '1234' }, { Origin: 'https://other.invalid' }, 400],
    [{ limited: true }, { pin: '1234' }, {}, 429],
  ]) {
    const f = fixture(options);
    const response = await f.route.POST(f.request(body, headers), context);
    assert.equal(response.status, status);
    assert.equal(f.events[0], 'admit_companion_redemption');
    assert.ok(!f.events.includes('create'));
    assert.equal(response.headers.get('set-cookie'), null);
  }
});

test('permanent and unverifiable sessions are preserved, not replaced', async () => {
  for (const options of [{ permanent: true }, { unverifiable: true }]) {
    const f = fixture(options);
    const response = await f.route.POST(f.request(), context);
    assert.ok(!response.ok);
    assert.ok(!f.events.includes('create'));
    assert.ok(!f.events.some(e => e.startsWith('delete:')));
    assert.equal(response.headers.get('set-cookie'), null);
  }
});

test('failed new claims discard only the new identity and do not publish its cookie', async () => {
  const f = fixture({ failedClaim: true });
  const response = await f.route.POST(f.request(), context);
  assert.equal(response.status, 400);
  assert.ok(f.events.includes('delete:new-anonymous'));
  assert.equal(response.headers.get('set-cookie'), null);
  const existing = fixture({ failedClaim: true, existing: true });
  await existing.route.POST(existing.request(), context);
  assert.ok(!existing.events.includes('create'));
  assert.ok(!existing.events.some(e => e.startsWith('delete:')));
});

test('ambiguous successful claim reconciles its mapping and publishes cookies', async () => {
  const f = fixture({ failedClaim: true, ambiguousSuccess: true });
  const response = await f.route.POST(f.request(), context);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('set-cookie'));
  assert.ok(!f.events.some(e => e.startsWith('delete:')));
});

test('returning state requires both verified anonymous ownership and the exact pairing ID', async () => {
  let user = { id: 'own-uid', is_anonymous: true };
  const eqs = [];
  const profile = { select() { return this; }, eq(k, v) { eqs.push([k, v]); return this; }, async maybeSingle() { return { data: { id: 'private-profile' }, error: null }; } };
  const access = { select() { return this; }, eq(k, v) { eqs.push([k, v]); return this; }, async maybeSingle() { return { data: eqs.some(([k,v]) => k === 'pairing_id' && v === pairingId) ? { profile_id: 'private-profile' } : null, error: null }; } };
  const session = { auth: { getUser: async () => ({ data: { user }, error: null }) }, from: () => profile };
  const helper = load('lib/companion-pairing-session.ts', { 'server-only': {}, '@supabase/ssr': {}, 'next/server': {}, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ from: () => access }) } });
  assert.equal(await helper.isOwnCompanion(pairingId, session), true);
  assert.ok(eqs.some(([k, v]) => k === 'end_user_auth_id' && v === 'own-uid'));
  eqs.length = 0;
  assert.equal(await helper.isOwnCompanion('different-pairing', session), false);
  user = { id: 'caregiver', is_anonymous: false };
  assert.equal(await helper.isOwnCompanion(pairingId, session), false);
});


test('unverifiable incoming Auth cookies never authorize creating a replacement session', async () => {
  const f = fixture();
  const response = await f.route.POST(f.request({ pin: '0123' }, { Cookie: 'sb-test-auth-token=unverifiable' }), context);
  assert.equal(response.status, 503);
  assert.ok(!f.events.includes('create'));
  assert.equal(response.headers.get('set-cookie'), null);
});

test('configured LAN origin reaches normal PIN admission and claim despite normalized localhost URL', async () => {
  const f = fixture();
  const response = await f.route.POST(f.request({ pin: '0123' }, { Host: 'lan-test.example:3000', Origin: 'http://lan-test.example:3000' }), context);
  assert.equal(response.status, 200);
  assert.ok(f.events.includes('redeem_companion_access'));
});
