import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { schema, lessonVoice, instructions, defaults } from './helpers/app-settings-fake.mjs';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => { const dep = deps[name] ?? astryxModule(name); if (dep === undefined) throw new Error(`unmocked ${name} in ${file}`); return dep; }, Request, Response, Buffer, Map, Date, JSON, Number, Object, Array, ...extra });
  return exports;
}

const AUDIO = Buffer.alloc(16000, 3);

function tryVoice(o = {}) {
  const calls = [];
  const db = { rpc: async (name, args) => { calls.push(['rpc', name, args]); return name === 'admit_lesson_voice' ? (o.admit ?? { data: 11, error: null }) : { data: null, error: null }; } };
  const route = load('app/api/admin/settings/try-voice/route.ts', {
    '@/lib/explore-admin': { resolveExploreAdmin: async () => o.admin === false ? null : { user: { id: o.adminId ?? 'admin-1' } } },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => o.origin !== false },
    '@/lib/app-settings-schema': schema,
    '@/lib/lesson-voice': lessonVoice,
    '@/lib/lesson-voice-server': { synthesizeClip: async (v, text) => { calls.push(['synth', v, text]); return AUDIO; } },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
  });
  const post = body => route.POST(new Request('http://localhost/api/admin/settings/try-voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { post, calls };
}

const voice = patch => ({ ...lessonVoice.DEFAULT_VOICE_SETTINGS, ...patch });
const TEXT = 'Tap the Google Maps icon to open it.';

test('try-voice: admin only and same-origin', async () => {
  for (const o of [{ admin: false }, { origin: false }]) {
    const f = tryVoice(o); assert.equal((await f.post({ voice: voice(), text: TEXT })).status, 403); assert.equal(f.calls.length, 0);
  }
});

test('try-voice: rejects an invalid voice, bad text and bad bodies without calling OpenAI', async () => {
  const f = tryVoice();
  const bad = await f.post({ voice: voice({ model: 'gpt-5' }), text: TEXT });
  assert.equal(bad.status, 400); assert.ok((await bad.json()).errors.some(e => e.includes('voice.model')));
  for (const text of ['', 'see https://x.com', 'x'.repeat(1501), 5]) assert.equal((await f.post({ voice: voice(), text })).status, 400);
  assert.equal((await f.post('not json')).status, 400);
  assert.equal((await f.post({ voice: voice(), text: 'a'.repeat(8300) })).status, 400);
  assert.equal(f.calls.length, 0);
});

test('try-voice: admin gets audio/mpeg from the draft voice (enabled ignored), logged as admin usage', async () => {
  const f = tryVoice();
  const r = await f.post({ voice: voice({ model: 'tts-1', enabled: false, speed: 1.1 }), text: `  ${TEXT}  ` });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.equal(Buffer.from(await r.arrayBuffer()).length, AUDIO.length);
  const synth = f.calls.filter(c => c[0] === 'synth'); assert.equal(synth.length, 1);
  assert.equal(synth[0][1].model, 'tts-1'); assert.equal(synth[0][1].speed, 1.1); assert.equal(synth[0][2], TEXT);
  assert.equal(lessonVoice.styleInstructions(synth[0][1]), undefined, 'tts-1 is sent without instructions');
  const admit = f.calls.find(c => c[1] === 'admit_lesson_voice')[2];
  assert.equal(JSON.stringify(admit), JSON.stringify({ p_kind: 'admin', p_ref: 'admin-1', p_model: 'tts-1', p_chars: TEXT.length, p_per_actor: 1000, p_global: 0 }));
  const finish = f.calls.find(c => c[1] === 'finish_lesson_voice')[2];
  assert.equal(JSON.stringify(finish), JSON.stringify({ p_id: 11, p_seconds: 1, p_cost: lessonVoice.estimateVoiceCostUsd('tts-1', TEXT.length, 1) }));
});

test('try-voice: 30 per admin per hour; refused admission never calls OpenAI', async () => {
  const f = tryVoice({ adminId: 'admin-cap' });
  for (let i = 0; i < 30; i++) assert.equal((await f.post({ voice: voice(), text: TEXT })).status, 200);
  assert.equal((await f.post({ voice: voice(), text: TEXT })).status, 429);
  const limited = tryVoice({ adminId: 'admin-x', admit: { data: null, error: null } });
  assert.equal((await limited.post({ voice: voice(), text: TEXT })).status, 429);
  const failed = tryVoice({ adminId: 'admin-y', admit: { data: null, error: { message: 'e' } } });
  assert.equal((await failed.post({ voice: voice(), text: TEXT })).status, 503);
  assert.equal([...limited.calls, ...failed.calls].some(c => c[0] === 'synth'), false);
});

function usage(o = {}) {
  const route = load('app/api/admin/settings/voice-usage/route.ts', {
    '@/lib/explore-admin': { resolveExploreAdmin: async () => o.admin === false ? null : { user: { id: 'admin-1' } } },
    '@/lib/lesson-voice': lessonVoice,
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async name => { assert.equal(name, 'lesson_voice_month_summary'); return o.result ?? { data: [{ clips: 12, seconds: '125.0', est_cost_usd: '0.031250', plays: '40' }], error: null }; } }) },
  });
  return route.GET(new Request('http://localhost/api/admin/settings/voice-usage'));
}

test('voice-usage: admin only; minutes = seconds/60 to 0.1; numbers from strings; no-store', async () => {
  assert.equal((await usage({ admin: false })).status, 403);
  const r = await usage();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.equal(JSON.stringify(await r.json()), JSON.stringify({ clips: 12, minutes: 2.1, estCostUsd: 0.03125, plays: 40, pricesChecked: lessonVoice.VOICE_PRICES_CHECKED }));
  assert.equal((await usage({ result: { data: null, error: { message: 'missing' } } })).status, 503);
});

test('a 10-step lesson estimate: 10 × 150 characters at ~12 characters per second ÷ speed', () => {
  assert.equal(lessonVoice.lessonEstimateUsd('tts-1', 0.9), lessonVoice.estimateVoiceCostUsd('tts-1', 1500, 1500 / 12 / 0.9));
  assert.equal(lessonVoice.lessonEstimateUsd('tts-1', 1), 0.0225);
  assert.equal(lessonVoice.lessonEstimateUsd('gpt-4o-mini-tts', 1), lessonVoice.estimateVoiceCostUsd('gpt-4o-mini-tts', 1500, 125));
});

// ---------- UI ----------
function hooks() {
  const states = []; const effects = []; let index = 0;
  const react = {
    useState: initial => { const i = index++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
    useEffect: fn => { effects.push(fn); },
  };
  return { react, states, effects, reset: () => { index = 0; effects.length = 0; } };
}

function voiceCard(props, extra = {}) {
  const h = hooks();
  const mod = load('app/admin/settings/voice-card.tsx', { 'react/jsx-runtime': jsx, react: h.react, '@/lib/lesson-voice': lessonVoice, '@/lib/app-settings-schema': schema }, extra);
  const render = () => { h.reset(); return mod.default(props); };
  return { h, render };
}
const find = (tree, pred) => nodes(tree).find(pred);
const byLabel = (tree, label) => find(tree, n => n.props?.label === label);

test('VoiceCard shows the controls, the price guide and greys out Style for tts-1', () => {
  const changes = [];
  const { render } = voiceCard({ value: voice(), onChange: v => changes.push(v) });
  let tree = render(); const text = textOf(tree);
  assert.equal(byLabel(tree, 'Listen uses the AI voice (English lessons)').props.value, true);
  for (const label of ['Model', 'Voice', 'Style', 'Speed', 'Test text']) assert.ok(byLabel(tree, label), label);
  assert.equal(byLabel(tree, 'Style').props.isDisabled, false);
  assert.equal(byLabel(tree, 'Speed').props.options.length, 11);
  assert.equal(byLabel(tree, 'Test text').props.value, 'Can you find the app named Google Maps on your phone? Tap the Google Maps icon to open it.');
  assert.ok(text.includes(lessonVoice.VOICE_PRICES['gpt-4o-mini-tts'].label) && text.includes(`(prices checked ${lessonVoice.VOICE_PRICES_CHECKED})`));
  assert.ok(text.includes(`a 10-step lesson ≈ $${lessonVoice.lessonEstimateUsd('gpt-4o-mini-tts', 0.9).toFixed(3)}`));
  byLabel(tree, 'Speed').props.onChange('1.05');
  assert.equal(changes.at(-1).speed, 1.05);

  const tts = voiceCard({ value: voice({ model: 'tts-1-hd', style: 'custom' }), onChange: () => {} }).render();
  assert.equal(byLabel(tts, 'Style').props.isDisabled, true);
  assert.equal(byLabel(tts, 'Custom style').props.isDisabled, true);
});

test('VoiceCard "This month" line: usage numbers, or a neutral line when unavailable', async () => {
  const ok = voiceCard({ value: voice(), onChange: () => {} }, { fetch: async () => ({ ok: true, json: async () => ({ clips: 3, minutes: 1.5, estCostUsd: 0.031, plays: 9, pricesChecked: '2026-12-05' }) }) });
  ok.render(); for (const fn of [...ok.h.effects]) fn(); await new Promise(r => setTimeout(r, 0));
  assert.ok(textOf(ok.render()).includes('This month: 3 new clips · 1.5 min · ≈ $0.031 · 9 plays from saved audio'));
  const down = voiceCard({ value: voice(), onChange: () => {} }, { fetch: async () => ({ ok: false, json: async () => ({}) }) });
  down.render(); for (const fn of [...down.h.effects]) fn(); await new Promise(r => setTimeout(r, 0));
  const tree = down.render();
  assert.ok(textOf(tree).includes('Spend not available yet.'));
  assert.equal(find(tree, n => n.props?.status === 'error'), undefined);
});

test('VoiceCard Try posts the draft voice and test text, then plays the blob in <audio controls>', async () => {
  const posted = []; const revoked = [];
  const fetch = async (url, init) => { if (url.endsWith('try-voice')) { posted.push(JSON.parse(init.body)); return { ok: true, blob: async () => 'blob' }; } return { ok: false }; };
  let n = 0;
  const URL_ = { createObjectURL: () => `blob:${++n}`, revokeObjectURL: url => revoked.push(url) };
  const card = voiceCard({ value: voice({ voice: 'nova' }), onChange: () => {} }, { fetch, URL: URL_ });
  await byLabel(card.render(), '▶ Try this voice').props.onClick();
  assert.equal(posted[0].voice.voice, 'nova'); assert.ok(posted[0].text.includes('Google Maps'));
  let tree = card.render();
  const audio = find(tree, node => node.type === 'audio');
  assert.equal(audio.props.src, 'blob:1'); assert.equal(audio.props.controls, true);
  const cleanups = card.h.effects.map(fn => fn()).filter(Boolean);
  cleanups.forEach(fn => fn());
  assert.ok(revoked.includes('blob:1'), 'the old URL is revoked when replaced or unmounted');
});

test('SettingsEditor renders VoiceCard in the Features tab and counts voice changes there', () => {
  const h = hooks();
  const data = { installed: true, limitsConfigurable: true, version: 3, settings: defaults(), defaults: defaults(), history: [] };
  h.states[0] = data; h.states[1] = defaults();
  const Editor = load('app/admin/settings/settings-editor.tsx', {
    'react/jsx-runtime': jsx, react: h.react, '@/lib/app-settings-schema': schema, '@/lib/companion-instructions': instructions,
    '@/app/ui/states/unsaved-guard': { UnsavedChangesGuard: 'unsaved-guard' }, './try-it': { default: 'try-it' }, '../admin-page': { default: 'admin-page' },
    './voice-card': { default: 'voice-card' },
    './lesson-authoring-card': { default: 'lesson-authoring-card' },
  }, { structuredClone: v => JSON.parse(JSON.stringify(v)) }).default;
  const render = () => { h.reset(); return Editor(); };
  let tree = render();
  const card = find(tree, n => n.type === 'voice-card');
  assert.equal(JSON.stringify(card.props.value), JSON.stringify(defaults().voice));
  card.props.onChange({ ...card.props.value, speed: 1 });
  tree = render();
  assert.equal(find(tree, n => n.type === 'voice-card').props.value.speed, 1);
  const featuresTab = find(tree, n => n.props?.value === 'features' && n.props?.label === 'Features & notice');
  assert.equal(featuresTab.props.endContent.props.label, 1);
});
