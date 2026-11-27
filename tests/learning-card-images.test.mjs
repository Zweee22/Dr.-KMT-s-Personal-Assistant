import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import * as jsxRuntime from 'react/jsx-runtime';
import { astryxModule, nodes as walkNodes, textOf } from './helpers/astryx-fakes.mjs';

const manifest = JSON.parse(fs.readFileSync('data/card-image-manifest.json', 'utf8'));
const library = JSON.parse(fs.readFileSync('data/care_companion_card_library.json', 'utf8'));

test('all 52 public previews match the reviewed source, correct page and recorded image bytes', async () => {
  assert.equal(manifest.source_sha256, library.verification.source_sha256);
  assert.equal(manifest.images.length, 52);
  assert.equal(new Set(manifest.images.map(image => image.id)).size, 52);
  for (const card of library.cards) {
    const image = manifest.images.find(image => image.id === card.id);
    assert.equal(image.pdf_page, card.pdf_page);
    assert.equal(image.url, `/learning-cards/${manifest.source_sha256.slice(0, 12)}/${card.id}.webp`);
    const bytes = fs.readFileSync(`public${image.url}`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), image.sha256);
    const metadata = await sharp(bytes).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.width, image.width);
    assert.equal(metadata.height, image.height);
    assert.ok(bytes.length < 200_000, card.id);
  }
});

function componentFixture() {
  let failed = false;
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/assistant/learning-card-preview.tsx', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: name => name === 'react' ? { useState: () => [failed, value => { failed = value; }] } : name === 'react/jsx-runtime' ? jsxRuntime : (name.startsWith('./') ? { default: () => null } : astryxModule(name)) });
  const card = { ...manifest.images.find(image => image.id === 'clubs-10'), name: 'Clubs 10 — Staying Connected' };
  return () => walkNodes(exports.default({ card }));
}

test('card image reserves its dimensions and provides an accessible full-size link', () => {
  const render = componentFixture(), nodes = render();
  const link = nodes.find(node => node.type === 'a');
  const image = nodes.find(node => node.type === 'img');
  assert.equal(link.props.href, image.props.src);
  assert.equal(link.props.target, '_blank');
  assert.equal(link.props.rel, 'noopener noreferrer');
  assert.match(link.props['aria-label'], /Open full-size card: Clubs 10/);
  assert.equal(image.props.width, 1000);
  assert.equal(image.props.height, 1400);
  assert.equal(image.props.loading, 'lazy');
  assert.ok(nodes.some(node => node.type?.__astryxFake === 'AspectRatio' && node.props.ratio === 1000 / 1400), 'the image box keeps its 1000 x 1400 proportions');
});

test('a failed image has a visible fallback without removing the full-size link', () => {
  const render = componentFixture();
  render().find(node => node.type === 'img').props.onError();
  const nodes = render();
  assert.ok(!nodes.some(node => node.type === 'img'));
  assert.ok(nodes.some(node => node.props?.role === 'status' && textOf(node).includes('Card preview unavailable')));
  assert.ok(nodes.some(node => node.type === 'a' && node.props.href.endsWith('/clubs-10.webp')));
});
