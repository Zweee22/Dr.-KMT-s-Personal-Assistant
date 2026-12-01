import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { astryxModule } from './helpers/astryx-fakes.mjs';

function load(file, dependencies = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: name => dependencies[name] ?? astryxModule(name), ...globals });
  return exports;
}
const reference = load('lib/learner-reference.ts');
const copy = load('lib/learner-copy.ts');
function fixture(options = {}) {
  const reads = [], selections = [];
  const user = options.user === undefined ? { id: 'learner-a', is_anonymous: true } : options.user;
  const rows = {
    profiles: [{ id: 'own', end_user_auth_id: 'learner-a', caregiver_id: 'carer' }, { id: 'foreign', end_user_auth_id: 'learner-b', caregiver_id: 'carer' }],
    home_services: [{ user_id: 'own', wifi_network_name: 'Sample WiFi', internet_provider: 'Sample ISP', home_notes: 'Router in the study. Close the window.', has_elevator: false, notes: 'Plumber: sample contact', wifi_password: 'LEGACY_CREDENTIAL', internal_token: 'PRIVATE_INTERNAL' }, { user_id: 'foreign', home_notes: 'OTHER_PERSON_HOME' }],
    health_info: [{ user_id: 'own', medications: 'Caregiver saved medicine list', allergies: 'Sample allergy', conditions: 'Sample condition', emergency_contact: 'Old contact note' }, { user_id: 'foreign', allergies: 'OTHER_PERSON_ALLERGY' }],
    healthcare_contacts: [{ user_id: 'own', name: 'Sample doctor', phone: '123', type: 'family_doctor' }],
    emergency_contacts: [{ user_id: 'own', name: 'Sample contact', relationship: 'Family', phone: '456' }, { user_id: 'foreign', name: 'OTHER_PERSON_CONTACT' }],
  };
  const supabase = {
    auth: { getUser: async () => ({ data: { user }, error: null }), getClaims: async () => ({ data: user ? { claims: { sub: user.id, is_anonymous: user.is_anonymous } } : null, error: null }) },
    from(table) {
      const filters = []; let columns = '';
      const q = {
        select(value) { columns = value; selections.push({ table, columns }); return q; },
        eq(key, value) { filters.push([key, value]); return q; }, order() { return q; },
        maybeSingle: async () => execute(true), then(resolve, reject) { return Promise.resolve(execute(false)).then(resolve, reject); },
      };
      function execute(single) {
        reads.push({ table, filters: [...filters] });
        if (table !== 'profiles' && options.dataError) return { data: null, error: { message: 'SECRET_DATABASE_DIAGNOSTIC' } };
        const matched = (options.empty && table !== 'profiles' ? [] : rows[table] || []).filter(row => filters.every(([key, value]) => row[key] === value));
        const projected = matched.map(row => Object.fromEntries(columns.split(',').map(key => key.trim()).filter(key => key in row).map(key => [key, row[key]])));
        return { data: single ? projected[0] || null : projected, error: null };
      }
      return q;
    },
  };
  const authorization = load('lib/companion-authorization.ts', {
    'server-only': {}, '@/lib/supabase/server': { createServerSupabaseClient: async () => supabase },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient() { throw new Error('No privileged read is allowed'); } },
    '@/lib/caregiver-approval': { isApprovedCaregiver: async () => options.approved !== false },
  });
  const route = load('app/api/companion/reference-information/route.ts', { '@/lib/companion-authorization': authorization, '@/lib/learner-reference': reference }, { URL, Response });
  const get = query => route.GET(new Request('http://localhost/api/companion/reference-information?' + query));
  return { route, get, reads, selections, rows };
}

test('mapped learner reads only their health/home information with explicit fields and no shared caching', async () => {
  for (const section of ['home', 'health']) {
    const f = fixture(), response = await f.get('section=' + section), body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store'); assert.equal(response.headers.get('vary'), 'Cookie');
    assert.ok(body.groups.length > 0);
    assert.ok(!JSON.stringify(body).includes('OTHER_PERSON'));
    assert.ok(!JSON.stringify(body).includes('LEGACY_CREDENTIAL'));
    assert.ok(!JSON.stringify(body).includes('PRIVATE_INTERNAL'));
    for (const read of f.reads.filter(read => read.table !== 'profiles')) assert.ok(read.filters.some(([key, value]) => key === 'user_id' && value === 'own'));
    for (const selection of f.selections) assert.ok(!selection.columns.includes('*') && !selection.columns.includes('wifi_password'));
    if (section === 'home') {
      assert.ok(JSON.stringify(body).includes('Router in the study'));
      assert.ok(JSON.stringify(body).includes('Sample WiFi'));
      assert.ok(!f.reads.some(read => read.table === 'health_info'));
      f.rows.home_services[0].home_notes = 'Updated caregiver instructions';
      const refreshed = await (await f.get('section=home')).json();
      assert.ok(JSON.stringify(refreshed).includes('Updated caregiver instructions'));
    } else {
      assert.ok(JSON.stringify(body).includes('Caregiver saved medicine list'));
      assert.ok(JSON.stringify(body).includes('Sample allergy'));
      assert.ok(JSON.stringify(body).includes('Sample contact'));
      assert.ok(!f.reads.some(read => read.table === 'home_services'));
    }
  }
});

test('unsigned, unpaired, caregiver and unapproved caregiver sessions cannot use learner reference reads', async () => {
  for (const options of [{ user: null }, { user: { id: 'unpaired', is_anonymous: true } }, { user: { id: 'carer', is_anonymous: false } }, { user: { id: 'carer', is_anonymous: false }, approved: false }]) {
    const f = fixture(options), response = await f.get('section=home');
    assert.ok([401, 403].includes(response.status));
    assert.ok(!f.reads.some(read => read.table !== 'profiles'));
    assert.ok(!(await response.text()).includes('Router'));
  }
});

test('client profile IDs and malformed sections cannot change the authorized profile', async () => {
  for (const query of ['section=home&profileId=foreign', 'section=home&profileId=own', 'section=home&section=health', 'section=other', 'profileId=foreign', 'section=home&path=secret']) {
    const f = fixture(), response = await f.get(query);
    assert.equal(response.status, 400); assert.ok(!f.reads.some(read => read.table !== 'profiles'));
  }
  assert.equal(fixture().route.POST, undefined); assert.equal(fixture().route.PATCH, undefined);
});

test('missing information is represented as not recorded, and database errors disclose no raw details', async () => {
  const empty = await (await fixture({ empty: true }).get('section=health')).json();
  assert.ok(empty.groups.every(group => group.entries.length === 0));
  assert.equal((await (await fixture({ empty: true }).get('section=home')).json()).groups.length, 0);
  const error = await fixture({ dataError: true }).get('section=health');
  assert.equal(error.status, 503); assert.ok(!(await error.text()).includes('SECRET_DATABASE_DIAGNOSTIC'));
});

test('home reference projection ignores credentials and preserves notes only as display data', () => {
  const groups = reference.buildHomeReference({ home_notes: '<script>household text</script>', wifi_password: 'DO_NOT_DISPLAY', other_secret: 'DO_NOT_DISPLAY' });
  const text = JSON.stringify(groups); assert.ok(text.includes('<script>')); assert.ok(!text.includes('DO_NOT_DISPLAY'));
  assert.equal(reference.referenceLabel('instructions', 'en'), 'Household instructions and router location');
  assert.notEqual(reference.referenceLabel('instructions', 'my'), 'instructions');
});

function clientFixture(fail = false) {
  const states = [], effects = [], calls = []; let cursor = 0;
  const react = { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; }, useEffect(fn) { effects.push(fn); } };
  const view = load('app/assistant/reference-information.tsx', { react, 'react/jsx-runtime': jsx, '@/app/ui/states/state-views': { Skeleton: 'skeleton' }, 'next/link': { default: 'a' }, '@/app/ui/portal/line-art': new Proxy({}, { get: () => () => null }), '@/lib/learner-copy': copy, '@/lib/learner-reference': reference }, {
    AbortController, setTimeout, clearTimeout,
    fetch: async (url, options) => { calls.push({ url, options }); return fail ? Response.json({ error: 'Unavailable' }, { status: 503 }) : Response.json({ groups: reference.buildHomeReference({ home_notes: '<script>read only</script>' }) }); },
  });
  const render = () => { cursor = 0; return view.default({ kind: 'home', language: 'English' }); };
  return { states, effects, calls, render };
}

test('reference screen fetches on demand with no-store and displays escaped text without chat submission', async () => {
  const f = clientFixture(); f.render(); assert.equal(f.calls.length, 0);
  const cleanup = f.effects[0](); await new Promise(resolve => setTimeout(resolve, 0));
  const html = renderToStaticMarkup(f.render());
  assert.equal(f.calls.length, 1); assert.ok(f.calls[0].url.includes('section=home'));
  assert.equal(f.calls[0].options.cache, 'no-store'); assert.equal(f.calls[0].options.credentials, 'same-origin');
  assert.ok(!html.includes('<script>')); assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Information saved by your caregiver')); assert.ok(!f.calls.some(call => call.options.method === 'POST'));
  cleanup(); assert.equal(f.calls[0].options.signal.aborted, true);
});

test('failed reference read shows a retry rather than inventing saved information', async () => {
  const f = clientFixture(true); f.render(); const cleanup = f.effects[0](); await new Promise(resolve => setTimeout(resolve, 0));
  const html = renderToStaticMarkup(f.render()); assert.ok(html.includes('Try again')); assert.ok(html.includes('We could not load'));
  assert.ok(!html.includes('Router')); cleanup();
});
