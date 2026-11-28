import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as jsx from 'react/jsx-runtime';
import { astryxModule } from './helpers/astryx-fakes.mjs';

function load(file, deps = {}, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => { if (name in deps) return deps[name]; throw new Error(`unmocked ${name}`); }, ...extra });
  return exports;
}
const friendly = load('lib/friendly-error.ts');
const suggest = load('lib/search-suggest.ts');
const html = element => renderToStaticMarkup(element);

test('errors are explained by cause (what, whose, how to fix) in English and Burmese, never raw text', () => {
  assert.equal(friendly.errorCause({ networkError: true }), 'connection');
  assert.equal(friendly.errorCause({ offline: true, status: 500 }), 'connection');
  assert.equal(friendly.errorCause({ status: 429 }), 'limit');
  assert.equal(friendly.errorCause({ code: 'daily_ai_limit', status: 200 }), 'limit');
  assert.equal(friendly.errorCause({ status: 401 }), 'session');
  assert.equal(friendly.errorCause({ status: 403 }), 'permission');
  assert.equal(friendly.errorCause({ status: 400 }), 'input');
  assert.equal(friendly.errorCause({ status: 503 }), 'ours');
  for (const cause of ['connection', 'ours', 'session', 'limit', 'input', 'permission']) for (const lang of ['en', 'my']) {
    const text = friendly.friendlyError(cause, lang);
    assert.ok(text.title && text.whose && text.fix, `${cause}/${lang}`);
  }
  assert.match(friendly.friendlyError('ours').whose, /our fault, not yours/);
});

test('typos are fixed toward known topics; correct spelling and unrelated text get no correction', () => {
  assert.equal(suggest.correctSearch('how do i use googel maps')?.label, 'Use Google Maps');
  assert.equal(suggest.correctSearch('wfi not working')?.label, 'Connect to Wi-Fi');
  assert.equal(suggest.correctSearch('book a grap taxi')?.label, 'Book a Grab Taxi');
  assert.equal(suggest.correctSearch('translte this')?.label, 'Translate text');
  assert.equal(suggest.correctSearch('How do I use Google Maps?'), null, 'already right');
  assert.equal(suggest.correctSearch('make a cake'), null);
  assert.equal(suggest.editDistance('kitten', 'sitting'), 3);
  const next = suggest.nextSearches(suggest.SEARCH_TOPICS[0]);
  assert.equal(next.length, 3); assert.ok(!next.includes(suggest.SEARCH_TOPICS[0]));
});

test('drafts survive in this tab only and return links stay on this site', () => {
  const store = new Map();
  const sessionStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const drafts = load('lib/session-draft.ts', {}, { sessionStorage, encodeURIComponent });
  drafts.saveDraft('chat', 'Hello there'); assert.equal(drafts.readDraft('chat'), 'Hello there');
  drafts.saveDraft('chat', '   '); assert.equal(drafts.readDraft('chat'), '', 'blank clears');
  drafts.saveDraft('x', 'a'); drafts.clearDraft('x'); assert.equal(drafts.readDraft('x'), '');
  const broken = load('lib/session-draft.ts', {}, { sessionStorage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }, encodeURIComponent });
  broken.saveDraft('chat', 'x'); assert.equal(broken.readDraft('chat'), '', 'storage failures never break the page');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil', 'dashboard', null, '/x\u0000y']) assert.equal(drafts.safeNextPath(bad), '/dashboard', String(bad));
  assert.equal(drafts.safeNextPath('/dashboard?tab=photos'), '/dashboard?tab=photos');
  assert.equal(drafts.signInHref('/admin/settings'), '/login?next=%2Fadmin%2Fsettings');
});

test('state views: empty gives a reason and one step, errors say whose fault with retry, success says what happens next, skeletons are labelled', () => {
  const views = load('app/ui/states/state-views.tsx', { 'react/jsx-runtime': jsx, '@/lib/friendly-error': friendly });
  const empty = html(React.createElement(views.EmptyState, { title: 'No photos yet', reason: 'Photos you add appear here.', action: { label: 'Add photo', onClick() {} } }));
  assert.match(empty, /No photos yet/); assert.match(empty, /Photos you add appear here\./); assert.match(empty, />Add photo</);
  const error = html(React.createElement(views.ErrorState, { cause: 'connection', onRetry() {} }));
  assert.match(error, /role="alert"/); assert.match(error, /not something you did/); assert.match(error, />Try again</);
  assert.match(html(React.createElement(views.ErrorState, { cause: 'ours', language: 'my', onRetry() {} })), /ပြန်ကြိုးစားမယ်/);
  const success = html(React.createElement(views.SuccessPanel, { title: 'Sent', reassurance: 'Your caregiver will see it.', next: 'The reply appears in Messages.' }));
  assert.match(success, /role="status"/); assert.match(success, /The reply appears in Messages\./);
  for (const variant of ['list', 'card', 'bubbles', 'step', 'form']) {
    const skeleton = html(React.createElement(views.Skeleton, { variant, label: 'Loading photos' }));
    assert.match(skeleton, /aria-busy="true"/); assert.match(skeleton, /Loading photos/);
  }
  assert.equal(html(React.createElement(views.FieldError, { id: 'pin-error', message: null })), '');
  assert.match(html(React.createElement(views.FieldError, { id: 'pin-error', message: 'Use 4–6 digits.' })), /id="pin-error"[^>]*role="alert"/);
  assert.equal(JSON.stringify(views.fieldProps('pin', 'Use 4–6 digits.')), JSON.stringify({ id: 'pin', 'aria-invalid': true, 'aria-describedby': 'pin-error' }));
  assert.equal(JSON.stringify(views.fieldProps('pin')), JSON.stringify({ id: 'pin' }));
});

test('offline banner appears only when offline and says what still works; permission help gives a way back', () => {
  const makeReact = online => ({ ...React, useSyncExternalStore: () => online });
  for (const online of [true, false]) {
    const offline = load('app/ui/states/offline.tsx', { react: makeReact(online), 'react/jsx-runtime': jsx, '@astryxdesign/core/Banner': astryxModule('@astryxdesign/core/Banner') });
    const out = html(React.createElement(offline.OfflineBanner, { stillWorks: 'Card games still work.' }));
    if (online) assert.equal(out, ''); else { assert.match(out, /You are offline/); assert.match(out, /Card games still work\./); assert.match(out, /stays here/); }
  }
  const permission = load('app/ui/states/permission-help.tsx', { 'react/jsx-runtime': jsx, ...Object.fromEntries(['Banner','List','Text','VStack'].map(n => ['@astryxdesign/core/' + n, astryxModule('@astryxdesign/core/' + n)])) });
  const mic = html(React.createElement(permission.PermissionHelp, { kind: 'microphone' }));
  assert.match(mic, /only while you hold the Speak button/); assert.match(mic, /iPhone/); assert.match(mic, /type your question instead/);
  assert.match(html(React.createElement(permission.PermissionHelp, { kind: 'notifications', language: 'my' })), /Allow Notifications/);
});

test('Explore no-result view fixes the typo, suggests next searches and offers a new search', () => {
  const view = load('app/assistant/explore-no-results.tsx', { 'react/jsx-runtime': jsx, '@/lib/search-suggest': suggest, ...Object.fromEntries(['Button','HStack','Text','VStack'].map(n => ['@astryxdesign/core/' + n, astryxModule('@astryxdesign/core/' + n)])) }).default;
  const searched = [];
  const typo = html(React.createElement(view, { task: 'how to use googel maps', language: 'en', onSearch: q => searched.push(q), onNewSearch() {} }));
  assert.match(typo, /Did you mean<\/span><button[^>]*>Use Google Maps<\/button><span>\?<\/span>/);
  assert.match(typo, /Or try one of these:/); assert.match(typo, />New search</);
  assert.ok(!/Did you mean[\s\S]*Use Google Maps[\s\S]*Use Google Maps/.test(typo), 'the correction is not repeated in the next searches');
  const plain = html(React.createElement(view, { task: 'bake bread', language: 'my', onSearch() {}, onNewSearch() {} }));
  assert.ok(!plain.includes('ဆိုလိုသည်မှာ'), 'no guess when nothing is close'); assert.match(plain, /အသစ် ရှာမယ်/);
});
