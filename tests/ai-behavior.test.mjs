import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiBehavior, instructions, schema, defaults } from './helpers/app-settings-fake.mjs';

test('default chat and help instructions keep every original rule sentence (no behaviour change until an admin saves)', () => {
  const chat = aiBehavior.composeChatInstructions(defaults());
  for (const line of instructions.LOCKED_RULES.split('\n').map(l => l.trim()).filter(Boolean)) assert.ok(chat.includes(line), line);
  assert.ok(chat.includes('You are Care Companion.'));
  assert.ok(chat.indexOf('NON-NEGOTIABLE RULES') > chat.indexOf('KNOWLEDGE SOURCES'), 'core rules come last');
  const help = aiBehavior.composeHelpInstructions(defaults(), 'my');
  assert.ok(help.includes('You are Explore Help, a separate patient digital-learning helper. Reply in Burmese.'));
  for (const line of instructions.DEFAULT_HELP_RULES.split('\n')) assert.ok(help.includes(line), line);
});

test('simple settings, topics and knowledge switches change the instructions', () => {
  const s = defaults();
  s.behavior.chat.style = { readingLevel: 'very-simple', answerLength: 'very-short', tone: 'encouraging', emoji: true, languageRule: 'match-user' };
  s.behavior.chat.topics = { focus: 'smartphones\nWi-Fi', blocked: 'medication doses, banking passwords', blockedReply: 'Please ask your caregiver about that.' };
  s.behavior.chat.knowledge = { ...s.behavior.chat.knowledge, health: false, referencePhotos: false, priority: 'system-caregiver-ai' };
  s.features.webSearch = false;
  const text = aiBehavior.composeChatInstructions(s);
  for (const expected of ['very simple, everyday words', 'one to three sentences', 'praise small progress', 'friendly emoji', 'same language the person writes in',
    'smartphones; Wi-Fi', 'medication doses; banking passwords', 'Please ask your caregiver about that.', 'Do not claim to look things up online',
    "1) the system's lessons and learning cards, 2) what the caregiver entered"]) assert.ok(text.includes(expected), expected);
  const sourcesLine = text.split('\n').find(l => l.includes('Caregiver-entered information you may use'));
  assert.ok(sourcesLine && !sourcesLine.includes('health') && !sourcesLine.includes('reference photos'), 'switched-off sources not listed');
  assert.ok(!aiBehavior.composeChatInstructions(defaults()).includes('Do not help with these topics'), 'empty topics add nothing');
});

test('editable core rules replace the defaults and stay last', () => {
  const s = defaults(); s.behavior.chat.coreRules = '- Custom rule only.';
  const text = aiBehavior.composeChatInstructions(s);
  assert.ok(text.trim().endsWith('- Custom rule only.'));
  assert.ok(!text.includes('Never diagnose.'));
});

test('behaviour settings are strictly validated', () => {
  const cases = [
    [s => { s.behavior.chat.style.readingLevel = 'expert'; }, 'behavior.chat.style.readingLevel'],
    [s => { s.behavior.chat.coreRules = '  '; }, 'behavior.chat.coreRules must not be empty'],
    [s => { s.behavior.chat.coreRules = 'x'.repeat(8001); }, 'behavior.chat.coreRules must be at most 8000'],
    [s => { s.behavior.chat.knowledge.health = 'yes'; }, 'behavior.chat.knowledge.health'],
    [s => { s.behavior.help.knowledge.extra = true; }, 'behavior.help.knowledge.extra is not a known setting'],
    [s => { s.behavior.help.topics.blockedReply = 'x'.repeat(301); }, 'behavior.help.topics.blockedReply'],
    [s => { delete s.behavior.help.persona; }, 'behavior.help.persona is required'],
  ];
  for (const [mutate, expected] of cases) {
    const s = defaults(); mutate(s);
    const result = schema.validateAppSettings(s);
    assert.equal(result.ok, false, expected);
    assert.ok(result.errors.some(e => e.includes(expected)), `${expected}: ${result.errors}`);
  }
  assert.equal(schema.validateAppSettings(defaults()).ok, true);
  const old = defaults(); delete old.behavior;
  assert.equal(schema.resolveStoredSettings(old).behavior.chat.knowledge.health, true, 'older saved versions get default behaviour');
});

// ---------- Try it route ----------
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw new Error(`unmocked ${name} in ${file}`); return deps[name]; }, Response, Request, URL, JSON, Number, Object, Array, Date, Intl, AbortSignal, Map, ...extra });
  return exports;
}
function tryRoute({ admin = true, origin = true } = {}) {
  const calls = [];
  const route = load('app/api/admin/settings/try/route.ts', {
    openai: { default: class { constructor() { this.responses = { create: async (args) => { calls.push(args); return { output_text: 'Sample reply' }; } }; } } },
    '@/lib/explore-admin': { resolveExploreAdmin: async () => admin ? { user: { id: 'admin-1' } } : null },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/app-settings-schema': schema,
    '@/lib/ai-behavior': aiBehavior,
    '@/lib/companion-instructions': instructions,
    '@/lib/buildContext': load('lib/buildContext.ts', { './constitution': load('lib/constitution.ts', { './companion-instructions': instructions }), './companion-instructions': instructions }),
    '@/lib/companion-time': load('lib/companion-time.ts', { 'server-only': {} }),
    '@/lib/explore-adaptive': load('lib/explore-adaptive.ts', {}),
    '@/lib/ai-preview-sample': load('lib/ai-preview-sample.ts', { 'server-only': {} }),
  }, { process: { env: {} } });
  const post = body => route.POST(new Request('http://localhost/api/admin/settings/try', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { post, calls };
}

test('Try it is admin-only, same-origin, validates the draft and the sample question', async () => {
  assert.equal((await tryRoute({ admin: false }).post({ settings: defaults(), assistant: 'chat', message: 'Hi' })).status, 403);
  assert.equal((await tryRoute({ origin: false }).post({ settings: defaults(), assistant: 'chat', message: 'Hi' })).status, 403);
  const r = tryRoute();
  const bad = defaults(); bad.behavior.chat.style.tone = 'angry';
  assert.equal((await r.post({ settings: bad, assistant: 'chat', message: 'Hi' })).status, 400);
  assert.equal((await r.post({ settings: defaults(), assistant: 'admin', message: 'Hi' })).status, 400);
  assert.equal((await r.post({ settings: defaults(), assistant: 'chat', message: '' })).status, 400);
  assert.equal(r.calls.length, 0);
});

test('Try it runs the unsaved draft on the fictional learner only, without storing at OpenAI', async () => {
  const r = tryRoute();
  const draft = defaults();
  draft.instructions.persona = 'You are Preview Persona.';
  draft.behavior.chat.knowledge.health = false;
  const response = await r.post({ settings: draft, assistant: 'chat', message: 'How do I make a video call?' });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.reply, 'Sample reply');
  const call = r.calls[0];
  assert.equal(call.store, false);
  assert.ok(call.instructions.includes('You are Preview Persona.') && call.instructions.includes('Daw Sample'));
  assert.ok(!call.instructions.includes('MEDICAL INFORMATION'), 'switched-off health is not sent');
  assert.equal(body.instructions, call.instructions, 'admin sees exactly what was sent');
  const help = tryRoute(); const h = defaults(); h.behavior.help.knowledge.homeInternet = true;
  await help.post({ settings: h, assistant: 'help', message: 'Where is my router?' });
  assert.equal(JSON.parse(help.calls[0].input).homeInternet.wifiNetworkName, 'SampleHome-5G');
});
