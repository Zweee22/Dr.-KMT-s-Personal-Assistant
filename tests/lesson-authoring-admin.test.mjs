import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { schema, instructions, defaults } from './helpers/app-settings-fake.mjs';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? astryxModule(name), ...extra });
  return exports;
}
function hooks() {
  const states = []; let index = 0;
  const react = {
    useState: initial => { const i = index++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
    useEffect: () => {},
  };
  return { react, states, reset: () => { index = 0; } };
}
const find = (tree, pred) => nodes(tree).find(pred);
const byLabel = (tree, label) => find(tree, n => n.props?.label === label);
const Card = load('app/admin/settings/lesson-authoring-card.tsx', { 'react/jsx-runtime': jsx, '@/lib/app-settings-schema': schema }).default;

test('LessonAuthoringCard shows limits, the eight category switches and the topic boxes, and edits each', () => {
  const changes = [];
  const value = defaults().lessonAuthoring;
  const tree = Card({ value, onChange: v => changes.push(v) });
  assert.equal(byLabel(tree, 'AI drafts per caregiver per day').props.value, 8);
  assert.equal(byLabel(tree, 'AI drafts per day, whole app').props.value, 100);
  for (const label of ['Google Maps', 'Google Translate', 'Grab', 'Uber', 'Food ordering', 'Online payments', 'Hotel booking', 'Other']) assert.equal(byLabel(tree, label).props.value, true, label);
  for (const label of ['Also allowed topics', 'Blocked topics', 'Message for a blocked topic']) assert.equal(byLabel(tree, label).props.value, '', label);
  assert.match(find(tree, n => n.props?.title === 'Topics').props.hint, /never ask for passwords/i);
  byLabel(tree, 'AI drafts per caregiver per day').props.onChange(0);
  assert.equal(changes.at(-1).dailyPerCaregiver, 0);
  byLabel(tree, 'Grab').props.onChange(false);
  assert.equal(changes.at(-1).categories.grab, false);
  assert.equal(changes.at(-1).categories.uber, true);
  byLabel(tree, 'Also allowed topics').props.onChange('How to use Slow Tech');
  assert.equal(changes.at(-1).allowedTopics, 'How to use Slow Tech');
  byLabel(tree, 'Blocked topics').props.onChange('Crypto trading');
  assert.equal(changes.at(-1).blockedTopics, 'Crypto trading');
  byLabel(tree, 'Message for a blocked topic').props.onChange('Not in this program.');
  assert.equal(changes.at(-1).blockedReply, 'Not in this program.');
});

test('SettingsEditor has an "AI lesson creation" tab with the card, counting its changes', () => {
  const h = hooks();
  const data = { installed: true, limitsConfigurable: true, version: 3, settings: defaults(), defaults: defaults(), history: [] };
  h.states[0] = data; h.states[1] = defaults();
  const Editor = load('app/admin/settings/settings-editor.tsx', {
    'react/jsx-runtime': jsx, react: h.react, '@/lib/app-settings-schema': schema, '@/lib/companion-instructions': instructions,
    '@/app/ui/states/unsaved-guard': { UnsavedChangesGuard: 'unsaved-guard' }, './try-it': { default: 'try-it' }, '../admin-page': { default: 'admin-page' },
    './voice-card': { default: 'voice-card' }, './lesson-authoring-card': { default: 'lesson-authoring-card' },
  }, { structuredClone: v => JSON.parse(JSON.stringify(v)) }).default;
  const render = () => { h.reset(); return Editor(); };
  let tree = render();
  assert.ok(find(tree, n => n.props?.value === 'authoring' && n.props?.label === 'AI lesson creation'));
  h.states[2] = 'authoring';
  tree = render();
  const card = find(tree, n => n.type === 'lesson-authoring-card');
  assert.equal(JSON.stringify(card.props.value), JSON.stringify(defaults().lessonAuthoring));
  card.props.onChange({ ...card.props.value, dailyPerCaregiver: 3 });
  tree = render();
  assert.equal(find(tree, n => n.type === 'lesson-authoring-card').props.value.dailyPerCaregiver, 3);
  assert.equal(find(tree, n => n.props?.value === 'authoring' && n.props?.label === 'AI lesson creation').props.endContent.props.label, 1);
});
