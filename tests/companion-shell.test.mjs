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
const Shell = load('app/assistant/companion-shell.tsx', { './companion-back': { useCompanionBackValue: () => registered } }).default;
const items = [{ id: 'home', label: 'Home', icon: 'x' }, { id: 'chat', label: 'Ask', icon: 'x' }, { id: 'explore', label: 'Explore', icon: 'x' }];
function render(extra = {}) {
  const calls = [];
  registered = extra.registered ?? null; delete extra.registered;
  const tree = nodes(Shell({ appName: 'Care Companion', personName: 'Daw Mya', menuLabel: 'Menu', items, current: 'home', onSelect: id => calls.push(['select', id]), title: 'Hello, Daw Mya!', askLabel: 'Ask a Question', onAsk: () => calls.push(['ask']), logoutButton: 'logout-button', homeBack: { label: 'Back to Home', onClick: () => calls.push(['home']) }, contentWidth: 1200, children: 'screen', ...extra }));
  return { tree, calls };
}
const asks = tree => tree.filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-ask'] !== undefined);

test('laptops: a top bar with big labelled Home, Ask a Question and Log out buttons, no sidebar and no drawer', () => {
  const { tree, calls } = render();
  const bar = tree.find(n => n.type?.__astryxFake === 'VStack' && /hidden lg:flex/.test(n.props.className || '') && nodes(n).some(m => m.type?.__astryxFake === 'TopNav'));
  assert.ok(bar, 'the laptop top bar is hidden below 1024px');
  const inBar = nodes(bar), wideAsk = asks(inBar)[0];
  assert.equal(asks(tree).length, 1, 'no floating Ask button any more (Ask is in the bottom bar)'); assert.ok(wideAsk);
  assert.equal(wideAsk.props.size, 'lg'); assert.equal(wideAsk.props.variant, 'primary');
  const home = inBar.find(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-home'] !== undefined);
  assert.equal(home.props.label, 'Home'); assert.equal(home.props.size, 'lg');
  assert.ok(textOf(bar).includes('logout-button'), 'Log out is a top-bar button'); assert.ok(textOf(bar).includes('Care Companion') && textOf(bar).includes('Daw Mya'));
  wideAsk.props.onClick(); home.props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['ask'], ['select', 'home']]));
  assert.ok(!tree.some(n => ['SideNav', 'MobileNav', 'MobileNavToggle'].includes(n.type?.__astryxFake)), 'no sidebar and no drawer on any screen size');
});

test('the laptop Ask button can be hidden on its own (the chat)', () => {
  assert.equal(asks(render({ showAskWide: false }).tree).length, 0);
  assert.equal(asks(render().tree).length, 1);
});

test('tablets and phones: a slim top bar with the app name and Log out, hidden on laptops', () => {
  const { tree } = render();
  const bar = tree.find(n => n.type?.__astryxFake === 'TopNav' && n.props.endContent === 'logout-button'); assert.ok(bar, 'app bar has Log out');
  const wrapper = tree.find(n => n.type?.__astryxFake === 'VStack' && /lg:hidden/.test(n.props.className || '') && nodes(n).includes(bar)); assert.ok(wrapper, 'app bar sits in an lg:hidden wrapper');
  assert.equal(textOf(bar.props.heading), 'Care Companion');
  assert.ok(!tree.some(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined && /lg:hidden/.test(n.props.className || '')));
});

test('tablets and phones: a bottom bar with the main places; the current one is marked, choosing one selects it', () => {
  const { tree, calls } = render({ current: 'explore' });
  const bar = tree.find(n => n.props?.['data-companion-bottom-bar'] !== undefined); assert.ok(bar); assert.ok(/fixed/.test(bar.props.className) && /lg:hidden/.test(bar.props.className), 'fixed to the bottom, hidden on laptops');
  const cells = tree.filter(n => n.type?.__astryxFake === 'ClickableCard' && n.props['data-bottom-item'] !== undefined);
  assert.equal(JSON.stringify(cells.map(n => [n.props['data-bottom-item'], n.props['aria-current'] ?? null])), JSON.stringify([['home', null], ['chat', null], ['explore', 'page']]));
  cells[1].props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['select', 'chat']]));
  assert.ok(!/useMediaQuery|useEffect|useState/.test(fs.readFileSync('app/assistant/companion-shell.tsx', 'utf8'))); // the layout switch is CSS
});

test('inner screens swap the app name for a back arrow and the screen title', () => {
  let went = 0; const { tree } = render({ back: { label: 'Back to Games', onClick: () => went++ } });
  const appBar = tree.find(n => n.type?.__astryxFake === 'TopNav' && n.props.endContent === 'logout-button');
  assert.equal(textOf(appBar.props.heading).includes('Hello, Daw Mya!'), true);
  const backs = tree.filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined); assert.ok(backs.length >= 1);
  assert.equal(backs[0].props.label, 'Back to Games'); backs[0].props.onClick(); assert.equal(went, 1);
});

test('the laptop page header shows only on inner screens (Home draws its own greeting)', () => {
  const header = tree => tree.find(n => n.type?.__astryxFake === 'LayoutHeader');
  assert.equal(header(render().tree), undefined);
  assert.ok(header(render({ hasWideHeader: true }).tree));
  const inner = render({ back: { label: 'Back', onClick() {} } }).tree; assert.ok(header(inner));
  assert.ok(/hidden lg:flex/.test(nodes(header(inner)).find(n => n.type?.__astryxFake === 'HStack').props.className));
});

test('a screen can register the back arrow and its own title (<CompanionBack/>); the shell prop wins', () => {
  let went = 0; const registeredBack = { label: 'Games', title: '♠ Digital Maps', onClick: () => went++ };
  const { tree } = render({ registered: registeredBack });
  const back = tree.find(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined);
  assert.equal(back.props.label, 'Games'); back.props.onClick(); assert.equal(went, 1);
  assert.ok(textOf(tree.find(n => n.type?.__astryxFake === 'TopNav' && n.props.endContent === 'logout-button').props.heading).includes('♠ Digital Maps'));
  const own = render({ registered: registeredBack, back: { label: 'Back to Home', onClick() {} } }).tree.find(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined);
  assert.equal(own.props.label, 'Back to Home');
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
  const header = tree => tree.find(n => n.type?.__astryxFake === 'LayoutHeader');
  const mobileOnly = { label: 'All messages', title: 'Connect to Wi-Fi', mobileOnly: true, onClick() {} };
  const { tree } = render({ registered: mobileOnly });
  assert.ok(tree.some(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined), 'back arrow in the app bar');
  assert.equal(header(tree), undefined, 'no laptop header or back arrow');
  assert.ok(header(render({ registered: { ...mobileOnly, mobileOnly: false } }).tree), 'a normal inner screen does get the laptop header');
});

test('laptop page header: every screen but Home has a big "Back to Home" button; inner screens show their own back button and title', () => {
  const header = tree => tree.find(n => n.type?.__astryxFake === 'LayoutHeader');
  const backs = tree => nodes(header(tree)).filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined);
  const home = render({ current: 'home', hasWideHeader: true }).tree;
  assert.equal(backs(home).length, 0, 'Home has the greeting, no back button'); assert.equal(textOf(header(home)), 'Hello, Daw Mya!');
  const main = render({ current: 'explore', title: 'Explore' });
  assert.equal(backs(main.tree).length, 1); assert.equal(backs(main.tree)[0].props.label, 'Back to Home'); assert.equal(backs(main.tree)[0].props.isIconOnly, undefined, 'a labelled button, not an icon');
  assert.ok(!textOf(header(main.tree)).includes('Explore') || textOf(header(main.tree)).replace('Back to Home', '') === '', 'a main screen shows no second title (its page has its own heading)');
  backs(main.tree)[0].props.onClick(); assert.equal(JSON.stringify(main.calls), JSON.stringify([['home']]));
  const inner = render({ current: 'explore', title: 'Explore', registered: { label: 'Back to Explore', title: 'How to use Maps', onClick() {} } }).tree;
  assert.equal(backs(inner)[0].props.label, 'Back to Explore'); assert.ok(textOf(header(inner)).includes('How to use Maps'));
});
