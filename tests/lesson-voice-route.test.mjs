import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';
import { appSettingsFake, lessonVoice } from './helpers/app-settings-fake.mjs';

function load(file, deps, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => deps[name], Request, Response, Buffer, console, ...globals });
  return exports;
}

const TEXT = 'Do you see the Maps app? Tap Maps.';
const AUDIO = Buffer.alloc(32000, 7);

function route(o = {}) {
  const calls = [];
  const db = {
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return name === 'admit_lesson_voice' ? (o.admit ?? { data: 7, error: null }) : name === 'finish_lesson_voice' && o.finish ? o.finish : { data: null, error: null }; },
    storage: { from: bucket => ({
      download: async path => { calls.push(['download', bucket, path]); return o.stored ? { data: new Blob([o.stored]), error: null } : { data: null, error: o.downloadError ?? { status: 400, statusCode: '404', message: 'Object not found' } }; },
      upload: async (path, body, opts) => { calls.push(['upload', bucket, path, body.length, opts]); return o.upload ?? { data: {}, error: null }; },
    }) },
  };
  const openai = { default: class { constructor(config) { calls.push(['config', config]); this.audio = { speech: { create: async input => { calls.push(['openai', input]); return { arrayBuffer: async () => AUDIO.buffer.slice(AUDIO.byteOffset, AUDIO.byteOffset + AUDIO.length) }; } } }; } } };
  const server = load('lib/lesson-voice-server.ts', {
    'server-only': {}, 'node:crypto': crypto, './lesson-voice': lessonVoice, openai,
    './companion-authorization': { resolveCompanionAccess: async () => { if (o.access === 'throw') throw Error('x'); return o.access ?? { ok: true, mode: 'end-user', profile: { id: 'profile-1' } }; } },
    './explore-admin': { resolveExploreAdmin: async () => o.admin ?? null },
    './caregiver-drafts-server': { caregiverDraftSession: async () => o.caregiver ?? null },
    './supabase/admin': { createPrivilegedSupabaseClient: () => db },
  }, { process: { env: { OPENAI_API_KEY: 'test-placeholder' } } });
  const handler = load('app/api/companion/listen/route.ts', {
    '@/lib/lesson-voice-server': server, '@/lib/lesson-voice': lessonVoice,
    '@/lib/app-settings': appSettingsFake(o.settings ?? {}),
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => o.origin !== false },
  });
  const body = o.raw ?? JSON.stringify({ text: o.text ?? TEXT });
  return { calls, server, post: () => handler.POST(new Request('https://test.invalid/api/companion/listen', { method: 'POST', headers: { 'content-type': 'application/json' }, body })) };
}

test('serves a stored clip without calling OpenAI and counts a play', async () => {
  const f = route({ stored: Buffer.from('ID3stored') }), r = await f.post();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
  assert.equal(r.headers.get('cache-control'), 'private, max-age=86400');
  assert.equal(Buffer.from(await r.arrayBuffer()).toString(), 'ID3stored');
  assert.equal(f.calls.filter(c => c[0] === 'openai').length, 0);
  assert.ok(f.calls.some(c => c[0] === 'rpc' && c[1] === 'count_lesson_voice_play'));
  assert.ok(!f.calls.some(c => c[0] === 'rpc' && c[1] === 'admit_lesson_voice'));
});

test('generates once on a miss, uploads under the sha256 key and logs cost', async () => {
  const f = route(), r = await f.post();
  assert.equal(r.status, 200);
  assert.equal(Buffer.from(await r.arrayBuffer()).length, AUDIO.length);
  const key = f.server.voiceCacheKey(lessonVoice.DEFAULT_VOICE_SETTINGS, TEXT);
  assert.equal(f.calls.find(c => c[0] === 'download')[2], `${key}.mp3`);
  const admit = f.calls.find(c => c[1] === 'admit_lesson_voice')[2];
  assert.equal(JSON.stringify(admit), JSON.stringify({ p_kind: 'parent', p_ref: 'profile-1', p_model: 'gpt-4o-mini-tts', p_chars: TEXT.length, p_per_actor: 100, p_global: 2000 }));
  const config = f.calls.find(c => c[0] === 'config')[1];
  assert.equal(config.timeout, 20000); assert.equal(config.maxRetries, 0);
  const calls = f.calls.filter(c => c[0] === 'openai'); assert.equal(calls.length, 1);
  const input = calls[0][1];
  assert.equal(input.model, 'gpt-4o-mini-tts'); assert.equal(input.voice, 'coral'); assert.equal(input.speed, 0.9);
  assert.equal(input.input, TEXT); assert.equal(input.response_format, 'mp3'); assert.equal(typeof input.instructions, 'string');
  const up = f.calls.find(c => c[0] === 'upload');
  assert.equal(up[1], 'lesson-voice'); assert.equal(up[2], `${key}.mp3`); assert.equal(up[3], AUDIO.length);
  assert.equal(JSON.stringify(up[4]), JSON.stringify({ contentType: 'audio/mpeg', upsert: false }));
  const finish = f.calls.find(c => c[1] === 'finish_lesson_voice')[2];
  assert.equal(finish.p_id, 7); assert.equal(finish.p_seconds, AUDIO.length / 16000);
  assert.equal(finish.p_cost, lessonVoice.estimateVoiceCostUsd('gpt-4o-mini-tts', TEXT.length, 2));
});

test('tts-1 sends no instructions', async () => {
  const f = route({ settings: { voice: { model: 'tts-1' } } }); await f.post();
  assert.equal('instructions' in f.calls.find(c => c[0] === 'openai')[1], false);
});

test('concurrent duplicate upload is served, not an error', async () => {
  const f = route({ upload: { data: null, error: { statusCode: '409', message: 'The resource already exists' } } }), r = await f.post();
  assert.equal(r.status, 200);
  assert.equal(Buffer.from(await r.arrayBuffer()).length, AUDIO.length);
});

test('limit reached returns 429 without calling OpenAI', async () => {
  const f = route({ admit: { data: null, error: null } }), r = await f.post();
  assert.equal(r.status, 429);
  assert.equal(f.calls.some(c => c[0] === 'openai'), false);
  const failed = route({ admit: { data: null, error: { message: 'boom' } } }), r2 = await failed.post();
  assert.equal(r2.status, 503);
  assert.equal(failed.calls.some(c => c[0] === 'openai'), false);
});

test('voice off returns the feature-disabled response', async () => {
  const f = route({ settings: { voice: { enabled: false } } }), r = await f.post();
  assert.equal(r.status, 503);
  assert.equal((await r.json()).code, 'feature_disabled');
  assert.equal(f.calls.length, 0);
});

test('cross-origin → 403', async () => {
  const f = route({ origin: false }); assert.equal((await f.post()).status, 403); assert.equal(f.calls.length, 0);
});

test('no actor → 403; admin and caregiver fall back in order', async () => {
  const none = route({ access: { ok: false, status: 401 } }); assert.equal((await none.post()).status, 403);
  assert.equal(none.calls.some(c => c[0] === 'download'), false);
  const caregiverMode = route({ access: { ok: true, mode: 'caregiver', profile: { id: 'p' } } }); assert.equal((await caregiverMode.post()).status, 403);
  const thrower = route({ access: 'throw' }); assert.equal((await thrower.post()).status, 403);
  assert.equal(JSON.stringify(await route({ access: { ok: false }, admin: { user: { id: 'admin-1' } }, caregiver: { owner: 'cg-1' } }).server.resolveVoiceActor()), JSON.stringify({ kind: 'admin', ref: 'admin-1' }));
  assert.equal(JSON.stringify(await route({ access: { ok: false }, caregiver: { owner: 'cg-1' } }).server.resolveVoiceActor()), JSON.stringify({ kind: 'caregiver', ref: 'cg-1' }));
});

test('text with a link → 400', async () => {
  for (const text of ['Open https://x.com', 'see www.x.com', '<b>x</b>', '', 'x'.repeat(1501)]) {
    const f = route({ text }); assert.equal((await f.post()).status, 400); assert.equal(f.calls.length, 0);
  }
  for (const raw of ['not json', JSON.stringify({ text: 5 }), 'null']) assert.equal((await route({ raw }).post()).status, 400);
});

test('body over 8 KB → 400', async () => {
  const f = route({ raw: JSON.stringify({ text: 'a'.repeat(8200) }) }); assert.equal((await f.post()).status, 400); assert.equal(f.calls.length, 0);
});

test('never logs text', async () => {
  const logged = [], saved = {};
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) { saved[k] = console[k]; console[k] = (...a) => logged.push(a.map(String).join(' ')); }
  try {
    for (const o of [{}, { stored: Buffer.from('x') }, { admit: { data: null, error: { message: 'e' } } }, { upload: { error: { statusCode: '409', message: 'The resource already exists' } } }]) {
      const r = await route(o).post(); assert.ok(!(await r.text()).includes(TEXT));
    }
    assert.equal(logged.length, 0, 'no warning for success, cached, refused or already-stored');
    // Failures that would otherwise be invisible: a status code only, never text, key, ids or error messages.
    const r = await route({ upload: { data: null, error: { statusCode: '500', message: TEXT } }, finish: { data: null, error: { code: '42501', message: `profile-1 ${TEXT}` } } }).post();
    assert.equal(r.status, 200, 'the paid-for audio is still served');
  } finally { Object.assign(console, saved); }
  const key = route().server.voiceCacheKey(lessonVoice.DEFAULT_VOICE_SETTINGS, TEXT);
  assert.equal(JSON.stringify(logged), JSON.stringify(['lesson-voice: upload failed 500', 'lesson-voice: finish failed 42501']));
  assert.ok(!logged.some(l => l.includes(TEXT) || l.includes('profile-1') || l.includes(key)));
});

test('a download error that is not "not found" returns 503 without admitting or calling OpenAI', async () => {
  const f = route({ downloadError: { status: 500, statusCode: '500', message: 'Internal Server Error' } }), r = await f.post();
  assert.equal(r.status, 503);
  assert.equal(f.calls.some(c => c[0] === 'openai' || c[1] === 'admit_lesson_voice'), false);
  for (const downloadError of [{ status: 404, statusCode: 'NoSuchKey', message: 'x' }, { message: 'Object not found' }]) {
    assert.equal((await route({ downloadError }).post()).status, 200);
  }
});
