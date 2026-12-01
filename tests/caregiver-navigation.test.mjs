import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes } from './helpers/astryx-fakes.mjs';

function load(path, deps = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
   compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
 }).outputText, { exports, require: name => deps[name] ?? astryxModule(name), URLSearchParams, AbortController });
 return exports;
}

test('caregiver header highlights exactly one destination and links the same three areas on every page', () => {
 const Header = load('app/ui/caregiver-header.tsx', {
   'react/jsx-runtime': jsx, '@/app/companion-logo': { default: 'logo' }, '@/app/home-account': { default: 'account' },
   'next/link': { default: 'a' }, '@/app/ui/portal/kit': { Brand: 'brand' },
 }).default;
 for (const [active, expected] of [['explore','/'],['courses','/courses'],['people','/dashboard']]) {
   const items = nodes(Header({ active })).filter(node => node.type === 'a');
   assert.deepEqual(items.map(node => node.props.children), ['Explore','My courses','My people']);
   assert.deepEqual(items.filter(node => node.props['aria-current'] === 'page').map(node => node.props.href), [expected]);
 }
});

test('the account menu exposes real password settings and restricts Administration to approved administrators', () => {
 let states = [], index = 0;
 const account = load('app/home-account.tsx', {
   'react/jsx-runtime': jsx,
   react: { useState: value => {
     const slot = index++;
     states[slot] ??= value;
     return [states[slot], next => { states[slot] = next; }];
   } },
   'next/link': { default: 'a' },
   '@/app/ui/portal/line-art': new Proxy({}, { get: (_, key) => String(key) }),
   '@/app/dashboard/change-password': { default: 'change-password' },
   '@/lib/supabase/client': {},
 }).default;
 const text = node => [].concat(node.props.children).filter(part => typeof part === 'string').join('');
 for (const [approved, administrator, labels] of [
   [false, true, ['Caregiver access','Log out']],
   [true, false, ['Account settings','Log out']],
   [true, true, ['Account settings','Administration','Log out']],
 ]) {
   states = []; index = 0;
   const tree = nodes(account({ approved, administrator, globalLogout: false }));
   assert.equal(text(tree.find(node => node.type === 'summary')), 'Account');
   const items = tree.filter(node => node.props?.role === 'menuitem');
   assert.deepEqual(items.map(text), labels);
   if (approved) {
     items[0].props.onClick();
     index = 0;
     const opened = nodes(account({ approved, administrator, globalLogout: false }));
     assert.equal(opened.find(node => node.type === 'dialog').props.open, true);
     assert.ok(opened.some(node => node.type === 'change-password'));
   }
 }
});

test('profile shared lessons scope both lists to the selected person and keep private management on the existing course page', () => {
 const Component = load('app/dashboard/shared-lessons-section.tsx', {
   'react/jsx-runtime': jsx, './course-library-section': { default: 'recommendations' },
 }).default;
 const privateShares = [
   { grant: 'one', profileId: 'first', courseId: 'course-a', title: 'Map practice', version: 2 },
   { grant: 'two', profileId: 'second', courseId: 'course-b', title: 'Phone practice', version: 1 },
 ];
 const tree = nodes(Component({ profileId: 'first', privateShares }));
 assert.equal(tree.find(node => node.type === 'recommendations').props.profileId, 'first');
 assert.deepEqual(tree.filter(node => node.type === 'a').map(node => node.props.href), ['/courses/published/course-a']);
 assert.equal(nodes(Component({ privateShares })).filter(node => node.type === 'a').length, 2);
});

test('legacy shared courses redirects to the protected household overview', async () => {
 const page = load('app/courses/page.tsx', {
   'react/jsx-runtime': jsx, 'next/navigation': { redirect: destination => { throw Error(destination); } },
 }).default;
 await assert.rejects(page({ searchParams: Promise.resolve({ section: 'shared' }) }), /\/dashboard\?view=shared/);
});

test('catalogue groups search and language inside the form and carries typed searches into a language change', () => {
 const calls = [];
 const query = load('app/learn/catalogue-query.ts');
 const router = { useRouter: () => ({ push: (...args) => calls.push(args) }) };
 const Language = load('app/learn/course-language.tsx', {
   'react/jsx-runtime': jsx, 'next/navigation': router, './catalogue-query': query,
 }).default;
 const Search = load('app/learn/course-search.tsx', {
   'react/jsx-runtime': jsx, 'next/navigation': router, './catalogue-query': query,
   './course-language': { default: 'language-filter' }, react: { useState: () => [' Maps ', () => {}] },
 }).default;
 for (const path of ['/', '/learn']) {
   const form = Search({ path, search: '', language: 'en' });
   const fields = nodes(form);
   assert.equal(form.type, 'form');
   form.props.onSubmit({ preventDefault() {} });
   assert.equal(calls.at(-1)[0], `${path}?q=Maps&language=en`);
   const control = fields.find(node => node.type === 'language-filter');
   const selector = nodes(Language(control.props)).find(node => node.type === 'select');
   selector.props.onChange({ target: { value: 'my' } });
   assert.equal(calls.at(-1)[0], `${path}?q=Maps&language=my`);
 }
});

test('ordinary recommendation withdrawal remains scoped to the selected profile', async () => {
 const calls = [];
 let slot = 0;
 const data = {
   courses: [], recipients: [], recommendations: [
     { id: 'own', profileId: 'first', title: 'First recommendation', recipient: 'First', version: 1 },
     { id: 'other', profileId: 'second', title: 'Second recommendation', recipient: 'Second', version: 2 },
   ],
 };
 const exports = {};
 const { outputText } = ts.transpileModule(fs.readFileSync('app/dashboard/course-library-section.tsx', 'utf8'), {
   compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
 });
 const deps = {
   'react/jsx-runtime': jsx,
   react: { useEffect() {}, useState: v => [slot++ === 0 ? data : v, () => {}] },
 };
 vm.runInNewContext(outputText, { exports, require: name => deps[name] ?? astryxModule(name),
   fetch: async (url, options) => { calls.push([url, options.method, JSON.parse(options.body)]); return { ok: true }; },
 });
 const tree = nodes(exports.default({ sharedOnly: true, profileId: 'first' }));
 const withdraw = tree.filter(node => node.type === 'button' && node.props.children === 'Withdraw');
 assert.equal(withdraw.length, 1);
 await withdraw[0].props.onClick();
 assert.deepEqual(calls, [['/api/profiles/first/explore', 'DELETE', { id: 'own' }]]);
});

test('private share summaries recheck the current grant and owner without returning lesson contents', async () => {
 const reads = [];
 const session = { from: table => ({
   select: columns => ({ eq: async (field, owner) => {
     reads.push([table, columns, field, owner]);
     return { data: [{ id: 'person', name: 'Test person', language: 'my' }] };
   } }),
 }) };
 const read = load('app/dashboard/private-shares.ts', {
   '@/lib/explore-approved-server': { exploreLanguage: value => value },
   '@/lib/explore-private': { resolvePrivateGrant: async (_db, profile, grant, language) => {
     assert.equal(profile, 'person');
     assert.equal(language, 'my');
     if (grant === 'revoked') return null;
     return { edition: { owner_id: grant === 'other' ? 'other-owner' : 'owner', course_id: 'course', version: 3 },
       lesson: { guide: { title: 'Lesson', steps: [{ instruction: 'Private instructions' }] } } };
   } },
   '@/lib/explore-recommendations': { listRecommendations: async () =>
     ['active','revoked','other'].map(id => ({ id, private_edition_id: id })) },
   '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({}) },
 }).privateSharedLessons;
 const rows = JSON.parse(JSON.stringify(await read(session, 'owner')));
 assert.equal(reads[0][2], 'caregiver_id');
 assert.equal(reads[0][3], 'owner');
 assert.deepEqual(rows, [{ grant: 'active', profileId: 'person', person: 'Test person', courseId: 'course', title: 'Lesson', version: 3 }]);
});
