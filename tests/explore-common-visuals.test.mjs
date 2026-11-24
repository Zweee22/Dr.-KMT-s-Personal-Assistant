import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => deps[name], Date });
  return exports;
}
const registry = load('lib/explore-visuals.ts');
const matcher = load('lib/explore-visual-matching.ts', { './explore-visuals': registry });
const now = new Date('2026-11-24T18:00:00Z');
const context = { application: 'other', device: 'unknown', visualIntent: 'recognize-settings', instruction: 'Look for Settings, often represented by a gear.' };
const concepts = registry.exploreVisuals.filter(a => a.conceptTerms);

test('ten original conceptual assets exist with provenance, localized alternatives and no interface or external content', () => {
  assert.equal(concepts.length, 10);
  for (const asset of concepts) {
    assert.equal(asset.device, 'any'); assert.equal(asset.application, 'any');
    assert.equal(asset.kind, 'illustration'); assert.ok(asset.reviewedBy && asset.origin && asset.reuseBasis && asset.attribution);
    assert.ok(asset.description.en && asset.description.my);
    const svg = fs.readFileSync(`public${asset.path}`, 'utf8');
    assert.ok(svg.includes('not an app icon or a device screenshot'));
    assert.ok(!/<script|<image|<foreignObject|(?:href|src)=/i.test(svg));
  }
});

test('common concepts cross supported apps without changing app-specific matches', () => {
  for (const application of ['other', 'google-maps', 'google-translate', 'grab']) {
    assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...context, application }, undefined, now), 'concept-settings-v1');
  }
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...context, application: 'unsupported-app' }, undefined, now), null);
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { application: 'google-maps', device: 'unknown', visualIntent: 'open-app' }, undefined, now), 'google-maps-official-v1');
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { application: 'grab', device: 'unknown', visualIntent: 'open-app' }, undefined, now), null);
});

test('irrelevant or absent concepts never fall back to another generic image', () => {
  for (const instruction of ['Choose a suitable route.', 'Ask your caregiver.', 'A camera is useful.']) {
    for (const action of ['tap', 'search', 'none']) assert.equal(matcher.matchGeneratedExploreVisual(action, { ...context, instruction }, undefined, now), null);
  }
  assert.equal(matcher.matchGeneratedExploreVisual('none', { ...context, instruction: undefined }, undefined, now), null);
});

test('wrong and unknown device, review expiry, pending permission and withdrawn assets fail closed', () => {
  const settings = concepts.find(a => a.id === 'concept-settings-v1');
  for (const patch of [{ device: 'iphone' }, { status: 'withdrawn' }, { permission: 'pending' }, { reviewDue: '2026-11-23' }, { reviewedOn: '2026-11-25' }, { path: 'https://example.test/x.svg' }, { origin: '' }]) {
    assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...context, device: 'android' }, [{ ...settings, ...patch }], now), null);
  }
  const iphone = { ...settings, device: 'iphone' };
  assert.equal(matcher.matchGeneratedExploreVisual('tap', context, [iphone], now), null);
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...context, device: 'iphone' }, [iphone], now), iphone.id);
  assert.equal(matcher.matchGeneratedExploreVisual('tap', context, [], now), null);
});

test('capabilities rank relevant concepts ahead of the 16-entry bound without exposing paths or IDs', () => {
  const filler = Array.from({ length: 30 }, (_, i) => ({ ...concepts[0], id: `filler-${i}`, visualIntent: 'recognize-camera', description: { en: 'Camera concept', my: 'Camera' }, conceptTerms: ['camera'], relatedTerms: [] }));
  const capabilities = matcher.exploreVisualCapabilities('unknown', [...filler, ...registry.exploreVisuals], now, 'Help me find Settings and connect Wi-Fi');
  assert.ok(capabilities.length <= 16);
  assert.ok(capabilities.some(c => c.matches.some(m => m.visualIntent === 'recognize-settings')));
  assert.ok(capabilities.some(c => c.matches.some(m => m.visualIntent === 'recognize-wifi')));
  assert.ok(!capabilities.some(c => c.matches.some(m => m.visualIntent === 'recognize-camera')));
  assert.ok(!JSON.stringify(capabilities).includes('/explore-visuals/'));
  assert.ok(!JSON.stringify(capabilities).includes('concept-settings-v1'));
  for (const capability of capabilities) for (const tags of capability.matches) {
    const id = matcher.matchGeneratedExploreVisual(tags.action, { application: capability.application === 'any' ? 'other' : capability.application, device: 'unknown', visualIntent: tags.visualIntent, instruction: capability.description }, undefined, now);
    assert.ok(id, JSON.stringify(capability));
  }
});

test('popup relevance uses only the selected instruction, including for existing app assets', () => {
  assert.equal(matcher.matchGeneratedExploreVisual('none', { ...context, surface: 'popup' }, undefined, now), 'concept-settings-v1');
  for (const instruction of ['Ask your caregiver.', 'Do not open Settings.', 'Use the camera.']) {
    assert.equal(matcher.matchGeneratedExploreVisual('none', { ...context, instruction, surface: 'popup' }, undefined, now), null);
  }
  const app = { application: 'google-maps', device: 'iphone', visualIntent: 'open-app', surface: 'popup' };
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...app, instruction: 'Tap Google Maps.' }, undefined, now), 'google-maps-official-v1');
  assert.equal(matcher.matchGeneratedExploreVisual('tap', { ...app, instruction: 'Tap Google Translate.' }, undefined, now), null);
});
