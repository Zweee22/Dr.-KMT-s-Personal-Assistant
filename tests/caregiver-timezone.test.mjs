import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes as walk } from './helpers/astryx-fakes.mjs';
function load(file, deps = {}, extra = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require: name => deps[name] ?? astryxModule(name), Response, Request, Intl, Set, ...extra });
 return exports;
}
const clock = load('lib/companion-time.ts', { 'server-only': {} });
function fixture({ user = { id: 'owner', is_anonymous: false }, approved = true, owned = true, origin = true, writeError = false } = {}) {
 const writes = [], filters = [], rpcCalls = [];
 const query = (admin = false) => ({ select() { return this; }, eq(k,v) { filters.push([admin,k,v]); return this; }, update(value) { writes.push(value); return this; }, maybeSingle: async () => admin ? { data: writeError ? null : { timezone: writes[0].timezone }, error: writeError ? {} : null } : { data: owned ? { id: 'profile' } : null } });
 const route = load('app/api/profiles/[profileId]/timezone/route.ts', {
  '@/lib/caregiver-approval': { isApprovedCaregiver: async () => approved },
  '@/lib/companion-time': clock,
  '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
  '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) }, from: () => query() }) },
  '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name, args) => { rpcCalls.push([name,args]); writes.push({ timezone: args.p_timezone }); return { data: writeError ? null : args.p_timezone, error: writeError ? {} : null }; } }) },
 });
 return { writes, filters, rpcCalls, post: (body = { timezone: 'Europe/Berlin' }) => route.POST(new Request('https://app.example/api', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ profileId: 'profile' }) }) };
}
test('approved owner writes only valid timezone with ownership checks and no-store response', async () => {
 for (const timezone of ['Asia/Yangon', 'Europe/Berlin', 'America/New_York']) {
  const f = fixture(), response = await f.post({ timezone, end_user_auth_id: 'tampered', caregiver_id: 'tampered' });
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(JSON.stringify(f.writes), JSON.stringify([{ timezone }]));
  assert.deepEqual(f.filters, [[false,'id','profile'],[false,'caregiver_id','owner']]);
  assert.deepEqual(JSON.parse(JSON.stringify(f.rpcCalls)), [['set_caregiver_profile_timezone', { p_profile_id: 'profile', p_actor: 'owner', p_timezone: timezone }]]);
  assert.equal((await response.json()).timezone, timezone);
 }
});
test('unsigned, anonymous, unapproved, foreign-profile and foreign-origin requests cannot write', async () => {
 for (const [options, status] of [[{ user: null },401],[{ user: { id: 'parent', is_anonymous: true } },403],[{ approved: false },403],[{ owned: false },404],[{ origin: false },403]]) {
  const f = fixture(options); assert.equal((await f.post()).status, status); assert.equal(f.writes.length, 0);
 }
});
test('invalid timezones fail before writes and write failures never report success', async () => {
 for (const timezone of [null, '', 'Invalid/Zone', 'GMT+6', 'Europe/Berlin ', 4]) { const f = fixture(); assert.equal((await f.post({ timezone })).status, 400); assert.equal(f.writes.length, 0); }
 assert.equal((await fixture({ writeError: true }).post()).status, 503);
});
test('searchable UI labels current timezone, saves profile-scoped value and reports errors defensively', async () => {
 const states = [], calls = []; let index = 0;
 const react = { useState: initial => { const i = index++; states[i] ??= initial; return [states[i], value => { states[i] = value; }]; } };
 const ui = load('app/dashboard/timezone-section.tsx', { react, 'react/jsx-runtime': jsx }, { fetch: async (url, options) => { calls.push([url, options]); return Response.json({ timezone: 'Europe/Berlin' }); } });
 const saved = [], render = () => { index = 0; return ui.default({ profileId: 'profile', timezone: 'Asia/Yangon', onSaved: value => saved.push(value) }); };
 const nodes = walk;
 assert.equal(ui.timezoneLabel('Asia/Yangon'), 'Yangon (Myanmar)'); assert.equal(ui.timezoneLabel('Europe/Berlin'), 'Berlin (Germany)');
 assert.ok(ui.timezoneOptions().includes('Europe/Berlin'));
 const tree = render(); const picker = nodes(tree).find(n => n.type === 'input' && n.props.list === 'tz-options'); assert.ok(picker, 'a type-to-search timezone field'); assert.ok(nodes(tree).some(n => n.type === 'option' && n.props.value === 'Europe/Berlin' && String(n.props.children).includes('Berlin')));
 picker.props.onChange({ target: { value: 'Europe/Berlin' } });
 await render().props.onSubmit({ preventDefault() {} });
 assert.deepEqual(saved, ['Europe/Berlin']); assert.equal(states[2], 'Timezone saved.');
 assert.equal(calls[0][0], '/api/profiles/profile/timezone'); assert.equal(calls[0][1].body, '{"timezone":"Europe/Berlin"}');
});

test('timezone UI retains selection and shows useful feedback for JSON, HTML and network failures', async () => {
 for (const failure of [async () => Response.json({ error: 'Choose a valid timezone.' }, { status: 400 }), async () => new Response('<html>Failure</html>', { status: 500 }), async () => { throw new Error('Network'); }]) {
  const states = [], saved = []; let index = 0;
  const ui = load('app/dashboard/timezone-section.tsx', { 'react/jsx-runtime': jsx, react: { useState: initial => { const i = index++; states[i] ??= initial; return [states[i], value => { states[i] = value; }]; } } }, { fetch: failure });
  const form = ui.default({ profileId: 'profile', timezone: 'Asia/Yangon', onSaved: value => saved.push(value) });
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(states[0], 'Asia/Yangon'); assert.equal(states[1], false); assert.equal(states[2], ''); assert.ok(states[3]); assert.ok(!states[3].includes('html')); assert.equal(saved.length, 0);
 }
});
