import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

// Messages from my caregiver (docs/Companion_Layout.md, Inbox template): two panes on laptops, one at a time on
// tablets and phones. `lg:` classes decide which pane shows, so the tests check the classes and the shell's back arrow.
const now = '2026-11-25T10:00:00Z';
const thread = { id: 't1', status: 'open', unread: false, createdAt: now, lastMessageAt: now, context: { lessonTitle: 'Connect to Wi-Fi', step: 2, stepCount: 5, question: 'Do you see the network?', answer: null }, messages: [{ id: 'm1', from: 'parent', body: 'Help', createdAt: now }] };
function mount(fetchImpl = async () => Response.json({ ok: true })) {
  const states = [], effects = []; let s = 0, r = 0; const refs = [];
  const react = { useState(v) { const i = s++; if (!(i in states)) states[i] = v; return [states[i], n => { states[i] = typeof n === 'function' ? n(states[i]) : n; }]; }, useRef(v) { return (refs[r++] ??= { current: v }); }, useEffect: fn => effects.push(fn), useCallback: fn => fn };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/assistant/caregiver-messages.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => ({ react, 'react/jsx-runtime': jsx, '@/app/push-toggle': { default: 'push-toggle' }, './companion-back': { default: 'companion-back' } }[name] ?? astryxModule(name)), crypto: { randomUUID: () => 'id' }, requestAnimationFrame: fn => fn(), document: { getElementById: () => null }, fetch: fetchImpl, setInterval: () => 0, clearInterval() {}, window: { addEventListener() {}, removeEventListener() {} } });
  const render = () => { s = r = 0; effects.length = 0; return nodes(exports.default({ language: 'en' })); };
  return { render, states, effectsList: effects, async runEffects() { for (const fn of [...effects]) await fn(); await new Promise(resolve => setTimeout(resolve, 0)); } };
}
const mountWithFetch = fetchImpl => mount(fetchImpl);
const stacks = tree => tree.filter(n => n.type?.__astryxFake === 'VStack' && typeof n.props.className === 'string');

test('the list pane shows alone on a phone until a message is open, and always beside it on a laptop', () => {
  const m = mount(); m.render(); m.states[0] = [thread]; // threads loaded, none open
  let tree = m.render();
  const list = stacks(tree).find(n => n.props['aria-labelledby'] === 'caregiver-messages-title');
  assert.ok(/\blg:w-96\b/.test(list.props.className)); assert.ok(!/\bhidden\b/.test(list.props.className), 'list visible on every size while nothing is open');
  const placeholder = stacks(tree).find(n => /hidden/.test(n.props.className) && /lg:flex/.test(n.props.className));
  assert.equal(textOf(placeholder), 'Choose a message to read it.', 'laptops see a prompt where the message will open');
  assert.ok(!tree.some(n => n.type === 'companion-back'));
});

test('an open message hides the list below 1024px, registers a mobile-only back arrow, and stays beside the list on laptops', () => {
  const m = mount(); m.render(); m.states[0] = [thread]; m.states[1] = 't1';
  const tree = m.render();
  const list = stacks(tree).find(n => n.props['aria-labelledby'] === 'caregiver-messages-title');
  assert.ok(/\bhidden lg:flex\b/.test(list.props.className), 'list hidden on phones, shown on laptops');
  const back = tree.find(n => n.type === 'companion-back');
  assert.equal(back.props.mobileOnly, true); assert.equal(back.props.title, 'Connect to Wi-Fi'); assert.equal(back.props.label, 'All messages');
  back.props.onClick(); assert.equal(m.states[1], null, 'the back arrow returns to the list');
  const detail = stacks(tree).find(n => n.props['aria-labelledby'] === 'caregiver-thread-title');
  assert.ok(!/\bhidden\b/.test(detail.props.className));
  assert.ok(tree.some(n => n.type === 'li' && n.props['aria-current'] !== undefined || n.props?.isSelected === true), 'the open message is marked in the list');
});

test('a reply without a threads list shows the load error instead of crashing', async () => {
  const m = mountWithFetch(async () => Response.json({}));
  m.render(); await m.runEffects(); const tree = m.render();
  assert.ok(tree.some(n => n.props?.role === 'alert' && textOf(n).includes('could not be loaded')));
});
