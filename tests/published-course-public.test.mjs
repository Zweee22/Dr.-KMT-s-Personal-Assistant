import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { nodes, textOf } from './helpers/astryx-fakes.mjs';

const jsx = (type, props, key) => ({ type, props, key });
function load(path, deps) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, Response, Request, URL, require: name => deps[name] });
  return exports;
}
const ui = load('app/courses/published/[courseId]/published-course.tsx', {
  react: { useState: initial => [initial, () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
  'next/navigation': { useRouter: () => ({}) }, 'next/link': { default: 'a' },
  '@/app/assistant/explore-adaptive': { default: 'lesson' }, '@/app/ui/portal/kit': { Confirm: 'confirm', Notice: 'notice', SelectField: 'select' },
  '@/app/ui/portal/line-art': { EyeGlyph: 'i', HeartGlyph: 'i', TogetherArt: 'i', TrashGlyph: 'i', UserGlyph: 'i' }, '@/app/assistant/parent-chat.css': {},
});
const latest = { id: 'v2', version: 2, language: 'my', archived: false, eligible: true, preview: null };
const editions = [latest, { id: 'v1', version: 1, language: 'en', archived: false, eligible: true, preview: null }];
const render = (props) => nodes(ui.PublicAccess({ courseId: 'draft-c', editions, ...props }));
const buttons = tree => tree.filter(n => n.type === 'button').map(textOf);

test('published course passes the public edition to the public section', () => {
  const tree = nodes(ui.default({ courseId: 'draft-c', editions, recipients: [], hasDraft: false, publicEdition: 'v1' }));
  const section = tree.find(n => n.type === ui.PublicAccess);
  assert.equal(section.props.publicEdition, 'v1');
});

test('not public: Make public with the plain-language warning', () => {
  const tree = render({ publicEdition: null });
  assert.deepEqual(buttons(tree), ['Make public']);
  assert.match(textOf(tree), /If you make it public, anyone with the link can see this lesson and its pictures, with your name\./);
});

test('latest edition public: Withdraw and a link to the public lesson in its language', () => {
  const tree = render({ publicEdition: 'v2' });
  assert.deepEqual(buttons(tree), ['Withdraw from public']);
  assert.equal(tree.find(n => n.type === 'a').props.href, '/learn/my/draft-c');
});

test('earlier edition public: the latest can replace it, and the old one can be withdrawn', () => {
  const tree = render({ publicEdition: 'v1' });
  assert.deepEqual(buttons(tree), ['Make public', 'Withdraw from public']);
  assert.equal(tree.find(n => n.type === 'a').props.href, '/learn/en/draft-c');
});

test('archived or ineligible latest edition cannot be made public', () => {
  assert.deepEqual(render({ editions: [{ ...latest, archived: true }], publicEdition: null }), []);
  assert.deepEqual(buttons(render({ editions: [{ ...latest, eligible: false }], publicEdition: null })), []);
});

test('route maps the public actions onto the caregiver RPC', async () => {
  const calls = []; let answer = true;
  const route = load('app/api/explore/private/[courseId]/route.ts', {
    'node:crypto': { randomUUID: () => 'u' },
    '@/lib/caregiver-drafts-server': { caregiverDraftSession: async () => ({ owner: 'o' }) },
    '@/lib/caregiver-draft-content': { draftIdPattern: /^draft-/ },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => true },
    '@/lib/explore-cms': { readCmsBody: async request => request.json(), validateCmsLesson: () => ({}) },
    '@/lib/explore-private': { PRIVATE_EDITION_BUCKET: 'b', privateEdition: async () => null, privateEditionLesson: () => null },
    '@/lib/explore-saved-server': { validSavedId: id => typeof id === 'string' && id.length === 36 },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name, args) => { calls.push([name, args]); return { data: answer, error: null }; } }) },
  });
  const edition = '12345678-1234-1234-1234-123456789abc';
  const post = body => route.POST(new Request('https://x.test/api', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ courseId: 'draft-c' }) });
  assert.equal((await post({ action: 'public', edition })).status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), ['set_caregiver_public_edition', { p_owner: 'o', p_course: 'draft-c', p_edition: edition, p_public: true }]);
  assert.equal((await post({ action: 'unpublic', edition })).status, 200);
  assert.equal(calls[1][1].p_public, false);
  answer = false;
  const refused = await post({ action: 'public', edition });
  assert.equal(refused.status, 409);
  assert.match((await refused.json()).error, /can’t be made public/);
  assert.equal((await post({ action: 'public', edition: 'bad' })).status, 400);
});
