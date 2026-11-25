import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load() {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/companion-ui-language.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports });
  return exports;
}

test('the companion screens use English for every profile while Burmese is paused', () => {
  const { COMPANION_UI_LANGUAGE, companionUiLanguage } = load();
  assert.equal(COMPANION_UI_LANGUAGE, 'en');
  for (const language of ['my', 'Burmese', 'မြန်မာ', 'English', 'en', null, undefined, '']) assert.equal(companionUiLanguage(language), 'en');
});

test('both companion pages route their language through the single switch', () => {
  for (const file of ['app/companion/[pairingId]/page.tsx', 'app/companion/medications/page.tsx']) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(source.includes('companionUiLanguage('), file);
    assert.ok(!/profileLanguage=\{access\.profile\.language\}/.test(source), file + ' must not pass the raw profile language');
  }
});
