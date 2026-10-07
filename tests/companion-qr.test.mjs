import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeSVG } from 'qrcode.react';
const pairingId = 'A'.repeat(43);
const origin = 'https://companion.example';
const jsx = (type, props, key) => ({ type, props, key });
const runtime = { jsx, jsxs: jsx, Fragment: 'fragment' };
function load(file, deps, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name], URL, Response, Error, ...extra });
  return exports;
}
function elements(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(elements)] : []; }
function accessFixture() {
  const states = [], calls = [], copied = []; let index = 0, effect; let target = null;
  const react = { useState: initial => { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; }, useEffect: fn => { effect = fn; } };
  const component = load('app/dashboard/companion-access-section.tsx', { react, 'react/jsx-runtime': runtime, './companion-pairing-qr': { default: 'pairing-qr' } }, {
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
function qrFixture({ fail = false } = {}) {
  const errors = [], downloads = [], revoked = []; let blob;
  const image = { setAttribute: (name, value) => { assert.equal(name, 'xmlns'); assert.equal(value, 'http://www.w3.org/2000/svg'); } };
  const component = load('app/dashboard/companion-pairing-qr.tsx', { react: { useRef: () => ({ current: { cloneNode: () => image } }), useState: () => ['', value => errors.push(value)] }, 'react/jsx-runtime': runtime, 'qrcode.react': { QRCodeSVG } }, {
    Blob, XMLSerializer: class { serializeToString(node) { assert.equal(node, image); return '<svg>same rendered QR</svg>'; } },
    URL: { createObjectURL: value => { blob = value; return 'blob:local-qr'; }, revokeObjectURL: url => revoked.push(url) },
    document: { createElement: () => { const link = { click() { if (fail) throw new Error('internal failure'); downloads.push({ href: this.href, filename: this.download }); }, remove() {} }; return link; }, body: { appendChild() {} } }, setTimeout: fn => fn(),
  });
  const nodes = elements(component.default({ pairingUrl: origin + '/companion/' + pairingId, disabled: false }));
  return { nodes, downloads, errors, revoked, blob: () => blob };
}
test('local high-contrast SVG receives only pairing URL with a four-module quiet zone', () => {
  const f = qrFixture(); const qr = f.nodes.find(n => n.type === QRCodeSVG);
  assert.equal(qr.props.value, origin + '/companion/' + pairingId); assert.equal(qr.props.size, 288); assert.equal(qr.props.marginSize, 4); assert.equal(qr.props.level, 'Q');
  assert.equal(qr.props.bgColor, '#ffffff'); assert.equal(qr.props.fgColor, '#000000'); assert.equal(qr.props.imageSettings, undefined);
  const svg = renderToStaticMarkup(React.createElement(QRCodeSVG, qr.props)); assert.ok(svg.includes('<svg')); assert.ok(svg.includes('<path'));
  const changed = renderToStaticMarkup(React.createElement(QRCodeSVG, { ...qr.props, value: origin + '/companion/' + 'B'.repeat(42) + 'A' })); assert.notEqual(svg, changed);
});
test('download exports the displayed SVG locally with a neutral filename and cleans up its blob URL', async () => {
  const f = qrFixture(); f.nodes.find(n => n.type === 'button').props.onClick();
  assert.deepEqual(f.downloads, [{ href: 'blob:local-qr', filename: 'care-companion-qr.svg' }]); assert.equal(f.blob().type, 'image/svg+xml;charset=utf-8'); assert.equal(await f.blob().text(), '<svg>same rendered QR</svg>'); assert.deepEqual(f.revoked, ['blob:local-qr']);
  const g = qrFixture({ fail: true }); g.nodes.find(n => n.type === 'button').props.onClick(); assert.equal(g.errors.at(-1), 'Could not download the QR code. Please try again.'); assert.deepEqual(g.revoked, ['blob:local-qr']);
});

test('caregiver API keeps profile isolation and exposes only active pairing identifier, with no browser table access added', async () => {
  for (const identity of ['owner', 'other-caregiver', 'anonymous', null]) {
    const events = []; const filters = [];
    const route = load('app/api/profiles/[profileId]/companion-access/route.ts', {
      '@/lib/companion-access-pin': {},
      '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: identity ? { id: identity, is_anonymous: identity === 'anonymous' } : null }, error: null }) }, from: () => ({ select: () => ({ eq: (field, value) => { filters.push([field, value]); return { eq: (field, value) => { filters.push([field, value]); return { maybeSingle: async () => ({ data: identity === 'owner' ? { id: 'owned-profile' } : null, error: null }) }; } }; } }) }) }) },
      '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => { events.push('admin'); return { from: () => ({ select: column => { assert.equal(column, 'pairing_id'); return { eq: (field, value) => { assert.equal(field, 'profile_id'); assert.equal(value, 'owned-profile'); return { maybeSingle: async () => ({ data: { pairing_id: pairingId }, error: null }) }; } }; } }) }; } },
    });
    const response = await route.GET(new Request(origin), { params: Promise.resolve({ profileId: 'owned-profile' }) });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (identity === 'owner') { assert.equal(response.status, 200); assert.deepEqual(await response.json(), { hasAccessCode: true, pairingId }); assert.deepEqual(filters, [['id', 'owned-profile'], ['caregiver_id', 'owner']]); }
    else { assert.ok(!response.ok); assert.deepEqual(events, []); }
  }
});
