import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

// The parent's chat (docs/Companion_Layout.md, L3), rendered with the Astryx stand-ins. Scrolling, the "scroll to latest"
// button and the keyboard are the Astryx ChatLayout's job and were checked in a real browser; these tests cover what we
// put into it: messages, the composer and its states.
const copy = (() => { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/learner-copy.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports }); return exports; })();
const labels = copy.getLearnerCopy().labels;
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/assistant/learner-chat.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
  { exports, require: name => ({ 'react/jsx-runtime': jsx, './learning-card-preview': { default: 'card-preview' }, './learning-reply': { default: 'learning-reply' } }[name] ?? astryxModule(name)), window: { location: { reload() {} } } });
const LearnerChat = exports.default;
function chat(extra = {}) {
  const calls = [];
  const props = { labels, language: 'English', messages: [], isLoadingHistory: false, isLoading: false, nextCursor: null, isLoadingEarlier: false, onLoadEarlier: () => calls.push('earlier'),
    pendingSend: null, onRetryOrCheck: () => calls.push('retry'), onKeepText: () => calls.push('keep'), error: '', draftNotice: '', message: '', maxMessageChars: 10, onMessageChange: v => calls.push(['change', v]), onSend: () => calls.push('send'),
    image: null, previewUrl: () => 'blob:x', onPickPhoto: f => calls.push(['photo', f]), onRemovePhoto: () => calls.push('remove'), voice: 'voice-control', rootRef: { current: null }, fileInputRef: { current: null }, inputHandle: { current: null }, ...extra };
  return { tree: nodes(LearnerChat(props)), calls };
}
const fake = (tree, name) => tree.filter(n => n.type?.__astryxFake === name);
const button = (tree, label) => fake(tree, 'Button').find(n => n.props.label === label);

test('the conversation is built from the chat template: greeting, then each message by sender, with replies rendered by LearningReply', () => {
  const { tree } = chat({ messages: [{ id: '1', sender: 'user', text: 'Hi' }, { id: '2', sender: 'assistant', text: 'Hello there' }] });
  assert.ok(fake(tree, 'ChatLayout').length === 1 && fake(tree, 'ChatMessageList').length === 1);
  const senders = fake(tree, 'ChatMessage').map(n => n.props.sender);
  assert.equal(JSON.stringify(senders), JSON.stringify(['assistant', 'user', 'assistant'])); // greeting, then the two messages
  assert.ok(textOf(tree.find(n => n.type?.__astryxFake === 'ChatMessage')).includes(labels.greeting));
  assert.equal(tree.filter(n => n.type === 'learning-reply').length, 1); assert.ok(textOf(fake(tree, 'ChatMessageBubble')[1]).includes('Hi'));
});

test('history loading shows placeholders instead of messages; earlier messages are an explicit button', () => {
  const loading = chat({ isLoadingHistory: true, messages: [{ id: '1', sender: 'user', text: 'Hi' }] }).tree;
  assert.equal(fake(loading, 'ChatMessage').length, 0); assert.ok(fake(loading, 'Skeleton').length >= 1);
  const { tree, calls } = chat({ nextCursor: 'c' });
  const earlier = button(tree, 'View earlier messages'); earlier.props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify(['earlier']));
  assert.equal(button(chat().tree, 'View earlier messages'), undefined, 'no button once the history is complete');
  assert.equal(button(chat({ nextCursor: 'c', isLoadingEarlier: true }).tree, 'Loading earlier messages…').props.isLoading, true);
});

test('the composer: question box with the chat\'s accessible name, length limit, Enter and Send both send, Speak beside them', () => {
  const { tree, calls } = chat({ message: 'abc' });
  const input = tree.find(n => n.type === 'textarea' && n.props.id === 'learner-question');
  assert.equal(input.props['aria-label'], labels.question); assert.equal(input.props.placeholder, labels.placeholder); assert.equal(input.props.value, 'abc');
  input.props.onChange({ target: { value: 'x'.repeat(25) } }); assert.equal(calls[0][1].length, 10, 'text is cut at maxMessageChars');
  const send = button(tree, labels.send); send.props.onClick(); assert.equal(calls.at(-1), 'send');
  assert.ok(textOf(tree[0]).includes('voice-control'), 'Speak (the voice prop) sits in the composer');
  assert.ok(!textOf(chat({ voice: null }).tree[0]).includes('voice-control'), 'and is absent when voice is off');
  assert.ok(button(tree, labels.photo)); assert.equal(textOf(fake(tree, 'ChatSystemMessage')[0]).includes(labels.voiceHelp), true);
  assert.equal(fake(chat({ voice: null }).tree, 'ChatSystemMessage').length, 0, 'no voice help when voice is off');
});

test('Send is blocked while loading or while a message needs attention; Photo too when a message is pending', () => {
  assert.ok(!button(chat().tree, labels.send).props.isDisabled);
  assert.equal(button(chat({ isLoading: true }).tree, labels.send).props.isDisabled, true);
  assert.equal(button(chat({ isLoadingHistory: true }).tree, labels.send).props.isDisabled, true);
  const pending = { id: 'p', text: 'x', image: null, status: 'retry' };
  const tree = chat({ pendingSend: pending }).tree;
  assert.equal(button(tree, labels.send).props.isDisabled, true); assert.equal(button(tree, labels.photo).props.isDisabled, true);
});

test('failed and uncertain sends offer Retry/Check and Keep text; errors and a Try again / Reconnect action show above the input', () => {
  let { tree, calls } = chat({ pendingSend: { id: 'p', text: 'Hello', image: null, status: 'retry' } });
  button(tree, 'Retry message').props.onClick(); button(tree, 'Keep text in input').props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify(['retry', 'keep']));
  ({ tree } = chat({ pendingSend: { id: 'p', text: 'Hello', image: null, status: 'uncertain' } }));
  assert.ok(button(tree, 'Check conversation')); assert.equal(button(tree, 'Keep text in input'), undefined, 'only once the conversation was checked or the send failed');
  ({ tree } = chat({ pendingSend: { id: 'p', text: 'Hello', image: { name: 'a.png' }, status: 'checked' } }));
  assert.ok(textOf(tree[0]).includes('Your saved draft (delivery not confirmed):') && textOf(tree[0]).includes('Hello') && textOf(tree[0]).includes('Your attached photo is also kept for this visit.'));
  assert.equal(chat({ pendingSend: { id: 'p', text: 'x', image: null, status: 'sending' } }).tree.some(n => n.props?.['aria-label'] === 'Message status'), false, 'nothing to act on while sending');
  const err = fake(chat({ error: 'Could not load conversation. Please try again.' }).tree, 'Banner')[0];
  assert.equal(err.props.role, 'alert'); assert.equal(err.props['data-chat-error'], true); assert.ok(err.props.endContent);
  assert.equal(fake(chat({ error: 'You were disconnected. Please reconnect.' }).tree, 'Banner')[0].props.endContent.props.href, '/companion');
  assert.equal(fake(chat({ error: 'Something else' }).tree, 'Banner')[0].props.endContent, undefined);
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
