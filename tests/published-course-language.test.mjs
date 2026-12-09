import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { nodes, textOf } from './helpers/astryx-fakes.mjs';

const jsx = (type, props, key) => ({ type, props, key });
function render(recipientLanguage) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('app/courses/published/[courseId]/published-course.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require: name => ({
    react: { useState: initial => [initial, () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'next/navigation': { useRouter: () => ({}) }, 'next/link': { default: 'a' },
    '@/app/assistant/explore-adaptive': { default: 'lesson' }, '@/app/ui/portal/kit': { Confirm: 'confirm', Notice: 'notice', SelectField: 'select' },
    '@/app/ui/portal/line-art': { EyeGlyph: 'i', HeartGlyph: 'i', TogetherArt: 'i', TrashGlyph: 'i', UserGlyph: 'i' }, '@/app/assistant/parent-chat.css': {},
  })[name] });
  const editions = [{ id: 'v2', version: 2, language: 'my', archived: false, eligible: true, preview: null }, { id: 'v1', version: 1, language: 'en', archived: false, eligible: true, preview: null }];
  return nodes(exports.default({ courseId: 'c', editions, hasDraft: false, recipients: [{ id: 'p', name: 'Daw Mya', language: recipientLanguage, grant: 'g', editionId: 'v1' }] }));
}

test('latest Burmese edition: an English-set person gets an explanation instead of a silently missing Share button', () => {
  const tree = render('en');
  assert.equal(tree.filter(n => n.type === 'button').some(n => /Share lesson|Update access/.test(textOf(n))), false);
  assert.match(textOf(tree.find(n => n.props?.className === 'pt-hint')), /This edition is in Burmese; Daw Mya’s Slow Tech is in English\..*primary language to Burmese/s);
});

test('same language: Update access is offered and no explanation is shown', () => {
  const tree = render('my');
  assert.ok(tree.filter(n => n.type === 'button').some(n => /Update access/.test(textOf(n))));
  assert.equal(tree.some(n => n.props?.className === 'pt-hint'), false);
});
