import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';

function load(file, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => deps[name], Math, Number, String, RegExp });
  return exports;
}
const voice = load('lib/lesson-voice.ts');
const server = load('lib/lesson-voice-server.ts', { 'server-only': {}, 'node:crypto': crypto, './lesson-voice': voice });
const D = voice.DEFAULT_VOICE_SETTINGS;

test('normalizeSpeechText trims, collapses and rejects bad text', () => {
  assert.equal(voice.normalizeSpeechText('  Tap  the icon. '), 'Tap the icon.');
  for (const bad of ['', 'x'.repeat(1501), 'see www.x.com', '<b>hi</b>']) assert.equal(voice.normalizeSpeechText(bad), null);
});

test('voiceCacheKey depends on the right inputs', () => {
  const key = server.voiceCacheKey(D, 'Hi');
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(server.voiceCacheKey({ ...D }, 'Hi'), key);
  assert.notEqual(server.voiceCacheKey({ ...D, voice: 'nova' }, 'Hi'), key);
  assert.notEqual(server.voiceCacheKey({ ...D, speed: 1 }, 'Hi'), key);
  assert.notEqual(server.voiceCacheKey(D, 'Ho'), key);
  const tts1 = { ...D, model: 'tts-1' };
  assert.equal(server.voiceCacheKey({ ...tts1, style: 'guide' }, 'Hi'), server.voiceCacheKey(tts1, 'Hi'));
  assert.notEqual(server.voiceCacheKey({ ...D, style: 'guide' }, 'Hi'), key);
});

test('styleInstructions', () => {
  assert.equal(voice.styleInstructions({ ...D, style: 'custom', customStyle: '  ' }), undefined);
  assert.equal(voice.styleInstructions({ ...D, style: 'custom', customStyle: ' Be kind ' }), 'Be kind');
  assert.equal(voice.styleInstructions({ ...D, model: 'tts-1' }), undefined);
  assert.equal(voice.styleInstructions(D), voice.STYLE_PRESETS.instructor.text);
});

test('audio maths', () => {
  assert.equal(voice.mp3Seconds(140928), 8.8);
  assert.equal(voice.estimateVoiceCostUsd('tts-1', 1_000_000, 0), 15);
  assert.equal(voice.estimateVoiceCostUsd('gpt-4o-mini-tts', 0, 60), 0.015);
});
