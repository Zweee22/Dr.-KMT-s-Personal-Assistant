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
    { exports, require: name => { if (name in deps) return deps[name]; const fake = astryxModule(name); if (fake) return fake; throw new Error(`unmocked ${name}`); }, ...extra });
  return exports;
}
const learner = load('lib/learner-copy.ts');
const copy = load('lib/explore-copy.ts', { './learner-copy': learner });

function render(elapsedSeconds, language = 'English') {
  // Order-based hook fake: useState returns the elapsed value; effects are not run.
  const react = { ...React, useState: () => [elapsedSeconds, () => {}], useEffect: () => {} };
  const Progress = load('app/assistant/generation-progress.tsx', { react, '@/lib/explore-copy': copy, 'react/jsx-runtime': jsx }).default;
  return renderToStaticMarkup(React.createElement(Progress, { language, onCancel() {}, onReadyMade() {} }));
}

test('generation progress shows honest elapsed time, never a finished bar, and a lighter path only when slow', () => {
  const early = render(5);
  assert.match(early, /role="status">Preparing your guide…</);
  assert.match(early, /5 s · Usually takes 10–20 seconds\./);
  assert.ok(!early.includes('ready-made'), 'no lighter path yet');
  assert.match(early, />Cancel</);
  const slow = render(45);
  assert.match(slow, /taking longer than usual/);
  assert.match(slow, /Choose a ready-made lesson/);
  assert.match(slow, /<progress[^>]*value="95"/, 'bar stops short of complete');
  assert.match(render(25, 'Burmese'), /ပြင်ဆင်ပြီးသား သင်ခန်းစာ ရွေးမယ်/);
});
