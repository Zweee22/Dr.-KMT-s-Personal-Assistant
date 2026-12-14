import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes, textOf } from './helpers/astryx-fakes.mjs';

// The real shell (docs/Companion_Layout.md), rendered with the Astryx stand-ins. Which of the two views shows is
// decided by CSS classes (`lg:` = 1024px), so the tests check the classes, and that nothing needs a script hook.
function load(file, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? ({ 'react/jsx-runtime': jsx }[name]) ?? astryxModule(name) });
  return exports;
}
// The registered back arrow (<CompanionBack/>) is a separate module; tests set it directly.
let registered = null;
const Shell = load('app/assistant/companion-shell.tsx', { './companion-back': { useCompanionBackValue: () => registered }, '@/app/companion-logo': { default: 'companion-logo' }, '@/app/ui/portal/kit': { Wordmark: Object.assign(props => props.alt, { __astryxFake: true }) }, '@/app/ui/portal/line-art': new Proxy({}, { get: (_, key) => String(key) }) }).default;
const items = [{ id: 'home', label: 'Home', icon: 'x' }, { id: 'chat', label: 'Ask', icon: 'x' }, { id: 'explore', label: 'Explore', icon: 'x' }];
function render(extra = {}) {
  const calls = [];
  registered = extra.registered ?? null; delete extra.registered;
  const tree = nodes(Shell({ appName: 'Slow Tech', personName: 'Daw Mya', menuLabel: 'Menu', items, current: 'home', onSelect: id => calls.push(['select', id]), title: 'Hello, Daw Mya!', accountMenu: 'account-menu', accountMenuSmall: 'account-menu-small', homeBack: { label: 'Back to Home', onClick: () => calls.push(['home']) }, children: 'content', ...extra }));
  return { tree, calls };
}
// The two bars are plain <header> elements marked data-companion-bar; CSS shows one per screen size (1024px).
const barOf = (tree, kind) => tree.find(n => n.type === 'header' && n.props['data-companion-bar'] === kind);
const titleOf = bar => textOf(nodes(bar).find(n => n.props?.role === 'heading'));
const css = fs.readFileSync('app/ui/portal/portal.css', 'utf8');

test('laptops: a top bar with the app name, the account menu (name) and Log out; no sidebar, no drawer', () => {
  const { tree } = render();
  const bar = barOf(tree, 'wide'); assert.ok(bar, 'the laptop top bar');
  assert.match(bar.props.className, /\bis-wide\b/); assert.match(css, /\.pt-cbar\.is-wide, \.pt-cwide-head \{ display: none; \}/, 'hidden below 1024px');
  assert.ok(textOf(bar).includes('Slow Tech') && textOf(bar).includes('account-menu'), 'logo/name and the account menu (which holds Log out)');
  assert.ok(!tree.some(n => n.type === 'aside' || n.props?.['data-companion-drawer'] !== undefined), 'no sidebar and no drawer on any screen size');
  assert.ok(!tree.some(n => n.props?.['data-companion-ask'] !== undefined), 'Ask lives on Home and in the bottom bar, not in the top bar');
});

test('tablets and phones: a slim top bar with the app name and the account menu icon (which holds Log out), hidden on laptops', () => {
  const { tree } = render();
  const bar = barOf(tree, 'narrow'); assert.ok(bar); assert.match(bar.props.className, /\bis-narrow\b/);
  assert.match(css, /\.pt-cbar\.is-narrow, \.pt-cbottom \{ display: none; \}/, 'hidden on laptops');
  assert.equal(titleOf(bar), 'Slow Tech'); assert.ok(textOf(bar).includes('account-menu-small'));
});

test('tablets and phones: a bottom bar with the main places; the current one is marked, choosing one selects it', () => {
  const { tree, calls } = render({ current: 'explore' });
  const bar = tree.find(n => n.props?.['data-companion-bottom-bar'] !== undefined); assert.ok(bar); assert.equal(bar.type, 'nav'); assert.equal(bar.props['aria-label'], 'Menu');
  assert.match(css, /\.pt-cbottom \{ position: fixed;/, 'fixed to the bottom');
  const cells = tree.filter(n => n.type === 'button' && n.props['data-bottom-item'] !== undefined);
  assert.equal(JSON.stringify(cells.map(n => [n.props['data-bottom-item'], n.props['aria-current'] ?? null])), JSON.stringify([['home', null], ['chat', null], ['explore', 'page']]));
  cells[1].props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['select', 'chat']]));
  assert.ok(!/useMediaQuery|useEffect|useState/.test(fs.readFileSync('app/assistant/companion-shell.tsx', 'utf8'))); // the layout switch is CSS
});

test('inner screens swap the app name for a back arrow and the screen title', () => {
  let went = 0; const { tree } = render({ back: { label: 'Back to Games', onClick: () => went++ } });
  const appBar = barOf(tree, 'narrow');
  assert.equal(titleOf(appBar), 'Hello, Daw Mya!');
  const backs = tree.filter(n => n.type === 'button' && n.props['data-companion-back'] !== undefined); assert.ok(backs.length >= 1);
  assert.equal(backs[0].props['aria-label'], 'Back to Games'); backs[0].props.onClick(); assert.equal(went, 1);
});

test('the laptop page header shows only on inner screens (Home draws its own greeting)', () => {
  const header = tree => tree.find(n => n.props?.['data-companion-wide-header'] !== undefined);
  assert.equal(header(render().tree), undefined);
  assert.ok(header(render({ hasWideHeader: true }).tree));
  const inner = render({ back: { label: 'Back', onClick() {} } }).tree; assert.ok(header(inner));
  assert.match(header(inner).props.className, /\bpt-cwide-head\b/); assert.ok(css.includes('.pt-cwide-head { display: flex; }'), 'laptops only');
});

test('a screen can register the back arrow and its own title (<CompanionBack/>); the shell prop wins', () => {
  let went = 0; const registeredBack = { label: 'Games', title: '♠ Digital Maps', onClick: () => went++ };
  const { tree } = render({ registered: registeredBack });
  const back = tree.find(n => n.type === 'button' && n.props['data-companion-back'] !== undefined);
  assert.equal(back.props['aria-label'], 'Games'); back.props.onClick(); assert.equal(went, 1);
  assert.ok(titleOf(barOf(tree, 'narrow')).includes('♠ Digital Maps'));
  const own = render({ registered: registeredBack, back: { label: 'Back to Home', onClick() {} } }).tree.find(n => n.type === 'button' && n.props['data-companion-back'] !== undefined);
  assert.equal(own.props['aria-label'], 'Back to Home');
});

test('<CompanionBack/> registers on mount, keeps the latest click handler, and clears on unmount', () => {
  const effects = [], refs = []; let r = 0;
  const react = { useRef: v => (refs[r++] ??= { current: v }), useEffect: fn => effects.push(fn), useSyncExternalStore: (_subscribe, get) => get() };
  const mod = load('app/assistant/companion-back.tsx', { react });
  const mount = props => { r = 0; effects.length = 0; mod.default(props); return effects.map(fn => fn()); };
  assert.equal(mod.useCompanionBackValue(), null);
  let first = 0, second = 0;
  let cleanups = mount({ label: 'Games', title: 'T', onClick: () => first++ }); // [latest-handler effect, register effect]
  assert.equal(mod.useCompanionBackValue().label, 'Games'); assert.equal(mod.useCompanionBackValue().title, 'T');
  mount({ label: 'Games', title: 'T', onClick: () => second++ }); // a re-render with a new handler: the registered action calls the newest
  mod.useCompanionBackValue().onClick(); assert.equal(first, 0); assert.equal(second, 1);
  cleanups.filter(fn => typeof fn === 'function').forEach(fn => fn()); assert.equal(mod.useCompanionBackValue(), null);
});

test('a mobile-only back arrow (message beside its list) shows in the app bar but adds no laptop page header', () => {
  const header = tree => tree.find(n => n.props?.['data-companion-wide-header'] !== undefined);
  const mobileOnly = { label: 'All messages', title: 'Connect to Wi-Fi', mobileOnly: true, onClick() {} };
  const { tree } = render({ registered: mobileOnly });
  assert.ok(nodes(barOf(tree, 'narrow')).some(n => n.type === 'button' && n.props['data-companion-back'] !== undefined), 'back arrow in the app bar');
  assert.equal(header(tree), undefined, 'no laptop header or back arrow');
  assert.ok(header(render({ registered: { ...mobileOnly, mobileOnly: false } }).tree), 'a normal inner screen does get the laptop header');
});

test('laptop page header: screens outside the top nav get a big "Back to Home" button; inner screens show their own back button and title', () => {
  const header = tree => tree.find(n => n.props?.['data-companion-wide-header'] !== undefined);
  const backs = tree => nodes(header(tree)).filter(n => n.type === 'button' && n.props['data-companion-back'] !== undefined);
  const label = n => textOf(n);
  const home = render({ current: 'home', hasWideHeader: true }).tree;
  assert.equal(backs(home).length, 0, 'Home has the greeting, no back button'); assert.equal(textOf(header(home)), 'Hello, Daw Mya!');
  assert.equal(header(render({ current: 'explore', title: 'Explore' }).tree), undefined, 'a top-nav place needs no Back to Home (the nav is right there)');
  const main = render({ current: 'health', title: 'My Health' });
  assert.equal(backs(main.tree).length, 1); assert.ok(label(backs(main.tree)[0]).includes('Back to Home'), 'a labelled button, not an icon');
  assert.ok(!textOf(header(main.tree)).includes('My Health') || textOf(header(main.tree)).replace('Back to Home', '') === '', 'a main screen shows no second title (its page has its own heading)');
  backs(main.tree)[0].props.onClick(); assert.equal(JSON.stringify(main.calls), JSON.stringify([['home']]));
  const inner = render({ current: 'explore', title: 'Explore', registered: { label: 'Back to Explore', title: 'How to use Maps', onClick() {} } }).tree;
  assert.ok(label(backs(inner)[0]).includes('Back to Explore')); assert.ok(textOf(header(inner)).includes('How to use Maps'));
});

test('laptop: a top-nav place opened with a back button (Ask from a lesson) shows the button but no title; a lesson keeps its title', () => {
  const header = tree => tree.find(n => n.props?.['data-companion-wide-header'] !== undefined);
  const ask = render({ current: 'chat', title: 'Ask a Question', back: { label: 'Back to guide', onClick() {} } }).tree;
  assert.ok(nodes(header(ask)).some(n => n.type === 'button' && textOf(n).includes('Back to guide')), 'the way back stays');
  assert.ok(!nodes(header(ask)).some(n => n.type === 'h1'), 'no "Ask a Question" title: the nav shows where you are');
  const lesson = render({ current: 'explore', title: 'Explore', registered: { label: 'Leave lesson', title: 'Use Google Maps', onClick() {} } }).tree;
  assert.ok(nodes(header(lesson)).some(n => n.type === 'h1' && textOf(n) === 'Use Google Maps'), 'a lesson shows its name');
});
