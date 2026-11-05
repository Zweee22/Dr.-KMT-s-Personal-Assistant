import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
function load(file, deps, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name], URL, Set, Map, Date, ...extra });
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
  const listeners = new Map(), cleanups = [];
  let focused = 0, cleared = 0;
  const inside = {}, outside = {};
  const refs = [{ current: { showModal() { shown++; }, close() { closed++; } } }, { current: { focus() { focused++; } } }, { current: false }, { current: { open: true, contains: target => target === inside } }];
  let index = 0, state = 0, shown = 0, closed = 0; const errors = [], calls = [], redirects = [];
  const jsx = (type, props) => ({ type, props });
  const component = load('app/assistant/companion-logout.tsx', { '@/lib/explore-session': { clearActiveGuide() { cleared++; } }, react: { useEffect: effect => cleanups.push(effect()), useRef: () => refs[index++], useState: () => { const n = state++; return [n === 0 ? false : '', v => { if (n === 1) errors.push(v); }]; } }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' } }, {
    document: { addEventListener: (type, listener) => listeners.set(type, listener), removeEventListener: (type, listener) => { assert.equal(listeners.get(type), listener); listeners.delete(type); } },
    fetch: async (...args) => { calls.push(args); return response; }, window: { location: { pathname: '/companion/' + 'A'.repeat(43), replace: path => redirects.push(path) } },
  });
  function elements(n) { return n && typeof n === 'object' ? [n, ...[n.props?.children].flat(Infinity).flatMap(elements)] : []; }
  const nodes = elements(component.default(props)), buttons = nodes.filter(n => n.type === 'button');
  return { cleared: () => cleared, buttons, nodes, errors, calls, redirects, listeners, cleanups, inside, outside, menu: refs[3].current, focused: () => focused, shown: () => shown, closed: () => closed };
}
test('confirmation cancel sends no request; confirmed success returns to the same safe pairing route', async () => {
  const f = uiFixture(Response.json({ ok: true }));
  const summary = f.nodes.find(n => n.type === 'summary');
  assert.equal(summary.props['aria-label'], 'Care Companion options');
  assert.ok(summary.props.className.includes('min-h-12'));
  assert.ok(summary.props.className.includes('min-w-12'));
  f.buttons[0].props.onClick(); assert.equal(f.shown(), 1); f.buttons[1].props.onClick(); assert.equal(f.closed(), 1); assert.equal(f.calls.length, 0);
  f.buttons[2].props.onClick(); f.buttons[2].props.onClick(); await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0][0], '/api/companion/logout'); assert.equal(f.calls[0][1].body, undefined); assert.equal(f.calls[0][1].credentials, 'same-origin');
  assert.deepEqual(f.redirects, ['/companion/' + 'A'.repeat(43)]); assert.equal(f.cleared(), 1);
});
test('non-JSON or unsuccessful logout retains Companion and gives only a generic error', async () => {
  for (const response of [new Response('<html>failure</html>', { status: 503 }), Response.json({ error: 'internal detail' }, { status: 400 }), Response.json({ ok: false })]) {
    const f = uiFixture(response); f.buttons[2].props.onClick(); await new Promise(resolve => setTimeout(resolve, 0)); assert.deepEqual(f.redirects, []); assert.equal(f.errors.at(-1), 'Could not log out. Please try again.');
  }
});

test('configured LAN logout uses the same origin boundary and still releases before signout', async () => {
  const f = fixture(); const request = f.request('http://lan-test.example:3000');
  request.headers.set('host', 'lan-test.example:3000');
  const response = await f.route.POST(request);
  assert.equal(response.status, 200);
  assert.deepEqual(f.events, ['verify', 'mapping', 'release', 'signout']);
});

test('internal mobile pointerdown and null-target blur preserve the logout click; outside pointer and keyboard dismiss', () => {
  const f = uiFixture(Response.json({ ok: true }));
  const details = f.nodes.find(n => n.type === 'details');
  f.listeners.get('pointerdown')({ target: f.inside });
  details.props.onBlur({ currentTarget: f.menu, relatedTarget: null });
  assert.equal(f.menu.open, true);
  f.buttons[0].props.onClick();
  assert.equal(f.shown(), 1);
  assert.equal(f.menu.open, false);
  assert.equal(f.calls.length, 0);
  f.buttons[1].props.onClick();
  assert.equal(f.focused(), 1);
  f.menu.open = true;
  f.listeners.get('pointerdown')({ target: f.outside });
  assert.equal(f.menu.open, false);
  f.menu.open = true;
  details.props.onBlur({ currentTarget: f.menu, relatedTarget: f.inside });
  assert.equal(f.menu.open, true);
  details.props.onBlur({ currentTarget: f.menu, relatedTarget: f.outside });
  assert.equal(f.menu.open, false);
  f.menu.open = true;
  details.props.onKeyDown({ key: 'Escape' });
  assert.equal(f.menu.open, false);
  assert.equal(f.focused(), 2);
  f.cleanups.forEach(cleanup => cleanup());
  assert.equal(f.listeners.size, 0);
});


test('Home logout icon opens confirmation, supports Escape focus return, and keeps session until confirmed', async () => {
  for (const [language, label] of [['English', 'Log out'], ['Burmese', 'ထွက်မယ်']]) {
    const f = uiFixture(Response.json({ ok: true }), { iconOnly: true, language, showMedications: true });
    assert.ok(!f.nodes.some(node => node.type === 'details'));
    const icon = f.buttons.find(node => node.props['aria-label'] === label);
    assert.ok(icon); icon.props.onClick(); assert.equal(f.shown(), 1); assert.equal(f.calls.length, 0);
    let prevented = false; f.nodes.find(node => node.type === 'dialog').props.onCancel({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true); assert.equal(f.closed(), 1); assert.equal(f.focused(), 1); assert.equal(f.calls.length, 0);
    f.buttons.at(-1).props.onClick(); await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(f.calls.length, 1); assert.ok(f.redirects.length);
  }
});
