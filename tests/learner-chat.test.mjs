import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

// The parent's chat (docs/acceptance/Companion_Redesign.md, C4) in plain markup. Scrolling the page to the newest
// message and keeping the reading position are assistant-client's job (tests/companion-history.test.mjs) and the sticky
// message box was checked in a real browser; these tests cover the messages, the composer and its states.
const copy = (() => { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/learner-copy.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports }); return exports; })();
const labels = copy.getLearnerCopy().labels;
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/assistant/learner-chat.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
  { exports, require: name => ({ 'react/jsx-runtime': jsx, './learning-card-preview': { default: 'card-preview' }, './learning-reply': { default: 'learning-reply' }, 'next/link': { default: 'a' }, '@/app/ui/portal/line-art': new Proxy({}, { get: (_, k) => k === '__esModule' ? false : String(k) }) }[name] ?? astryxModule(name)), window: { location: { reload() {} } } });
const LearnerChat = exports.default;
function chat(extra = {}) {
  const calls = [];
  const props = { labels, language: 'English', messages: [], isLoadingHistory: false, isLoading: false, nextCursor: null, isLoadingEarlier: false, onLoadEarlier: () => calls.push('earlier'),
    pendingSend: null, onRetryOrCheck: () => calls.push('retry'), onKeepText: () => calls.push('keep'), error: '', draftNotice: '', message: '', maxMessageChars: 10, onMessageChange: v => calls.push(['change', v]), onSend: () => calls.push('send'),
    image: null, previewUrl: () => 'blob:x', onPickPhoto: f => calls.push(['photo', f]), onRemovePhoto: () => calls.push('remove'), voice: 'voice-control', rootRef: { current: null }, fileInputRef: { current: null }, inputHandle: { current: null }, ...extra };
  return { tree: nodes(LearnerChat(props)), calls };
}
const button = (tree, label) => tree.find(n => n.type === 'button' && (n.props['aria-label'] === label || textOf(n) === label));
const messagesOf = tree => tree.filter(n => n.type === 'li' && n.props['data-sender']);
const bubbles = tree => tree.filter(n => n.props?.className === 'pt-bubble');

test('the conversation: greeting, then each message by sender, with replies rendered by LearningReply', () => {
  const { tree } = chat({ messages: [{ id: '1', sender: 'user', text: 'Hi' }, { id: '2', sender: 'assistant', text: 'Hello there' }] });
  assert.equal(tree.filter(n => n.type === 'ol' && n.props['data-chat-scroll'] !== undefined).length, 1, 'one conversation list');
  const senders = messagesOf(tree).map(n => n.props['data-sender']);
  assert.equal(JSON.stringify(senders), JSON.stringify(['assistant', 'user', 'assistant'])); // greeting, then the two messages
  assert.ok(textOf(messagesOf(tree)[0]).includes(labels.greeting));
  assert.equal(tree.filter(n => n.type === 'learning-reply').length, 1); assert.ok(textOf(bubbles(tree)[1]).includes('Hi'));
});

test('history loading shows placeholders instead of messages; earlier messages are an explicit button', () => {
  const loading = chat({ isLoadingHistory: true, messages: [{ id: '1', sender: 'user', text: 'Hi' }] }).tree;
  assert.equal(messagesOf(loading).length, 0); assert.ok(loading.filter(n => String(n.props?.className).includes('pt-skel')).length >= 1);
  const { tree, calls } = chat({ nextCursor: 'c' });
  const earlier = button(tree, 'View earlier messages'); earlier.props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify(['earlier']));
  assert.equal(button(chat().tree, 'View earlier messages'), undefined, 'no button once the history is complete');
  assert.equal(button(chat({ nextCursor: 'c', isLoadingEarlier: true }).tree, 'Loading earlier messages…').props['aria-busy'], true);
});

test('the composer: question box with the chat\'s accessible name, length limit, Enter and Send both send, Speak beside them', () => {
  const { tree, calls } = chat({ message: 'abc' });
  const input = tree.find(n => n.type === 'textarea' && n.props.id === 'learner-question');
  assert.equal(input.props['aria-label'], labels.question); assert.equal(input.props.placeholder, labels.placeholder); assert.equal(input.props.value, 'abc');
  input.props.onChange({ target: { value: 'x'.repeat(25) } }); assert.equal(calls[0][1].length, 10, 'text is cut at maxMessageChars');
  const send = button(tree, labels.send); send.props.onClick(); assert.equal(calls.at(-1), 'send');
  assert.ok(textOf(tree[0]).includes('voice-control'), 'Speak (the voice prop) sits in the composer');
  assert.ok(!textOf(chat({ voice: null }).tree[0]).includes('voice-control'), 'and is absent when voice is off');
  const system = t => t.filter(n => n.props?.['data-chat-system'] !== undefined);
  assert.ok(button(tree, labels.photo)); assert.equal(textOf(system(tree)[0]).includes(labels.voiceHelp), true);
  assert.equal(system(chat({ voice: null }).tree).length, 0, 'no voice help when voice is off');
  const enter = { key: 'Enter', shiftKey: false, nativeEvent: {}, preventDefault() {} };
  input.props.onKeyDown(enter); assert.equal(calls.at(-1), 'send', 'Enter sends'); input.props.onKeyDown({ ...enter, shiftKey: true }); assert.equal(calls.filter(c => c === 'send').length, 2, 'Shift+Enter does not');
});

test('Send is blocked while loading or while a message needs attention; Photo too when a message is pending', () => {
  assert.ok(!button(chat().tree, labels.send).props.disabled);
  assert.equal(button(chat({ isLoading: true }).tree, labels.send).props.disabled, true);
  assert.equal(button(chat({ isLoadingHistory: true }).tree, labels.send).props.disabled, true);
  const pending = { id: 'p', text: 'x', image: null, status: 'retry' };
  const tree = chat({ pendingSend: pending }).tree;
  assert.equal(button(tree, labels.send).props.disabled, true); assert.equal(button(tree, labels.photo).props.disabled, true);
});

test('failed and uncertain sends offer Retry/Check and Keep text; errors and a Try again / Reconnect action show above the input', () => {
  let { tree, calls } = chat({ pendingSend: { id: 'p', text: 'Hello', image: null, status: 'retry' } });
  button(tree, 'Retry message').props.onClick(); button(tree, 'Keep text in input').props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify(['retry', 'keep']));
  ({ tree } = chat({ pendingSend: { id: 'p', text: 'Hello', image: null, status: 'uncertain' } }));
  assert.ok(button(tree, 'Check conversation')); assert.equal(button(tree, 'Keep text in input'), undefined, 'only once the conversation was checked or the send failed');
  ({ tree } = chat({ pendingSend: { id: 'p', text: 'Hello', image: { name: 'a.png' }, status: 'checked' } }));
  assert.ok(textOf(tree[0]).includes('Your saved draft (delivery not confirmed):') && textOf(tree[0]).includes('Hello') && textOf(tree[0]).includes('Your attached photo is also kept for this visit.'));
  assert.equal(chat({ pendingSend: { id: 'p', text: 'x', image: null, status: 'sending' } }).tree.some(n => n.props?.['aria-label'] === 'Message status'), false, 'nothing to act on while sending');
  const errorOf = t => t.find(n => n.props?.['data-chat-error'] !== undefined);
  const err = errorOf(chat({ error: 'Could not load conversation. Please try again.' }).tree);
  assert.equal(err.props.role, 'alert'); assert.ok(nodes(err).some(n => n.type === 'button' && textOf(n) === 'Try again'));
  assert.ok(nodes(errorOf(chat({ error: 'You were disconnected. Please reconnect.' }).tree)).some(n => n.type === 'a' && n.props.href === '/companion'));
  assert.ok(!nodes(errorOf(chat({ error: 'Something else' }).tree)).some(n => n.type === 'button' || n.type === 'a'), 'no action for other errors');
});

test('a chosen photo shows with a Remove button; the file chooser and the draft notice work', () => {
  const file = { name: 'p.png' };
  const { tree, calls } = chat({ image: file, draftNotice: 'Your existing draft has been kept.' });
  assert.equal(tree.find(n => n.type === 'img' && n.props.alt === labels.selectedPhoto).props.src, 'blob:x');
  button(tree, labels.removePhoto).props.onClick(); assert.equal(calls.at(-1), 'remove');
  assert.ok(textOf(tree[0]).includes('Your existing draft has been kept.'));
  const input = tree.find(n => n.type === 'input' && n.props.type === 'file'); assert.equal(input.props.accept, 'image/jpeg,image/png,image/webp');
  input.props.onChange({ target: { files: [file] } }); assert.deepEqual(calls.at(-1)[1], file);
  let clicked = 0; const { tree: t2 } = chat({ fileInputRef: { current: { click: () => clicked++ } } }); button(t2, labels.photo).props.onClick(); assert.equal(clicked, 1);
});

test('saved reference photos: a placeholder while loading, "Photo unavailable" on failure, the picture when ready; live images and card previews show', () => {
  const messages = [
    { id: 'a', sender: 'assistant', text: 'one', hasReferencePhoto: true },
    { id: 'b', sender: 'assistant', text: 'two', hasReferencePhoto: true, photoUnavailable: true },
    { id: 'c', sender: 'assistant', text: 'three', hasReferencePhoto: true, referencePhoto: { dataUrl: 'data:image/png;base64,x', name: 'router.png' } },
    { id: 'd', sender: 'user', text: 'with image', image: { name: 'live.png' } },
    { id: 'e', sender: 'assistant', text: 'card', cardPreviews: [{ id: 'clubs-10' }] },
  ];
  const { tree } = chat({ messages }); const all = textOf(tree[0]);
  assert.ok(all.includes('Loading photo…') && all.includes('Photo unavailable') && all.includes('Reference photo: router.png'));
  assert.equal(tree.filter(n => n.type === 'img').map(n => n.props.alt).sort().join('|'), ['Reference photo: router.png', 'Uploaded'].join('|'));
  assert.equal(tree.filter(n => n.type === 'card-preview').length, 1);
});

test('while a reply is awaited the chat shows a status bubble: replying, or checking after an uncertain send', () => {
  const replying = textOf(chat({ isLoading: true, pendingSend: { id: 'p', text: 'x', image: null, status: 'sending' } }).tree[0]);
  assert.ok(replying.includes('Care Companion is replying…'));
  assert.ok(textOf(chat({ isLoading: true, pendingSend: null }).tree[0]).includes('Checking conversation…'));
});
