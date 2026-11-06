import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? ({ react: React, 'react/jsx-runtime': jsx }[name]), Buffer, Response, Request, URL, AbortSignal, AbortController, setTimeout, clearTimeout, requestAnimationFrame: fn => fn(), ...extra });
  return exports;
}
const visuals = load('lib/explore-visuals.ts');
const matching = load('lib/explore-visual-matching.ts', { 'server-only': {}, './explore-visuals': visuals });
const guide = load('lib/explore.ts', { './explore-visuals': visuals });
const copy = load('lib/learner-copy.ts');
const exploreCopy = load('lib/explore-copy.ts', { './learner-copy': copy });
const sourceModule = load('lib/explore-sources.ts', { 'server-only': {} });
const input = { task: 'How do I use Google Maps?', device: 'iphone', country: '', clarification: '' };
const content = { kind: 'guide', title: 'Find a route', notice: 'Labels may vary.', question: '', steps: [
  { heading: 'Open Maps', instruction: 'Open Google Maps on your phone.', sourceIds: ['maps-iphone'] },
  { heading: 'Find a place', instruction: 'Search for the place you want to visit.', sourceIds: ['maps-iphone'] },
] };
const evidence = { id: 'maps-iphone', label: 'Google Maps Help — Directions on iPhone', url: sourceModule.exploreResources[0].url, checkedAt: '2026-11-04T10:00:00Z', text: 'Directions: open Google Maps and search for your destination.' };
const result = { ...content, sources: [evidence] };

test('guide boundary rejects invalid structure, invented source IDs, executable markup and model URLs', () => {
  assert.ok(guide.parseGuide(content, ['maps-iphone']));
  for (const bad of [null, { ...content, steps: [] }, { ...content, kind: 'clarification' }, { ...content, title: '<img src=x>' }, { ...content, notice: 'Visit https://fake.test' }, { ...content, steps: [{ ...content.steps[0], sourceIds: ['made-up'] }] }, { ...content, steps: Array(11).fill(content.steps[0]) }]) assert.equal(guide.parseGuide(bad, ['maps-iphone']), null);
  assert.ok(guide.parseGuide({ kind: 'clarification', title: 'Your phone', notice: '', question: 'Which phone are you using?', steps: [] }));
  assert.equal(guide.parseExploreRequest({ ...input, task: ' ' }), null);
  assert.equal(guide.parseExploreRequest({ ...input, task: 'a'.repeat(1001) }), null);
});

test('source retrieval uses fixed device-specific URLs and withholds failures or irrelevant content', async () => {
  const seen = [];
  const good = async (url, options) => { seen.push({ url, options }); return new Response('<main><h1>Get directions</h1><script>private()</script><p>iPhone destination Directions</p></main>', { headers: { 'content-type': 'text/html' } }); };
  const sources = await sourceModule.retrieveExploreSources(input, new AbortController().signal, good);
  assert.equal(sources.length, 1); assert.equal(seen[0].url, evidence.url); assert.equal(seen[0].options.redirect, 'error');
  assert.ok(!sources[0].text.includes('private()'));
  for (const fetcher of [async () => { throw new Error('redirect'); }, async () => new Response('Get directions iPhone', { status: 503 }), async () => new Response('<h1>Consent required</h1>', { headers: { 'content-type': 'text/html' } }), async () => new Response('x'.repeat(2_500_001), { headers: { 'content-type': 'text/html' } })]) {
    assert.equal((await sourceModule.retrieveExploreSources(input, new AbortController().signal, fetcher)).length, 0);
  }
  assert.equal(sourceModule.sourceCandidates({ ...input, task: 'https://127.0.0.1/secrets' }).length, 0);
  assert.equal(sourceModule.sourceCandidates({ ...input, device: 'unknown' }).length, 0);
  assert.equal(sourceModule.sourceCandidates({ ...input, task: 'ဝိုင်ဖိုင် ချိတ်မယ်', device: 'android' })[0].id, 'wifi-android');
});

function endpoint(options = {}) {
  const calls = [], events = [];
  const route = load('app/api/companion/explore/route.ts', {
    '@/lib/explore-saved-server': { issueSavedGuide: () => ({ snapshot: { language: 'en' }, signature: 'test' }) },
    openai: { default: class { responses = { create: async (args) => { events.push('model'); calls.push(args); if (options.modelError) throw new Error('PRIVATE'); return options.response ?? { status: 'completed', output_text: JSON.stringify(options.content ?? content) }; } }; } },
    '@/lib/companion-authorization': { resolveCompanionAccess: async () => { events.push('auth'); return options.access ?? { ok: true, mode: 'end-user', profile: { id: 'owned', language: options.language, notes: 'PRIVATE' }, user: { id: 'learner' } }; } },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => options.origin !== false },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name, params) => { events.push('admit'); assert.equal(name, 'admit_companion_ai_message'); assert.equal(params.p_profile_id, 'owned'); return { data: options.admit ?? true, error: options.admissionError }; } }) },
    '@/lib/learner-copy': copy, '@/lib/explore': guide, '@/lib/explore-visual-matching': matching,
    '@/lib/explore-sources': { retrieveExploreSources: async (args) => { events.push('sources'); options.inspectInput?.(args); return options.sources ?? [evidence]; } },
  }, { process: { env: { OPENAI_API_KEY: 'test' } } });
  return { calls, events, post: (body = input) => route.POST(new Request('http://localhost/api/companion/explore', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost' }, body: typeof body === 'string' ? body : JSON.stringify(body) })) };
}

test('endpoint fails closed before AI work for origin, access, input and budget failures', async () => {
  for (const [options, status] of [[{ origin: false }, 403], [{ access: { ok: false } }, 403], [{ access: { ok: true, mode: 'caregiver' } }, 403], [{ admit: false }, 429], [{ admissionError: {} }, 503]]) {
    const f = endpoint(options), response = await f.post(); assert.equal(response.status, status); assert.equal(f.calls.length, 0);
  }
  for (const body of ['{', { ...input, task: '' }, 'x'.repeat(16001)]) {
    const f = endpoint(); assert.ok([400, 413].includes((await f.post(body)).status)); assert.equal(f.events.includes('admit'), false);
  }
});

test('endpoint uses strict structured output, preferred language, private-data exclusion and server-owned links', async () => {
  const f = endpoint({ language: 'Burmese' }); const response = await f.post(); const body = await response.json();
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(f.events, ['auth', 'admit', 'sources', 'model']);
  assert.equal(f.calls[0].text.format.strict, true); assert.equal(f.calls[0].store, false); assert.ok(f.calls[0].instructions.includes('Burmese'));
  assert.ok(!JSON.stringify(f.calls).includes('PRIVATE')); assert.equal(body.sources[0].url, evidence.url); assert.equal(body.sources[0].text, undefined);
  let selected;
  await endpoint({ inspectInput: value => { selected = value.device; } }).post({ ...input, device: 'unknown', clarification: 'I use an iPhone' });
  assert.equal(selected, 'iphone');
  for (const options of [{ modelError: true }, { response: { status: 'incomplete', output_text: '{}' } }, { response: { status: 'completed', output_text: 'not-json' } }, { content: { ...content, notice: 'https://made-up.test' } }]) assert.ok((await endpoint(options).post()).status >= 500);
});

test('text-only guides and essential clarification work without fabricated sources', async () => {
  const f = endpoint({ sources: [], content: { ...content, steps: content.steps.map(step => ({ ...step, sourceIds: [] })) } });
  const response = await f.post({ ...input, task: 'How do I prepare a shopping list?' });
  assert.equal(response.status, 200); assert.deepEqual((await response.json()).sources, []);
  const clarification = { kind: 'clarification', title: 'Book a Grab', notice: '', question: 'Which country or city?', steps: [] };
  assert.equal((await (await endpoint({ content: clarification }).post()).json()).kind, 'clarification');
  assert.equal((await endpoint({ sources: [] }).post()).status, 502); // Cannot cite missing evidence.
});

function nodes(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : []; }
function ui({ language, replies = [result] } = {}) {
  const states = [], refs = [], effects = [], requests = [], help = []; let s = 0, r = 0;
  const react = { useState(value) { const i = s++; if (!(i in states)) states[i] = value; return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }]; }, useRef(value) { return refs[r++] ??= { current: value }; }, useEffect(fn) { effects.push(fn); } };
  const Component = load('app/assistant/explore.tsx', { '@/lib/explore-session': { clearActiveGuide() {}, readActiveGuide() { return null; }, writeActiveGuide() {} }, react, './step-listen': { default: 'step-listen' }, './explore-visual': { default: 'explore-visual' }, '@/lib/explore-visuals': visuals, './voice-input': { default: 'voice' }, '@/lib/explore-copy': exploreCopy, '@/lib/learner-copy': copy, '@/lib/explore': guide }, {
    fetch: async (url, options) => { requests.push({ url, options }); const reply = replies.shift(); const next = typeof reply === "function" ? await reply() : reply; if (next instanceof Error) throw next; return next instanceof Response ? next : Response.json(next); },
  }).default;
  const render = (active = true) => { s = r = 0; effects.length = 0; return nodes(Component({ active, language, onHelp: (...args) => help.push(args) })); };
  return { render, requests, help, states, effects };
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const button = (tree, label) => tree.find(node => node.type === 'button' && node.props.children === label);
function submitSuggested(f, label) { button(f.render(), label).props.onClick(); f.render().find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); }

test('typed and suggested tasks generate the same step reader, navigation, help and completion', async () => {
  const f = ui(); let tree = f.render();
  assert.equal(f.requests.length, 0);
  tree.find(node => node.props.id === 'explore-task').props.onChange({ target: { value: 'How do I find a hospital on Maps?' } });
  tree = f.render(); tree.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await tick();
  assert.equal(JSON.parse(f.requests[0].options.body).task, 'How do I find a hospital on Maps?');
  tree = f.render(); assert.ok(tree.some(node => node.props.children === 'Open Maps'));
  assert.equal(button(tree, 'Previous').props.disabled, true);
  button(tree, 'Next Step').props.onClick(); tree = f.render();
  button(tree, 'End of Guide').props.onClick(); tree = f.render(); assert.ok(tree.some(node => node.props.children === exploreCopy.getExploreCopy().end));
  button(tree, 'Review the Last Step').props.onClick(); assert.ok(f.render().some(node => node.props.children === 'Find a place'));
  for (const [label, task] of [['Use Google Maps', 'How do I use Google Maps?'], ['Book a Grab Taxi', 'How do I book a Grab taxi?'], ['Connect to Wi-Fi', 'How do I connect to Wi-Fi?']]) {
    const example = ui(); submitSuggested(example, label); await tick(); assert.equal(JSON.parse(example.requests[0].options.body).task, task);
  }
});

test('clarification retains original task and previous answers; failures retain input and can retry', async () => {
  const clarification = { kind: 'clarification', title: 'Your phone', notice: '', question: 'Are you using an iPhone or Android?', steps: [], sources: [] };
  const second = { ...clarification, question: 'Which city?' };
  const f = ui({ replies: [clarification, second, result] }); submitSuggested(f, 'Book a Grab Taxi'); await tick();
  let tree = f.render(); tree.find(node => node.props.id === 'explore-answer').props.onChange({ target: { value: 'iPhone' } });
  tree = f.render(); tree.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await tick();
  tree = f.render(); tree.find(node => node.props.id === 'explore-answer').props.onChange({ target: { value: 'Bangkok' } });
  tree = f.render(); tree.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await tick();
  const sent = JSON.parse(f.requests[2].options.body); assert.equal(sent.task, 'How do I book a Grab taxi?'); assert.ok(sent.clarification.includes('iPhone')); assert.ok(sent.clarification.includes('Bangkok')); assert.ok(!sent.clarification.includes('Android')); // Prompt alternatives must not masquerade as learner device answers.
  const error = ui({ replies: [new Error('Offline'), result] }); submitSuggested(error, 'Use Google Maps'); await tick();
  tree = error.render(); assert.ok(tree.some(node => node.props.role === 'alert')); assert.equal(tree.find(node => node.props.id === 'explore-task').props.value, 'How do I use Google Maps?');
  button(tree, 'Try again').props.onClick(); await tick(); assert.ok(error.render().some(node => node.props.children === 'Open Maps'));
});

test('English/Burmese render accessible controls, text-only fallback and review-before-send voice', async () => {
  for (const language of ['English', 'Burmese']) {
    const c = exploreCopy.getExploreCopy(language), f = ui({ language, replies: [{ ...content, steps: content.steps.map(step => ({ ...step, sourceIds: [] })), sources: [] }] });
    const tree = f.render(); const voice = tree.find(node => node.type === 'voice'); voice.props.onTranscript('A spoken task');
    assert.equal(f.requests.length, 0); assert.equal(f.render().find(node => node.props.id === 'explore-task').props.value, 'A spoken task');
    f.render().find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await tick();
    const html = renderToStaticMarkup(React.createElement('div', null, f.render()[0]));
    assert.ok(html.includes(c.briefUnchecked)); assert.ok(!html.includes('<img'));  assert.ok(html.includes('aria-labelledby="current-step-heading"'));
  }
});


test('cancellation and leaving Explore discard late responses and allow a fresh request', async () => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const f = ui({ replies: [() => pending, result] });
  submitSuggested(f, 'Use Google Maps');
  submitSuggested(f, 'Use Google Maps');
  assert.equal(f.requests.length, 1);
  button(f.render(), 'Cancel').props.onClick();
  assert.equal(f.requests[0].options.signal.aborted, true);
  submitSuggested(f, 'Connect to Wi-Fi'); await tick();
  assert.ok(f.render().some(node => node.props.children === 'Open Maps'));
  release({ ...result, title: 'Stale result' }); await tick();
  assert.ok(!f.render().some(node => node.props.children === 'Stale result'));

  let finish;
  const second = ui({ replies: [() => new Promise(resolve => { finish = resolve; })] });
  submitSuggested(second, 'Use Google Maps');
  second.render(false); second.effects[0]();
  assert.equal(second.requests[0].options.signal.aborted, true);
  finish(result); await tick();
  assert.ok(second.render().some(node => node.props.id === 'explore-task'));
  assert.equal(button(second.render(), 'Use Google Maps').props.disabled, false);
});

test('original local illustration library has five described, static SVGs without remote content', () => {
  assert.equal(visuals.exploreVisuals.filter(asset => asset.category === "action").length, 5);
  assert.deepEqual([...visuals.exploreVisuals.filter(asset => asset.category === "action").map(asset => asset.action)].sort(), ['go-back', 'search', 'swipe', 'tap', 'type']);
  for (const asset of visuals.exploreVisuals.filter(asset => asset.category === "action")) {
    const svg = fs.readFileSync(`public${asset.path}`, 'utf8');
    assert.ok(svg.includes('viewBox="0 0 320 180"')); assert.ok(svg.includes('<title>'));
    assert.ok(!/<script|<image|<foreignObject|<animate|href=|onload=/i.test(svg));
    assert.ok(asset.description.en.length > 20); assert.ok(/[က-အ]/u.test(asset.description.my));
    assert.equal(asset.kind, 'illustration'); assert.equal(asset.permission, 'established');
    assert.equal(visuals.getExploreVisual('https://fake.test/image'), null);
  }
});

test('semantic actions match independently of step order or language, with text-only unknown actions', () => {
  const context = { application: 'google-maps', device: 'iphone' }, now = new Date('2026-11-04');
  for (const action of ['tap', 'swipe', 'type', 'search', 'go-back']) {
    assert.equal(matching.matchExploreVisual(action, context, undefined, now), `action-${action}-v1`);
    assert.equal(matching.matchExploreVisual(action, { ...context, device: 'android' }, undefined, now), `action-${action}-v1`);
  }
  assert.equal(matching.matchExploreVisual('none', context, undefined, now), null);
  const reordered = ['search', 'none', 'tap'].map(action => matching.matchExploreVisual(action, context, undefined, now));
  assert.deepEqual([...reordered], ['action-search-v1', null, 'action-tap-v1']);
  assert.equal(guide.parseGuide({ ...content, steps: [{ ...content.steps[0], action: 'invented-image', application: 'google-maps' }] }, ['maps-iphone']).steps[0].action, 'none');
});

test('matcher withholds withdrawn, pending, stale, wrong-device and unqualified screenshots', () => {
  const original = { ...visuals.exploreVisuals.find(asset => asset.action === 'tap'), id: 'test-screenshot', kind: 'screenshot', application: 'google-maps', device: 'iphone', interfaceLanguage: 'en', appVersion: 'test-version', osVersion: 'test-os' };
  const context = { application: 'google-maps', device: 'iphone', interfaceLanguage: 'en', appVersion: 'test-version', osVersion: 'test-os' }, now = new Date('2026-11-04');
  assert.equal(matching.matchExploreVisual('tap', context, [original], now), original.id);
  for (const patch of [{ status: 'withdrawn' }, { permission: 'pending' }, { reviewDue: '2026-11-03' }, { device: 'android' }, { application: 'grab' }, { interfaceLanguage: 'my' }, { appVersion: null }, { osVersion: null }, { country: 'SG' }, { path: 'https://fake.test/screenshot' }, { path: '/explore-visuals/../private.svg' }, { reuseBasis: '' }]) {
    assert.equal(matching.matchExploreVisual('tap', context, [{ ...original, ...patch }], now), null);
  }
  assert.equal(matching.matchExploreVisual('tap', { application: 'google-maps', device: 'unknown' }, [original], now), null);
  assert.equal(matching.matchExploreVisual('tap', { application: 'google-maps', device: 'iphone' }, [original], now), null);
});

test('Google Maps iPhone endpoint attaches only server-selected IDs, while unmatched actions remain text-only', async () => {
  const response = await endpoint({ content: { ...content, steps: [
    { ...content.steps[0], action: 'none', application: 'google-maps', visualId: 'https://fake.test/icon.svg' },
    { ...content.steps[1], action: 'search', application: 'google-maps', visualId: 'fake-screenshot' },
  ] } }).post();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.steps[0].visualId, null); assert.equal(body.steps[1].visualId, 'action-search-v1');
  assert.ok(!JSON.stringify(body).includes('fake.test'));
});

function visualFixture(id = 'action-search-v1', language = 'English') {
  const effects = [];
  const states = [], refs = []; let s = 0, r = 0;
  const react = {
    useEffect(fn) { effects.push(fn); },
    useState(value) { const i = s++; if (!(i in states)) states[i] = value; return [states[i], next => { states[i] = next; }]; },
    useRef(value) { return refs[r++] ??= { current: value }; },
  };
  const Component = load('app/assistant/explore-visual.tsx', { react, '@/lib/explore-visuals': visuals, '@/lib/learner-copy': copy, '@/lib/explore-copy': exploreCopy }).default;
  return { render(active = true) { s = r = 0; effects.length = 0; return nodes(Component({ id, language, active })); }, refs, effects };
}

test('compact visuals retain localized descriptions without captions, buttons or dialogs', () => {
  for (const language of ['English', 'Burmese']) {
    const tree = visualFixture('action-search-v1', language).render();
    assert.equal(tree.find(node => node.type === 'img').props.alt, visuals.exploreVisuals.find(asset => asset.action === 'search').description[language === 'English' ? 'en' : 'my']);
    assert.ok(!tree.some(node => ['button', 'dialog', 'figcaption'].includes(node.type)));
    assert.ok(tree.some(node => node.props.className === 'explore-visual explore-visual-illustration'));
  }
});

test('missing or unknown images preserve written-step fallback without broken-image loops', () => {
  const f = visualFixture(); f.render().find(node => node.type === 'img').props.onError();
  const tree = f.render(); assert.ok(tree.some(node => node.props.role === 'status')); assert.ok(!tree.some(node => node.type === 'img'));
  assert.equal(visualFixture('untrusted').render().length, 0);
});

test('Explore mobile rules retain touch targets, large instructions and non-overlapping secondary chat', () => {
  const css = fs.readFileSync('app/assistant/parent-chat.css', 'utf8');
  assert.ok(css.includes('.explore-instruction { font-size: 1.375rem'));
  assert.ok(css.includes('min-height: 3.5rem'));
  assert.ok(css.includes('.learning-chat-dock { flex-shrink: 0;'));
  assert.ok(css.includes('[data-learner-view="explore"] .learning-chat-dock button { background: white;'));
  assert.ok(css.includes('.explore-visual-frame { box-sizing: border-box; width: 100%'));
  assert.ok(css.includes('object-fit: contain'));
  assert.ok(css.includes('max-width: 24rem; aspect-ratio: 4 / 3'));
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  const f = ui(), tree = f.render();
  assert.equal(tree.find(node => node.props.id === 'explore-task').props.rows, 2);
  assert.equal(tree.find(node => node.props.id === 'explore-task').props.maxLength, 1000);
});


test('step reader preserves trusted action visuals and Help context, ignoring unknown visual IDs', async () => {
  const f = ui({ replies: [{ ...result, steps: [
    { ...content.steps[0], action: 'tap', application: 'google-maps', visualId: 'untrusted-id' },
    { ...content.steps[1], action: 'search', application: 'google-maps', visualId: 'action-search-v1' },
  ] }] });
  submitSuggested(f, 'Use Google Maps'); await tick();
  let tree = f.render(); assert.equal(tree.find(node => node.type === 'explore-visual').props.id, null);
  button(tree, 'Next Step').props.onClick(); tree = f.render();
  assert.equal(tree.find(node => node.type === 'explore-visual').props.id, 'action-search-v1');
  assert.equal(f.render().find(node => node.type === 'explore-visual').props.id, 'action-search-v1');
});

test('missing and invalid visual metadata is diagnosed without text leakage and degrades gracefully', () => {
  for (const metadata of [{}, { action: 'invented', application: 'google-maps' }, { action: 'tap', application: 'PRIVATE invalid app' }]) {
    const raw = { ...content, steps: [{ ...content.steps[0], ...metadata }] };
    const issues = guide.visualMetadataIssues(raw);
    assert.ok(issues.length); assert.ok(!JSON.stringify(issues).includes('PRIVATE'));
    const parsed = guide.parseGuide(raw, ['maps-iphone']);
    assert.equal(parsed.steps[0].action, 'none'); assert.equal(parsed.steps[0].instruction, content.steps[0].instruction);
  }
  assert.deepEqual([...guide.visualMetadataIssues({ ...content, steps: [{ ...content.steps[0], action: 'search', application: 'google-maps' }] })], []);
  assert.ok(guide.guideSchema.properties.steps.items.required.includes('action'));
  assert.ok(guide.guideSchema.properties.steps.items.required.includes('application'));
});

test('guide keeps safety visible without About or guide Help', async () => {
  const raw = { ...result, notice: 'Version differences and detailed limitations.', steps: [
    { ...content.steps[0], action: 'tap', application: 'google-maps', safetyNote: 'Stop walking before looking at your phone.', visualId: 'action-tap-v1' },
    { ...content.steps[1], action: 'search', application: 'google-maps', safetyNote: '', visualId: 'action-search-v1' },
  ] };
  const f = ui({ replies: [raw] }); submitSuggested(f, 'Use Google Maps'); await tick();
  const tree = f.render();
  assert.ok(!tree.some(node => node.props.className === 'explore-about'));
  assert.ok(!tree.some(node => node.props.children === raw.notice));
  const article = tree.find(node => node.type === 'article'), articleNodes = nodes(article);
  assert.ok(articleNodes.some(node => node.props.children === raw.steps[0].safetyNote));
  assert.ok(!articleNodes.some(node => node.props.children === 'Help with this guide'));
  assert.equal(tree.filter(node => node.type === 'button' && node.props.children === 'Help with this guide').length, 0);
  assert.ok(tree.indexOf(tree.find(node => node.type === 'explore-visual')) < tree.indexOf(tree.find(node => node.props.className === 'explore-instruction')));
  const draft = guide.guideHelpQuestion(raw.title, raw.steps, 1, 'en');
  assert.ok(draft.includes(raw.steps[0].safetyNote)); assert.ok(draft.includes(raw.steps[1].instruction)); assert.ok(draft.includes('Current step: 2'));
});

test('multi-action guidance requests a primary action rather than suppressing visuals', async () => {
  const f = endpoint({ content: { ...content, steps: [{ ...content.steps[1], instruction: 'Tap the search field, type a destination, and select a result.', action: 'search', application: 'google-maps', safetyNote: '' }] } });
  const body = await (await f.post()).json();
  assert.equal(body.steps[0].visualId, 'action-search-v1');
  assert.ok(f.calls[0].instructions.includes('Never use none merely because the step contains multiple actions'));
  assert.ok(!f.calls[0].instructions.includes('uncertain/multiple actions'));
  const parsed = guide.parseGuide({ ...content, steps: [{ ...content.steps[0], action: 'none', application: 'other', safetyNote: '' }] }, ['maps-iphone']);
  assert.equal(parsed.steps[0].action, 'none');
});

test('Explore has a labelled Home icon, retains Previous/Next and offers return to Explore for saved guides', async () => {
  const f = ui(); submitSuggested(f, 'Use Google Maps'); await tick(); const tree = f.render();
  assert.ok(tree.some(node => node.type === 'button' && node.props['aria-label'] === 'Go to Learning Home'));
  assert.ok(button(tree, 'Previous')); assert.ok(button(tree, 'Next Step')); assert.ok(!button(tree, 'Help with this guide'));
  assert.ok(tree.some(node => node.type === 'button' && String(node.props.children).includes('Back to Explore')));
});

test('Listen is mounted only for the active current step and removed for chat/hidden Explore or completion', async () => {
  const f = ui(); submitSuggested(f, 'Use Google Maps'); await tick();
  let tree = f.render(); let audio = tree.find(node => node.type === 'step-listen');
  assert.equal(audio.props.title, content.steps[0].heading); assert.equal(audio.props.instruction, content.steps[0].instruction);
  assert.ok(!f.render(false).some(node => node.type === 'step-listen'));
  button(f.render(), 'Next Step').props.onClick(); tree = f.render(); audio = tree.find(node => node.type === 'step-listen');
  assert.equal(audio.props.title, content.steps[1].heading);
  button(tree, 'End of Guide').props.onClick(); assert.ok(!f.render().some(node => node.type === 'step-listen'));
});

test('guide and completion contain no redundant new-task controls, but starting input and voice remain', async () => {
 const f=ui();let tree=f.render();assert.ok(tree.some(n=>n.props.id==='explore-task'));assert.ok(tree.some(n=>n.type==='voice'));
 submitSuggested(f, 'Use Google Maps');await tick();tree=f.render();
 assert.ok(!button(tree,'Ask About Another Task'));assert.ok(!tree.some(n=>n.props.id==='explore-task'));
 button(tree,'Next Step').props.onClick();tree=f.render();button(tree,'End of Guide').props.onClick();tree=f.render();
 assert.ok(!button(tree,'Ask About Another Task'));assert.ok(button(tree,'Review the Last Step'));
 assert.ok(tree.some(n=>n.props['aria-label']==='Go to Learning Home'));
});

test('starting page has one question, no configuration form, and suggestions before explicit submit', async () => {
 for (const language of ['English','Burmese']) {
  const f=ui({language}), c=exploreCopy.getExploreCopy(language);let tree=f.render();
  const html=renderToStaticMarkup(React.createElement('div',null,tree[0]));
  assert.equal(tree.filter(n=>n.type==='h2').length,1);assert.ok(html.includes(c.heading));
  assert.ok(!html.includes(c.question));assert.ok(!/Phone and location details|ဖုန်းနှင့် နေရာအချက်အလက်/.test(html));
  assert.ok(!tree.some(n=>['select','details'].includes(n.type)));assert.ok(!tree.some(n=>['explore-device','explore-country'].includes(n.props.id)));
  const input=tree.find(n=>n.props.id==='explore-task');assert.equal(input.props['aria-labelledby'],'howto-title');
  for(const label of [c.maps,c.grab,c.wifi]) assert.ok(tree.indexOf(button(tree,label))<tree.indexOf(button(tree,c.show)));
  button(tree,c.maps).props.onClick();tree=f.render();assert.equal(f.requests.length,0);
  assert.equal(tree.find(n=>n.props.id==='explore-task').props.value,'How do I use Google Maps?');assert.equal(button(tree,c.maps).props['aria-pressed'],true);
  tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await tick();
  const body=JSON.parse(f.requests[0].options.body);assert.equal(body.device,'unknown');assert.equal(body.country,'');assert.equal(body.task,'How do I use Google Maps?');
 }
});

test('actual guide component renders no task fields or new-task controls on every step and completion', async () => {
 const f=ui({replies:[{...result,steps:[...content.steps,{heading:'Check your route',instruction:'Review the route.',sourceIds:[]}]}]});
 submitSuggested(f,'Use Google Maps');await tick();
 for(let index=0;index<3;index++) {
  const tree=f.render(),html=renderToStaticMarkup(React.createElement('div',null,tree[0]));
  assert.ok(!tree.some(n=>['input','textarea','form'].includes(n.type)));
  assert.ok(!/Ask About Another Task|explore-task|explore-answer|<textarea|<input/.test(html));
  button(tree,index===2?'End of Guide':'Next Step').props.onClick();
 }
 const tree=f.render(),html=renderToStaticMarkup(React.createElement('div',null,tree[0]));
 assert.ok(html.includes('You have reached the end'));assert.ok(!/Ask About Another Task|<textarea|<input|<form/.test(html));
});


test('manual save is explicit, remains on completion, and reopening starts at step one in saved language', async () => {
  const snapshot = { version: 1, id: '11111111-1111-4111-8111-111111111111', language: 'my', generatedAt: '2026-11-05T00:00:00Z', device: 'iphone', guide: result };
  const saveEnvelope = { snapshot, signature: 'signed' };
  const f = ui({ replies: [{ ...result, saveEnvelope }, { id: snapshot.id }, { ok: true }, { guides: [{ id: snapshot.id, title: "Saved route", language: "my", saved_at: snapshot.generatedAt }] }, { snapshot, saveEnvelope }] });
  submitSuggested(f, 'Use Google Maps'); await tick();
  assert.equal(f.requests.length, 1); // Generation never automatically saves.
  button(f.render(), 'Save guide').props.onClick(); await tick();
  assert.equal(f.requests[1].url, '/api/companion/explore/saved');
  assert.equal(f.requests[1].options.method, 'POST'); assert.ok(button(f.render(), 'Saved — remove'));
  button(f.render(), 'Next Step').props.onClick();
  button(f.render(), 'End of Guide').props.onClick(); assert.ok(button(f.render(), 'Saved — remove'));
  button(f.render(), 'Saved — remove').props.onClick(); await tick(); assert.ok(button(f.render(), 'Save guide'));
  button(f.render(), 'Back to Explore').props.onClick();
  f.render(); f.effects[2](); await tick();
  button(f.render(), 'Saved route').props.onClick(); await tick();
  const tree = f.render();
  assert.equal(button(tree, 'Previous').props.disabled, true);
  assert.ok(tree.some(node => node.type === 'step-listen' && node.props.language === 'my'));
  assert.ok(tree.some(node => node.props.children === 'Open Maps'));
  assert.equal(f.requests.at(-1).options.method, 'GET');
  assert.equal(f.requests.filter(request => request.url === '/api/companion/explore').length, 1);
});


test('unknown device goes directly to generation with device-neutral policy and no invented device context', async () => {
  for (const language of ['English', 'Burmese']) {
    const neutral = { ...content, steps: [{ heading: 'Find a place', instruction: 'Open your maps app and search for the place.', sourceIds: [], action: 'search', application: 'google-maps', safetyNote: '' }] };
    const f = endpoint({ language, sources: [], content: neutral });
    const response = await f.post({ ...input, device: 'unknown' });
    const body = await response.json();
    assert.equal(response.status, 200); assert.equal(body.kind, 'guide');
    assert.equal(body.steps[0].visualId, 'action-search-v1'); assert.deepEqual(body.sources, []);
    assert.equal(JSON.parse(f.calls[0].input).device, 'unknown');
    assert.deepEqual(f.events, ['auth', 'admit', 'sources', 'model']);
    const policy = f.calls[0].instructions;
    assert.ok(policy.includes('Proceed directly to a guide whenever safe, useful device-neutral instructions are possible'));
    assert.ok(policy.includes('An unknown device is not by itself a reason to ask a question'));
    assert.ok(policy.includes('Do not assume iPhone, Android'));
    assert.ok(!policy.includes('For phone app tasks, ask which device when unknown'));
  }
});

test('essential OS clarification remains available and explicit answers retain device-specific retrieval context', async () => {
  const question = { kind: 'clarification', title: 'Phone settings', notice: '', question: 'Are you using an iPhone or Android?', steps: [] };
  const first = endpoint({ sources: [], content: question });
  const response = await first.post({ ...input, task: 'How do I find my exact OS version in Settings?', device: 'unknown' });
  assert.equal((await response.json()).kind, 'clarification');
  assert.ok(first.calls[0].instructions.includes('only if it materially changes the instructions and a safe actionable device-neutral guide is not possible'));
  for (const [answer, expected] of [['I use an iPhone', 'iphone'], ['I use Android', 'android']]) {
    let device;
    const next = endpoint({ inspectInput: value => { device = value.device; } });
    assert.equal((await next.post({ ...input, device: 'unknown', clarification: answer })).status, 200);
    assert.equal(device, expected); assert.equal(JSON.parse(next.calls[0].input).device, expected);
  }
});

test('Translate semantic visuals match intent independently of step order with unknown device', () => {
  const now = new Date('2026-11-05');
  const context = { application: 'google-translate', device: 'unknown' };
  for (const [intent, action, expected] of [['view-text-translation', 'none', 'translate-result-v1'], ['open-app', 'none', 'google-translate-official-v1'], ['select-languages', 'tap', 'translate-languages-v1']]) {
    assert.equal(matching.matchExploreVisual(action, { ...context, visualIntent: intent }, undefined, now), expected);
    assert.equal(matching.matchExploreVisual(action, { ...context, device: 'android', visualIntent: intent }, undefined, now), expected);
    assert.equal(matching.matchExploreVisual(action, { ...context, device: 'iphone', visualIntent: intent }, undefined, now), expected);
  }
  assert.equal(matching.matchExploreVisual('tap', { ...context, visualIntent: 'none' }, undefined, now), 'action-tap-v1');
  assert.equal(matching.matchExploreVisual('none', { ...context, visualIntent: 'camera-translation' }, undefined, now), null);
  assert.equal(matching.matchExploreVisual('tap', { ...context, application: 'google-maps', visualIntent: 'select-languages' }, undefined, now), 'action-tap-v1');
  assert.equal(matching.matchExploreVisual('swipe', { ...context, visualIntent: 'select-languages' }, undefined, now), 'action-swipe-v1');
});

test('semantic eligibility fails closed for incompatible or withdrawn examples and ranking is deterministic', () => {
  const now = new Date('2026-11-05'), asset = visuals.exploreVisuals.find(asset => asset.id === 'translate-languages-v1');
  const context = { application: 'google-translate', device: 'unknown', visualIntent: 'select-languages' };
  for (const patch of [{ status: 'withdrawn' }, { permission: 'pending' }, { reviewDue: '2026-11-04' }, { device: 'iphone' }, { interfaceLanguage: 'en' }, { appVersion: '1' }, { country: 'DE' }, { path: 'https://fake.test/image.svg' }]) {
    assert.equal(matching.matchExploreVisual('tap', context, [{ ...asset, ...patch }], now), null);
  }
  const twin = { ...asset, id: 'aaa-example' };
  for (const assets of [[asset, twin], [twin, asset]]) assert.equal(matching.matchExploreVisual('tap', context, assets, now), twin.id);
  const generic = visuals.exploreVisuals.find(asset => asset.id === 'action-tap-v1');
  assert.equal(matching.matchExploreVisual('tap', context, [generic, asset], now), asset.id);
  assert.equal(matching.validExploreVisualId(generic.id, 'tap', context, [generic, asset], now), generic.id);
  assert.equal(matching.validExploreVisualId(asset.id, 'tap', { ...context, visualIntent: 'open-app' }, [asset], now), null);
});

test('Translate metadata is validated; backend selects local IDs without changing AI allowance or evidence rules', async () => {
  const steps = [
    { heading: 'Find Translate', instruction: 'Open Google Translate.', sourceIds: [], action: 'none', application: 'google-translate', visualIntent: 'open-app', safetyNote: '' },
    { heading: 'Choose languages', instruction: 'Choose the language to translate from and into.', sourceIds: [], action: 'tap', application: 'google-translate', visualIntent: 'select-languages', safetyNote: '' },
    { heading: 'Read the result', instruction: 'Read the translated text.', sourceIds: [], action: 'none', application: 'google-translate', visualIntent: 'view-text-translation', safetyNote: '' },
  ];
  const f = endpoint({ sources: [], content: { ...content, steps } });
  const response = await f.post({ ...input, task: 'How do I use Google Translate?', device: 'unknown' });
  const body = await response.json();
  assert.deepEqual(body.steps.map(step => step.visualId), ['google-translate-official-v1', 'translate-languages-v1', 'translate-result-v1']);
  assert.deepEqual(f.events, ['auth', 'admit', 'sources', 'model']); assert.deepEqual(body.sources, []);
  assert.ok(f.calls[0].instructions.includes('camera/photo/document/conversation modes'));
  assert.ok(guide.guideSchema.properties.steps.items.required.includes('visualIntent'));
  assert.equal(guide.parseGuide({ ...content, steps: [{ ...steps[0], visualIntent: 'made-up' }] }).steps[0].visualIntent, 'none');
  assert.equal(guide.parseGuide({ ...content, steps: [{ ...steps[0], application: 'made-up' }] }).steps[0].visualIntent, 'none');
  assert.equal(guide.parseGuide({ ...content, steps: [{ ...steps[0], action: 'made-up' }] }).steps[0].visualIntent, 'none');
});

test('three original Stage A SVGs are static examples with localized descriptions and explicit notices', () => {
  const examples = visuals.exploreVisuals.filter(asset => asset.application === 'google-translate' && asset.kind !== 'app-icon');
  assert.equal(examples.length, 3);
  assert.deepEqual([...examples.map(asset => asset.category)], ['recognition', 'interface', 'outcome']);
  for (const asset of examples) {
    const svg = fs.readFileSync(`public${asset.path}`, 'utf8');
    assert.ok(svg.includes('<title')); assert.ok(svg.includes('<desc'));
    assert.ok(!/<script|<image|<foreignObject|<animate|href=|onload=/i.test(svg));
    assert.equal(asset.device, 'any'); assert.equal(asset.interfaceLanguage, 'any'); assert.notEqual(asset.kind, 'screenshot');
    for (const language of ['English', 'Burmese']) {
      const tree = visualFixture(asset.id, language).render(), c = exploreCopy.getExploreCopy(language);
      assert.equal(tree.find(node => node.type === 'img').props.alt, asset.description[language === 'English' ? 'en' : 'my']);
      assert.ok(tree.some(node => node.type === 'figcaption' && node.props.children === (asset.category === 'recognition' ? c.illustrativeIcon : c.exampleScreen)));
    }
  }
  const fixture = visualFixture('translate-languages-v1');
  fixture.render().find(node => node.type === 'img').props.onError();
  assert.ok(fixture.render().some(node => node.props.role === 'status'));
  const css = fs.readFileSync('app/assistant/parent-chat.css', 'utf8');
  assert.ok(css.includes('.explore-visual-example-screen .explore-visual-frame > img'));
  assert.ok(css.includes('object-fit: contain')); assert.ok(css.includes('aspect-ratio: 4 / 3'));
});

test('official Translate recognition has recorded provenance, untouched proportions and illustrative fallback', () => {
  const asset = visuals.exploreVisuals.find(asset => asset.id === 'google-translate-official-v1');
  assert.equal(createHash('sha256').update(fs.readFileSync(`public${asset.path}`)).digest('hex'), 'b55fbb70535283c647b2df4682a2777d09ccf779b4c5260f464b796fe7ebc4bf');
  assert.equal(asset.kind, 'app-icon'); assert.equal(asset.width, 256); assert.equal(asset.height, 256);
  assert.ok(asset.origin.includes('https://www.gstatic.com/')); assert.ok(asset.reuseBasis.includes('thesis-prototype'));
  assert.equal(asset.visualIntent, 'open-app'); assert.equal(asset.application, 'google-translate');
  const context = { application: 'google-translate', device: 'unknown', visualIntent: 'open-app' };
  assert.equal(matching.matchExploreVisual('none', context), asset.id);
  assert.equal(matching.matchExploreVisual('none', context, visuals.exploreVisuals.map(item => item.id === asset.id ? { ...item, permission: 'pending' } : item)), 'translate-recognition-v1');
  const tree = visualFixture(asset.id, 'Burmese').render();
  assert.ok(tree.some(node => node.props.className === 'explore-visual-frame'));
  assert.ok(tree.some(node => node.type === 'figcaption' && node.props.children === asset.attribution));
  assert.ok(/[က-အ]/u.test(tree.find(node => node.type === 'img').props.alt));
});

test('example artwork is English-only while Burmese interface descriptions and notices remain available', () => {
  for (const id of ['translate-languages-v1', 'translate-result-v1']) {
    const asset = visuals.getExploreVisual(id);
    const svg = fs.readFileSync(`public${asset.path}`, 'utf8');
    assert.ok(!/[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff]/u.test(svg));
    const tree = visualFixture(id, 'Burmese').render();
    assert.ok(/[က-အ]/u.test(tree.find(node => node.type === 'img').props.alt));
    assert.ok(tree.some(node => node.type === 'figcaption' && node.props.children === exploreCopy.getExploreCopy('Burmese').exampleScreen));
    assert.ok(tree.some(node => node.props.className === 'explore-visual-frame'));
  }
  assert.equal(visualFixture('missing-asset').render().length, 0);
});

test('approved Maps PNGs preserve candidate bytes, proportions, approval and localized example notices', () => {
  const expected = {
    'maps-destination-entry-v1': '092e98c86eec847693a0099b568a2204f0098d9e338845f4b5ff374c4523f310',
    'maps-route-overview-v1': '32b9123e62cf6b59f0924fc53bd47ff787fe6dc0a01907be86487d57483f8e5c',
  };
  for (const [id, hash] of Object.entries(expected)) {
    const asset = visuals.exploreVisuals.find(item => item.id === id), bytes = fs.readFileSync(`public${asset.path}`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash);
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), asset.width); assert.equal(bytes.readUInt32BE(20), asset.height);
    assert.equal(asset.width * 3, asset.height * 4); assert.equal(asset.kind, 'example-screen');
    assert.equal(asset.application, 'google-maps'); assert.equal(asset.device, 'any');
    assert.ok(asset.reviewedBy.includes('Owner approved')); assert.ok(asset.origin.includes('candidate-v'));
    for (const language of ['English', 'Burmese']) {
      const tree = visualFixture(id, language).render();
      assert.ok(tree.some(node => node.type === 'figcaption' && node.props.children === exploreCopy.getExploreCopy(language).exampleScreen));
      assert.equal(tree.find(node => node.type === 'img').props.alt, asset.description[language === 'English' ? 'en' : 'my']);
    }
  }
  assert.ok(visuals.exploreVisuals.find(asset => asset.id === 'maps-route-overview-v1').description.en.includes('Two separate example states'));
});

test('Maps intent/action matching is exact, device-neutral, reordered and isolated from other applications', () => {
  const now = new Date('2026-11-06');
  for (const device of ['unknown', 'iphone', 'android']) {
    for (const action of ['search', 'type', 'tap']) assert.equal(matching.matchExploreVisual(action, { application: 'google-maps', device, visualIntent: 'enter-destination' }, undefined, now), 'maps-destination-entry-v1');
    for (const action of ['none', 'tap']) assert.equal(matching.matchExploreVisual(action, { application: 'google-maps', device, visualIntent: 'review-route' }, undefined, now), 'maps-route-overview-v1');
  }
  for (const application of ['grab', 'google-translate', 'other']) {
    assert.equal(matching.matchExploreVisual('search', { application, device: 'unknown', visualIntent: 'enter-destination' }, undefined, now), 'action-search-v1');
    assert.equal(matching.matchExploreVisual('none', { application, device: 'unknown', visualIntent: 'review-route' }, undefined, now), null);
  }
  for (const visualIntent of ['none', 'open-app', 'location-settings', undefined]) assert.equal(matching.matchExploreVisual('none', { application: 'google-maps', device: 'unknown', visualIntent }, undefined, now), null);
  assert.equal(matching.matchExploreVisual('none', { application: 'google-maps', device: 'unknown', visualIntent: 'enter-destination' }, undefined, now), null);
  assert.equal(matching.matchExploreVisual('type', { application: 'google-maps', device: 'unknown', visualIntent: 'review-route' }, undefined, now), 'action-type-v1');
  for (const id of ['maps-route-overview-v1', 'maps-destination-entry-v1']) {
    const asset = visuals.exploreVisuals.find(item => item.id === id), action = asset.compatibleActions[0];
    const context = { application: 'google-maps', device: 'unknown', visualIntent: asset.visualIntent };
    for (const patch of [{status:'withdrawn'}, {permission:'pending'}, {reviewDue:'2026-11-05'}, {device:'iphone'}, {appVersion:'specific'}, {interfaceLanguage:'en'}]) assert.equal(matching.validExploreVisualId(id, action, context, [{ ...asset, ...patch }], now), null);
  }
});

test('dynamic Maps steps receive only appropriate local visuals without new AI admission or hardcoded sequence', async () => {
  const steps = [
    { heading: 'Review a route', instruction: 'Review your route and travel choices after choosing Directions.', action: 'none', application: 'google-maps', visualIntent: 'review-route', sourceIds: [], safetyNote: '' },
    { heading: 'Open Maps', instruction: 'Open Google Maps.', action: 'none', application: 'google-maps', visualIntent: 'open-app', sourceIds: [], safetyNote: '' },
    { heading: 'Find a place', instruction: 'Enter your destination in the search field.', action: 'search', application: 'google-maps', visualIntent: 'enter-destination', sourceIds: [], safetyNote: '' },
    { heading: 'Stay safe', instruction: 'Stop before looking at your phone.', action: 'none', application: 'google-maps', visualIntent: 'none', sourceIds: [], safetyNote: 'Stay aware of your surroundings.' },
  ];
  const f = endpoint({ sources: [], content: { ...content, steps } });
  const response = await f.post({ ...input, device: 'unknown' }); const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.steps.map(step => step.visualId), ['maps-route-overview-v1', null, 'maps-destination-entry-v1', null]);
  assert.deepEqual(f.events, ['auth','admit','sources','model']);
  assert.ok(f.calls[0].instructions.includes('TWO SEPARATE before/after states'));
  assert.ok(f.calls[0].instructions.includes('never simultaneously'));
  assert.ok(f.calls[0].instructions.includes('location-permission/OS settings'));
  assert.ok(guide.guideSchema.properties.steps.items.properties.visualIntent.enum.includes('enter-destination'));
});
