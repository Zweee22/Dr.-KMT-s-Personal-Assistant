import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule, nodes as walk } from './helpers/astryx-fakes.mjs';
const pairingId = 'A'.repeat(43);
const origin = 'https://companion.example';
const jsx = (type, props, key) => ({ type, props, key });
const runtime = { jsx, jsxs: jsx, Fragment: 'fragment' };
function load(file, deps, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? uiDeps[name] ?? astryxModule(name), URL, Response, Error, process: { env: {} }, ...extra });
  return exports;
}
const elements = walk;
const productionOrigin = load('lib/production-origin.ts', {});
function accessFixture() {
  const states = [], calls = [], copied = []; let index = 0, effect; let target = null;
  const react = { useState: initial => { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; }, useEffect: fn => { effect = fn; } };
  const component = load('app/dashboard/companion-access-section.tsx', { react, 'react/jsx-runtime': runtime, './companion-pairing-qr': { default: 'pairing-qr' }, '@/lib/production-origin': productionOrigin }, {
    window: { location: { origin } }, navigator: { clipboard: { writeText: async value => copied.push(value) } },
    fetch: async (url, options) => { calls.push({ url, options });
      if (options?.method === 'POST') { target ??= pairingId; return Response.json({ ok: true }); }
      if (options?.method === 'DELETE') { target = null; return Response.json({ ok: true }); }
      return Response.json({ hasAccessCode: Boolean(target), pairingId: target });
    },
  });
  const render = () => { index = 0; return elements(component.default({ profileId: 'owned-profile' })); };
  return { render, copied, calls, start: async () => { render(); effect(); await new Promise(resolve => setTimeout(resolve, 0)); }, pins: () => { states[6] = states[7] = '0123'; }, replace: () => { target = 'B'.repeat(42) + 'A'; } };
}
test('access lifecycle uses one identical URL for QR, visible link and clipboard; PIN preserves it and reissue changes it', async () => {
  const f = accessFixture(); await f.start(); assert.equal(f.render().some(n => n.type === 'pairing-qr'), false);
  f.pins(); await f.render().find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  let nodes = f.render(); const qr = nodes.find(n => n.type === 'pairing-qr'); const url = origin + '/companion/' + pairingId;
  assert.equal(qr.props.pairingUrl, url); assert.equal(nodes.find(n => n.type === 'input' && n.props.readOnly).props.value, url); assert.deepEqual(Object.keys(qr.props).sort(), ['disabled', 'pairingUrl']);
  nodes.find(n => n.type === 'button' && n.props.children === 'Copy link').props.onClick(); await new Promise(resolve => setTimeout(resolve, 0)); assert.deepEqual(f.copied, [url]);
  f.pins(); await f.render().find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); assert.equal(f.render().find(n => n.type === 'pairing-qr').props.pairingUrl, url);
  f.render().find(n => n.type === 'button' && n.props.children === 'Revoke access').props.onClick();
  f.render().find(n => n.type === 'button' && n.props.children === 'Revoke access').props.onClick(); await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(f.render().some(n => n.type === 'pairing-qr'), false);
  f.replace(); f.pins(); await f.render().find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.notEqual(f.render().find(n => n.type === 'pairing-qr').props.pairingUrl, url);
  assert.ok(f.calls.filter(c => !c.options?.method).every(c => c.options.cache === 'no-store'));
});
function qrFixture({ fail = false, emptyBlob = false } = {}) {
  const errors = [], downloads = [], revoked = [], draws = []; let blob;
  const source = {}; const context = { drawImage: (...args) => draws.push(args) };
  const image = { getContext: () => context, toBlob: (callback, type) => callback(emptyBlob ? null : new Blob(['png'], { type })) };
  const component = load('app/dashboard/companion-pairing-qr.tsx', { react: { useRef: () => ({ current: source }), useState: () => ['', value => errors.push(value)] }, 'react/jsx-runtime': runtime, 'qrcode.react': { QRCodeSVG, QRCodeCanvas } }, {
    URL: { createObjectURL: value => { blob = value; return 'blob:local-qr'; }, revokeObjectURL: url => revoked.push(url) },
    document: { createElement: tag => tag === 'canvas' ? image : { click() { if (fail) throw new Error('internal failure'); downloads.push({ href: this.href, filename: this.download }); }, remove() {} }, body: { appendChild() {} } }, setTimeout: fn => fn(),
  });
  const nodes = elements(component.default({ pairingUrl: origin + '/companion/' + pairingId, disabled: false }));
  return { nodes, downloads, errors, revoked, draws, image, context, source, blob: () => blob };
}
test('local high-contrast SVG receives only pairing URL with a four-module quiet zone', () => {
  const f = qrFixture(); const qr = f.nodes.find(n => n.type === QRCodeSVG);
  assert.equal(qr.props.value, origin + '/companion/' + pairingId); assert.equal(qr.props.size, 288); assert.equal(qr.props.marginSize, 4); assert.equal(qr.props.level, 'Q');
  assert.equal(qr.props.bgColor, '#ffffff'); assert.equal(qr.props.fgColor, '#000000'); assert.equal(qr.props.imageSettings, undefined);
  const svg = renderToStaticMarkup(React.createElement(QRCodeSVG, qr.props)); assert.ok(svg.includes('<svg')); assert.ok(svg.includes('<path'));
  const changed = renderToStaticMarkup(React.createElement(QRCodeSVG, { ...qr.props, value: origin + '/companion/' + 'B'.repeat(42) + 'A' })); assert.notEqual(svg, changed);
});
test('PNG export uses the same URL, exact 1024 pixel dimensions and neutral filename, cleaning up on failure', async () => {
  const f = qrFixture();
  const canvas = f.nodes.find(n => n.type === QRCodeCanvas);
  const svg = f.nodes.find(n => n.type === QRCodeSVG);
  for (const key of ['value', 'level', 'marginSize', 'bgColor', 'fgColor']) assert.equal(canvas.props[key], svg.props[key]);
  assert.equal(canvas.props.size, 1024);
  f.nodes.find(n => n.type === 'button').props.onClick(); await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(f.downloads, [{ href: 'blob:local-qr', filename: 'care-companion-qr.png' }]);
  assert.equal(f.blob().type, 'image/png'); assert.equal(f.image.width, 1024); assert.equal(f.image.height, 1024);
  assert.deepEqual(f.draws, [[f.source, 0, 0, 1024, 1024]]); assert.equal(f.context.imageSmoothingEnabled, false);
  assert.deepEqual(f.revoked, ['blob:local-qr']);
  for (const options of [{ fail: true }, { emptyBlob: true }]) {
    const g = qrFixture(options); g.nodes.find(n => n.type === 'button').props.onClick(); await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(g.errors.at(-1), 'Could not download the QR code. Please try again.');
    assert.deepEqual(g.revoked, options.fail ? ['blob:local-qr'] : []);
  }
});

test('caregiver API keeps profile isolation and exposes only active pairing identifier, with no browser table access added', async () => {
  for (const identity of ['owner', 'other-caregiver', 'anonymous', null]) {
    const events = []; const filters = [];
    const route = load('app/api/profiles/[profileId]/companion-access/route.ts', {
      '@/lib/caregiver-approval': { isApprovedCaregiver: async () => true },
      '@/lib/companion-access-pin': {},
      '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: identity ? { id: identity, is_anonymous: identity === 'anonymous' } : null }, error: null }) }, from: () => ({ select: () => ({ eq: (field, value) => { filters.push([field, value]); return { eq: (field, value) => { filters.push([field, value]); return { maybeSingle: async () => ({ data: identity === 'owner' ? { id: 'owned-profile' } : null, error: null }) }; } }; } }) }) }) },
      '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => { events.push('admin'); return { from: () => ({ select: column => { assert.equal(column, 'pairing_id'); return { eq: (field, value) => { assert.equal(field, 'profile_id'); assert.equal(value, 'owned-profile'); return { maybeSingle: async () => ({ data: { pairing_id: pairingId }, error: null }) }; } }; } }) }; } },
    });
    const response = await route.GET(new Request(origin), { params: Promise.resolve({ profileId: 'owned-profile' }) });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (identity === 'owner') { assert.equal(response.status, 200); assert.deepEqual(await response.json(), { hasAccessCode: true, pairingId, pairingOrigin: null }); assert.deepEqual(filters, [['id', 'owned-profile'], ['caregiver_id', 'owner']]); }
    else { assert.ok(!response.ok); assert.deepEqual(events, []); }
  }
});

test('production access response selects canonical origin; preview and development do not', async () => {
  for (const environment of ['production', 'preview', 'development', undefined]) {
    const chain = { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { pairing_id: pairingId } }) };
    const route = load('app/api/profiles/[profileId]/companion-access/route.ts', {
      '@/lib/caregiver-approval': { isApprovedCaregiver: async () => true },
      '@/lib/companion-access-pin': {},
      '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner', is_anonymous: false } } }) }, from: () => ({ ...chain, maybeSingle: async () => ({ data: { id: 'owned-profile' } }) }) }) },
      '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ from: () => chain }) },
      '@/lib/production-origin': productionOrigin,
    }, { process: { env: { VERCEL_ENV: environment } } });
    const result = await (await route.GET(new Request('https://preview.example'), { params: Promise.resolve({ profileId: 'owned-profile' }) })).json();
    assert.equal(result.pairingOrigin, environment === 'production' ? 'https://slow-tech.net' : null);
  }
});

test('old Vercel address permanently redirects to slow-tech.net, and only that exact host', async () => {
  const config = load('next.config.ts', { './lib/production-origin': productionOrigin }).default;
  const rules = await config.redirects();
  assert.equal(rules.length, 1);
  assert.equal(JSON.stringify(rules[0]), JSON.stringify({ source: '/:path*', has: [{ type: 'host', value: 'dr-kmt-s-personal-assistant.vercel.app' }], destination: 'https://slow-tech.net/:path*', permanent: true }));
});
