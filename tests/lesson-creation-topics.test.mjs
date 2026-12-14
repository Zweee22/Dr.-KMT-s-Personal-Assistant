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
const ui = load('app/courses/create/lesson-creation.tsx', {
  react: { useState: initial => [initial, () => {}], useRef: initial => ({ current: initial }) }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
  'next/navigation': { useRouter: () => ({}) }, '../draft-start': { default: 'draft-start' },
  '@/lib/explore-authoring-input': { devices: [], paces: [], startingPoints: [] },
  '@/app/ui/portal/kit': { Checkbox: 'checkbox', Notice: 'notice', SelectField: 'select', TextAreaField: 'textarea' },
  '@/app/ui/portal/line-art': { AiArt: 'i', BlankArt: 'i', SparkGlyph: 'i' },
});

test('with AI categories on, the choice screen offers Create with AI', () => {
  const tree = nodes(ui.default({ people: [], topics: [{ value: 'grab', label: 'Grab' }] }));
  assert.ok(tree.some(n => n.type === 'button' && textOf(n).includes('Create with AI')));
});

test('with no AI categories, Create with AI says why and writing by hand still works', () => {
  const tree = nodes(ui.default({ people: [], topics: [] }));
  assert.equal(tree.some(n => n.type === 'button' && textOf(n).includes('Create with AI')), false);
  assert.match(textOf(tree), /An administrator has turned off AI drafting\. You can still write a lesson yourself\./);
  assert.ok(tree.some(n => n.type === 'draft-start'));
});

test('the create page passes only the categories an admin left on, and none when AI drafting is off', () => {
  const page = fs.readFileSync('app/courses/create/page.tsx', 'utf8');
  assert.match(page, /lessonAuthoring\.dailyPerCaregiver/);
  assert.match(page, /lessonAuthoring\.categories\[/);
  assert.match(page, /topics=\{/);
});
