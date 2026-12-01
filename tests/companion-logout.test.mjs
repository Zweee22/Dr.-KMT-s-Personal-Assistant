import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import { astryxModule, nodes as walk } from './helpers/astryx-fakes.mjs';
function load(file, deps, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? astryxModule(name), URL, Set, Map, Date, ...extra });
  return exports;
}
function fixture(options = {}) {
  const events = []; let mapped = !options.unmapped; let cookieMethods;
  const client = { auth: {
    getUser: async () => { events.push('verify'); return { data: { user: options.missing ? null : { id: 'own-identity', is_anonymous: !options.permanent } }, error: options.unverified ? {} : null }; },
    signInAnonymously: async () => { throw new Error('Must never create identity'); },
    signOut: async arg => { events.push('signout'); assert.equal(mapped, false); assert.equal(arg.scope, 'local'); if (options.signoutThrows) throw new Error('provider'); return { error: options.signoutError ? {} : null }; },
  }, from: table => { assert.equal(table, 'profiles'); return { select: () => ({ eq: (field, uid) => {
    assert.equal(field, 'end_user_auth_id'); assert.equal(uid, 'own-identity');
    return { maybeSingle: async () => { events.push('mapping'); return { data: mapped ? { id: 'own-profile' } : null, error: options.mappingError ? {} : null }; } };
  } }) }; } };
  const admin = { rpc: async (name, args) => { events.push('release'); assert.equal(name, 'release_companion_access'); assert.deepEqual(Object.keys(args), ['p_end_user_auth_id']); assert.equal(args.p_end_user_auth_id, 'own-identity');
    if (!options.releaseFailure || options.ambiguous) mapped = false;
    return { data: !options.releaseFailure, error: options.releaseFailure ? {} : null };
  } };
  const session = load('lib/companion-pairing-session.ts', { 'server-only': {}, '@supabase/ssr': { createServerClient: (_u, _k, settings) => { cookieMethods = settings.cookies; return client; } }, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin } }, { process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public' } } });
  const backend = load('lib/companion-logout.ts', { 'server-only': {}, 'next/server': { NextResponse }, '@/lib/companion-pairing-session': session, '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => admin } });
  const route = load('app/api/companion/logout/route.ts', { 'next/server': { NextResponse }, '@/lib/companion-request-origin': load('lib/companion-request-origin.ts', { 'server-only': {} }, { process: { env: { NODE_ENV: 'development', DEV_ALLOWED_ORIGINS: 'lan-test.example' } } }), '@/lib/companion-logout': backend });
  const request = origin => new NextRequest('http://localhost:3000/api/companion/logout', { method: 'POST', headers: { ...(origin === null ? {} : { Origin: origin ?? 'http://localhost:3000' }), Cookie: 'sb-project-auth-token.0=old; sb-project-auth-token.1=old; sb-other-auth-token=keep; preference=keep' }, body: JSON.stringify({ profileId: 'other-profile', authId: 'other-identity' }) });
  return { route, request, events, mapped: () => mapped, stage: () => cookieMethods.setAll([{ name: 'sb-project-auth-token.2', value: 'refreshed', options: { path: '/' } }]) };
}
test('release uses verified identity only, precedes signout and expires own project cookie chunks', async () => {
  const f = fixture(); const response = await f.route.POST(f.request());
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store'); assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(f.events, ['verify', 'mapping', 'release', 'signout']);
  const cookies = response.cookies.getAll(); assert.ok(cookies.some(c => c.name === 'sb-project-auth-token.1' && c.maxAge === 0));
  assert.ok(cookies.every(c => c.name.startsWith('sb-project-') && c.value === '')); assert.equal(f.mapped(), false);
});
test('foreign or absent origin is rejected before session verification', async () => {
  for (const origin of [null, 'https://other.invalid']) { const f = fixture(); const r = await f.route.POST(f.request(origin)); assert.equal(r.status, 403); assert.deepEqual(f.events, []); }
});
test('permanent, unverified, absent and unmapped identities cannot release or sign out', async () => {
  for (const options of [{ permanent: true }, { unverified: true }, { missing: true }, { unmapped: true }, { mappingError: true }]) {
    const f = fixture(options); const r = await f.route.POST(f.request()); assert.ok(!r.ok); assert.ok(!f.events.includes('release')); assert.ok(!f.events.includes('signout')); assert.equal(r.headers.get('set-cookie'), null);
  }
});
test('failed release preserves session and mapping; confirmed ambiguous release permits cleanup', async () => {
  const f = fixture({ releaseFailure: true }); const r = await f.route.POST(f.request()); assert.equal(r.status, 503); assert.equal(f.mapped(), true); assert.ok(!f.events.includes('signout')); assert.equal(r.headers.get('set-cookie'), null);
  const g = fixture({ releaseFailure: true, ambiguous: true }); const s = await g.route.POST(g.request()); assert.equal(s.status, 200); assert.equal(g.mapped(), false); assert.ok(g.events.includes('signout'));
});
test('provider signout failures cannot leave cookies published after release', async () => {
  for (const options of [{ signoutError: true }, { signoutThrows: true }]) { const f = fixture(options); const r = await f.route.POST(f.request()); assert.equal(r.status, 200); assert.equal(f.mapped(), false); assert.ok(r.cookies.getAll().every(c => c.maxAge === 0)); }
});
function uiFixture(response, props) {
  const values = [], refs = []; let cursor = 0, cleared = 0;
  const calls = [], redirects = [];
  const component = load('app/assistant/companion-logout.tsx', { '@/lib/explore-session': { clearActiveGuide() { cleared++; } },
    react: { useRef: initial => { const i = cursor++; return refs[i] ??= { current: initial }; }, useState: initial => { const i = cursor++; if (!(i in values)) values[i] = initial; return [values[i], v => { values[i] = typeof v === 'function' ? v(values[i]) : v; }]; } },
    '@/app/ui/portal/line-art': new Proxy({}, { get: (_, key) => String(key) }), 'next/link': { default: 'a' },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'fragment' } }, {
    fetch: async (...args) => { calls.push(args); return response; }, window: { location: { pathname: '/companion/' + 'A'.repeat(43), replace: path => redirects.push(path) } },
  });
  const render = () => { cursor = 0; return walk(component.default(props)); };
  const text = node => [].concat(node?.props?.children ?? []).flat(Infinity).map(c => typeof c === 'string' ? c : text(c)).join('');
  // The options menu (native <details>): its menu items, read as { label, href, onClick }.
  const menu = nodes => { const summary = nodes.find(n => n.type === 'summary'); if (!summary) return undefined; const items = nodes.filter(n => n.props?.role === 'menuitem');
    return { props: { button: { label: summary?.props['aria-label'] }, items: items.map(n => ({ label: text(n), href: n.props.href, onClick: n.props.onClick })) } }; };
  const find = (nodes, name) => name === 'DropdownMenu' ? menu(nodes) : undefined;
  // The confirmation dialog, read as the old { isOpen, onOpenChange, onAction, description } shape.
  const dialog = () => { const nodes = render(); const d = nodes.find(n => n.props?.['data-logout-dialog'] !== undefined);
    const button = key => nodes.find(n => n.props?.[key] !== undefined);
    return { props: { isOpen: Boolean(d), onOpenChange: open => { if (!open) button('data-logout-cancel').props.onClick(); },
      onAction: () => button('data-logout-confirm').props.onClick(), description: d ? text(d.props.children.props.children[1]) : '' } }; };
  return { render, find, dialog, calls, redirects, cleared: () => cleared, error: () => values[2] };
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
test('the options menu offers Medications (when allowed) and Log out; cancelling sends no request; confirming returns to the same safe pairing route', async () => {
  const f = uiFixture(Response.json({ ok: true }), { showMedications: true });
  const menu = f.find(f.render(), 'DropdownMenu');
  assert.equal(menu.props.button.label, 'Care Companion options');
  assert.equal(JSON.stringify(menu.props.items.map(item => item.label)), JSON.stringify(['Medications', 'Log out']));
  assert.equal(menu.props.items[0].href, '/companion/medications');
  assert.equal(f.dialog().props.isOpen, false);
  menu.props.items[1].onClick(); assert.equal(f.dialog().props.isOpen, true); assert.equal(f.calls.length, 0, 'opening the confirmation sends nothing');
  f.dialog().props.onOpenChange(false); assert.equal(f.dialog().props.isOpen, false); assert.equal(f.calls.length, 0, 'cancel sends nothing');
  menu.props.items[1].onClick(); const confirm = f.dialog(); confirm.props.onAction(); confirm.props.onAction(); await tick();
  assert.equal(f.calls.length, 1, 'a second tap while logging out is ignored'); assert.equal(f.calls[0][0], '/api/companion/logout'); assert.equal(f.calls[0][1].body, undefined); assert.equal(f.calls[0][1].credentials, 'same-origin');
  assert.equal(JSON.stringify(f.redirects), JSON.stringify(['/companion/' + 'A'.repeat(43)])); assert.equal(f.cleared(), 1);
});
test('the menu has no Medications entry unless allowed', () => {
  const f = uiFixture(Response.json({ ok: true })); assert.equal(JSON.stringify(f.find(f.render(), 'DropdownMenu').props.items.map(item => item.label)), JSON.stringify(['Log out']));
});
test('non-JSON or unsuccessful logout retains Companion and gives only a generic error', async () => {
  for (const response of [new Response('<html>failure</html>', { status: 503 }), Response.json({ error: 'internal detail' }, { status: 400 }), Response.json({ ok: false })]) {
    const f = uiFixture(response); f.find(f.render(), 'DropdownMenu').props.items[0].onClick(); f.dialog().props.onAction(); await tick();
    assert.equal(f.redirects.length, 0); assert.equal(f.error(), 'Could not log out. Please try again.'); assert.ok(f.dialog().props.description.includes('Could not log out. Please try again.')); assert.ok(!f.dialog().props.description.includes('internal detail'));
  }
});

test('configured LAN logout uses the same origin boundary and still releases before signout', async () => {
  const f = fixture(); const request = f.request('http://lan-test.example:3000');
  request.headers.set('host', 'lan-test.example:3000');
  const response = await f.route.POST(request);
  assert.equal(response.status, 200);
  assert.deepEqual(f.events, ['verify', 'mapping', 'release', 'signout']);
});

test('Home logout icon opens confirmation and keeps the session until confirmed (English and Burmese labels)', async () => {
  for (const [language, label] of [['English', 'Log out'], ['Burmese', 'ထွက်မယ်']]) {
    const f = uiFixture(Response.json({ ok: true }), { iconOnly: true, language, showMedications: true });
    let nodes = f.render(); assert.equal(f.find(nodes, 'DropdownMenu'), undefined);
    const button = nodes.find(n => n.type === 'button' && n.props['aria-label'] === label);
    assert.ok(button); button.props.onClick(); assert.equal(f.dialog().props.isOpen, true); assert.equal(f.calls.length, 0);
    f.dialog().props.onOpenChange(false); assert.equal(f.dialog().props.isOpen, false); assert.equal(f.calls.length, 0);
    nodes.find(n => n.type === 'button' && n.props['aria-label'] === label).props.onClick(); f.dialog().props.onAction(); await tick();
    assert.equal(f.calls.length, 1); assert.ok(f.redirects.length);
  }
});
