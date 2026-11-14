import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => deps[name], Response, Request, Buffer, Number, JSON, ...extra });
  return exports;
}

test('model history keeps only the newest turns within the character budget and clips each turn', () => {
  const { budgetModelHistory, MAX_MESSAGE_CHARS } = load('lib/chat-limits.ts');
  assert.equal(MAX_MESSAGE_CHARS, 4_000);
  const history = Array.from({ length: 100 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i}:` + 'x'.repeat(100_000), id: String(i) }));
  const budgeted = budgetModelHistory(history);
  const total = budgeted.reduce((sum, turn) => sum + turn.content.length, 0);
  assert.ok(total <= 24_000);
  assert.equal(budgeted.length, 6);
  assert.ok(budgeted.every(turn => turn.content.length <= 4_000 && Object.keys(turn).join() === 'role,content'));
  assert.ok(budgeted.at(-1).content.startsWith('99:'), 'newest turn is kept');
  assert.equal(budgeted.at(-1).role, 'assistant');
  const short = budgetModelHistory([{ role: 'user', content: 'hi' }, { role: 'system', content: 'ok' }]);
  assert.equal(JSON.stringify(short), JSON.stringify([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'ok' }]));
});

function accessRoute({ origin = true, events = [] } = {}) {
  const ownedProfile = { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { id: 'owned-profile' }, error: null }) };
  return load('app/api/profiles/[profileId]/companion-access/route.ts', {
    '@/lib/caregiver-approval': { isApprovedCaregiver: async () => { events.push('auth'); return true; } },
    '@/lib/companion-access-pin': { isValidCompanionPin: pin => /^\d{4,6}$/.test(pin), createCompanionPinVerifier: () => 'verifier' },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner', is_anonymous: false } }, error: null }) }, from: () => ownedProfile }) },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => { events.push('privileged'); return { rpc: async name => { events.push(name); return { error: null }; } }; } },
  });
}
const params = { params: Promise.resolve({ profileId: 'owned-profile' }) };
const pinRequest = (body, headers = { 'content-type': 'application/json' }, method = 'POST') => new Request('http://localhost/api/profiles/owned-profile/companion-access', { method, headers, body });

test('PIN set and revoke reject cross-origin requests before authorization or privileged access', async () => {
  for (const method of ['POST', 'DELETE']) {
    const events = [];
    const response = await accessRoute({ origin: false, events })[method](pinRequest(method === 'POST' ? '{"pin":"123456","confirmation":"123456"}' : undefined, { 'content-type': 'application/json' }, method), params);
    assert.equal(response.status, 403);
    assert.deepEqual(events, []);
  }
});

test('PIN set requires JSON, a body of at most 1 KB, and still saves a valid PIN', async () => {
  const events = [];
  const route = accessRoute({ events });
  assert.equal((await route.POST(pinRequest('{"pin":"123456","confirmation":"123456"}', { 'content-type': 'text/plain' }), params)).status, 400);
  assert.equal((await route.POST(pinRequest(JSON.stringify({ pin: '123456', confirmation: '123456', pad: 'x'.repeat(2_000) })), params)).status, 413);
  assert.equal((await route.POST(pinRequest('{bad json'), params)).status, 400);
  assert.ok(!events.includes('set_companion_access_pin'));
  const saved = await route.POST(pinRequest('{"pin":"123456","confirmation":"123456"}'), params);
  assert.equal(saved.status, 200);
  assert.ok(events.includes('set_companion_access_pin'));
  const revoked = await route.DELETE(pinRequest(undefined, {}, 'DELETE'), params);
  assert.equal(revoked.status, 200);
});

test('every page gets anti-framing and nosniff headers; companion pages keep their stricter referrer policy', async () => {
  const config = load('next.config.ts', {}, { process: { env: { NODE_ENV: 'production' } } }).default;
  const rules = await config.headers();
  const global = rules.find(rule => rule.source === '/:path*');
  const value = key => global.headers.find(h => h.key === key)?.value;
  assert.equal(value('Content-Security-Policy'), "frame-ancestors 'none'");
  assert.equal(value('X-Frame-Options'), 'DENY');
  assert.equal(value('X-Content-Type-Options'), 'nosniff');
  const companionIndex = rules.findIndex(rule => rule.source === '/companion/:path*');
  assert.ok(companionIndex > rules.indexOf(global), 'companion rule comes later so it wins');
  assert.equal(rules[companionIndex].headers.find(h => h.key === 'Referrer-Policy').value, 'no-referrer');
});
