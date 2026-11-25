import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule } from './helpers/astryx-fakes.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: name => deps[name] ?? astryxModule(name), Response, Request, URL, JSON, Number, ...extra });
  return exports;
}

const ENV = { NODE_ENV: 'development', NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-test-key', ADMIN_PASSWORD_RESET_ORIGIN: 'http://localhost:3000' };

function setup({ env = {}, sendError = null, sendThrows = false, origin = true } = {}) {
  const sends = [], logs = [];
  const lib = load('lib/password-recovery.ts', {
    'server-only': {},
    '@supabase/supabase-js': { createClient: (url, key, config) => ({ auth: { resetPasswordForEmail: async (email, settings) => { sends.push({ url, key, config, email, settings }); if (sendThrows) throw new Error('network'); return { error: sendError }; } } }) },
  }, { process: { env: { ...ENV, ...env } }, console: { warn: (...args) => logs.push(JSON.stringify(args)) } });
  const route = load('app/api/auth/password-recovery/route.ts', {
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/password-recovery': lib,
  }, { console: { warn: (...args) => logs.push(JSON.stringify(args)) } });
  const post = (body, headers = {}) => route.POST(new Request('http://localhost:3000/api/auth/password-recovery', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { sends, logs, post, lib };
}

test('recovery returns the same generic message whether the send succeeds, is rejected or throws (no account discovery)', async () => {
  const bodies = [];
  for (const options of [{}, { sendError: { status: 429, code: 'over_email_send_rate_limit', message: 'rate limit' } }, { sendThrows: true }]) {
    const s = setup(options);
    const response = await s.post({ email: '  Person@Example.invalid ' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    bodies.push(await response.json());
    assert.equal(s.sends.length, 1);
    assert.equal(s.sends[0].email, 'person@example.invalid');
    assert.ok(s.logs.every(line => !line.includes('person@example.invalid') && !line.toLowerCase().includes('person@')), 'logs never contain the email');
  }
  assert.ok(bodies[0].message.startsWith('If an account exists'));
  assert.deepEqual(bodies[1], bodies[0]);
  assert.deepEqual(bodies[2], bodies[0]);
});

test('recovery uses an isolated public-key implicit client and always redirects to the trusted reset page', async () => {
  const s = setup();
  await s.post({ email: 'owner@example.invalid' });
  const [send] = s.sends;
  assert.equal(send.key, 'public-test-key');
  assert.equal(send.config.auth.flowType, 'implicit');
  assert.equal(send.config.auth.persistSession, false);
  assert.equal(send.config.auth.autoRefreshToken, false);
  assert.equal(send.settings.redirectTo, 'http://localhost:3000/auth/reset-password');
  const injected = setup();
  await injected.post({ email: 'owner@example.invalid', redirectTo: 'https://attacker.example' });
  assert.equal(injected.sends[0].settings.redirectTo, 'http://localhost:3000/auth/reset-password');
});

test('missing, malformed or non-local http recovery origins fail closed before any send', async () => {
  for (const env of [{ ADMIN_PASSWORD_RESET_ORIGIN: undefined }, { ADMIN_PASSWORD_RESET_ORIGIN: 'https://bad.example/path' }, { ADMIN_PASSWORD_RESET_ORIGIN: 'javascript:alert(1)' }, { ADMIN_PASSWORD_RESET_ORIGIN: 'http://evil.example' }, { NODE_ENV: 'production', ADMIN_PASSWORD_RESET_ORIGIN: 'http://localhost:3000' }]) {
    const s = setup({ env });
    assert.equal((await s.post({ email: 'owner@example.invalid' })).status, 503);
    assert.equal(s.sends.length, 0);
  }
  const production = setup({ env: { NODE_ENV: 'production', ADMIN_PASSWORD_RESET_ORIGIN: 'https://care.example' } });
  assert.equal((await production.post({ email: 'owner@example.invalid' })).status, 200);
  assert.equal(production.sends[0].settings.redirectTo, 'https://care.example/auth/reset-password');
});

test('cross-origin, non-JSON, oversized and invalid requests are rejected without sending', async () => {
  const cross = setup({ origin: false });
  assert.equal((await cross.post({ email: 'owner@example.invalid' })).status, 403);
  const s = setup();
  assert.equal((await s.post({ email: 'owner@example.invalid' }, { 'content-type': 'text/plain' })).status, 400);
  assert.equal((await s.post({ email: 'owner@example.invalid', pad: 'x'.repeat(2000) })).status, 413);
  for (const body of ['{not json', 'null', { email: 42 }, { email: 'no-at-sign' }, { email: 'a@b' }, { email: `${'x'.repeat(250)}@example.invalid` }, {}]) {
    assert.equal((await s.post(body)).status, 400);
  }
  assert.equal(cross.sends.length + s.sends.length, 0);
});

test('email confirmation callback sends failed or missing codes to the link-invalid explanation page', async () => {
  for (const [url, exchangeError, expected] of [
    ['http://localhost:3000/auth/callback?code=good', null, '/dashboard'],
    ['http://localhost:3000/auth/callback?code=expired', { message: 'expired' }, '/auth/link-invalid'],
    ['http://localhost:3000/auth/callback?error=access_denied', null, '/auth/link-invalid'],
  ]) {
    const route = load('app/auth/callback/route.ts', {
      'next/server': { NextResponse: { redirect: target => ({ location: String(target) }) } },
      '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { exchangeCodeForSession: async () => ({ error: exchangeError }) } }) },
    });
    const response = await route.GET({ url, nextUrl: new URL(url) });
    assert.equal(new URL(response.location).pathname, expected);
  }
  const page = load('app/auth/link-invalid/page.tsx', { ...uiDeps, 'next/link': { default: 'a' }, 'react/jsx-runtime': jsx }).default();
  const hrefs = JSON.stringify(page);
  assert.ok(hrefs.includes('/auth/forgot-password'));
});
