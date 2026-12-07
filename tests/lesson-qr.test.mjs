import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { nodes, textOf } from './helpers/astryx-fakes.mjs';

const file = 'app/learn/[language]/[lessonId]/lesson-qr.tsx';
const jsx = (type, props, key) => ({ type, props, key });
function load(react = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, {
    exports, URL, Intl, Error, window: { location: { origin: 'https://slow-tech.net' } },
    require: name => ({
      react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
      'qrcode.react': { QRCodeSVG: 'qr-svg', QRCodeCanvas: 'qr-canvas' },
      '@/app/ui/portal/kit': { Sheet: 'sheet' }, '@/app/ui/portal/line-art': { QrGlyph: 'qr-glyph' },
    })[name],
  });
  return exports;
}
// Order-based hook fake: useState, useState, useRef.
function fixture(language) {
  const states = []; let index = 0;
  const react = {
    useState: initial => { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; },
    useRef: () => ({ current: null }),
  };
  const { default: LessonQr } = load(react);
  return () => { index = 0; return nodes(LessonQr({ path: `/learn/${language}/maps`, title: 'Maps', language, lessonId: 'maps' })); };
}

test('QR button opens a sheet whose QR holds the same lesson link as "Copy lesson link"', () => {
  const render = fixture('en');
  let tree = render();
  assert.equal(tree.some(n => n.type === 'sheet'), false);
  tree.find(n => n.type === 'button').props.onClick();
  tree = render();
  const link = new URL('/learn/en/maps', 'https://slow-tech.net').href;
  assert.equal(tree.find(n => n.type === 'qr-svg').props.value, link);
  assert.equal(tree.find(n => n.type === 'qr-canvas').props.value, link);
  assert.equal(tree.find(n => n.type === 'qr-svg').props.fgColor, '#000000');
  const labels = tree.filter(n => n.type === 'button').map(textOf);
  assert.ok(labels.includes('Download QR card (PNG)'), labels.join('|'));
  tree.filter(n => n.type === 'button').find(n => textOf(n) === 'Close').props.onClick();
  assert.equal(render().some(n => n.type === 'sheet'), false);
});

test('Burmese lessons get Burmese labels and caption', () => {
  const render = fixture('my');
  assert.match(textOf(render().find(n => n.type === 'button')), /QR ကုဒ်/);
  render().find(n => n.type === 'button').props.onClick();
  const tree = render();
  assert.equal(textOf(tree.find(n => n.type === 'figcaption')), 'ဤသင်ခန်းစာကို ဖွင့်ရန် စကင်ဖတ်ပါ');
  assert.ok(tree.filter(n => n.type === 'button').every(n => n.props.lang === 'my'));
});

test('card titles wrap at word boundaries, including Burmese, and cut to the line limit with an ellipsis', () => {
  const { wrapTitle } = load();
  const measure = value => [...value].length; // one unit per character
  assert.deepEqual(JSON.parse(JSON.stringify(wrapTitle('How to make a video call', measure, 12, 3))), ['How to make', 'a video call']);
  const burmese = wrapTitle('ဗီဒီယိုခေါ်ဆိုနည်းကို လေ့လာခြင်း', measure, 12, 3);
  assert.ok(burmese.length > 1 && burmese.every(line => measure(line) <= 12 || !line.includes(' ')), JSON.stringify(burmese));
  assert.equal(burmese.join('').replaceAll(' ', ''), 'ဗီဒီယိုခေါ်ဆိုနည်းကိုလေ့လာခြင်း');
  const cut = wrapTitle('one two three four five six seven eight', measure, 9, 2);
  assert.equal(cut.length, 2);
  assert.ok(cut[1].endsWith('…') && measure(cut[1]) <= 9, JSON.stringify(cut));
});
