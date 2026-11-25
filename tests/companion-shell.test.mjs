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
const items = [{ id: 'home', label: 'Learning Home', icon: 'x' }, { id: 'explore', label: 'Explore', icon: 'x' }];
function render(extra = {}) {
  const calls = [];
  registered = extra.registered ?? null; delete extra.registered;
  const tree = nodes(Shell({ appName: 'Care Companion', personName: 'Daw Mya', menuLabel: 'Menu', items, current: 'home', onSelect: id => calls.push(['select', id]), title: 'Hello, Daw Mya!', askLabel: 'Ask a Question', onAsk: () => calls.push(['ask']), showAsk: true, logout: 'logout-row', contentWidth: 1100, children: 'screen', ...extra }));
  return { tree, calls };
}
const asks = tree => tree.filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-ask'] !== undefined);

test('tablet/phone Ask is a floating button hidden on laptops; the sidebar Ask is laptop-only', () => {
  const { tree, calls } = render();
  const [sidebar, floating] = [asks(tree).find(n => /hidden lg:inline-flex/.test(n.props.className)), asks(tree).find(n => /lg:hidden/.test(n.props.className))];
  assert.ok(sidebar && floating); assert.equal(asks(tree).length, 2);
  assert.equal(floating.props.elevation, 'med'); assert.ok(/\bfixed\b/.test(floating.props.className));
  floating.props.onClick(); sidebar.props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['ask'], ['ask']]));
});

test('showAsk=false removes both Ask buttons (chat and lessons)', () => assert.equal(asks(render({ showAsk: false }).tree).length, 0));

test('the app bar is hidden on laptops and shows the menu button on main screens', () => {
  const { tree } = render();
  const bar = tree.find(n => n.type?.__astryxFake === 'TopNav'); assert.ok(bar);
  const wrapper = tree.find(n => n.type?.__astryxFake === 'VStack' && /lg:hidden/.test(n.props.className || '') && nodes(n).includes(bar)); assert.ok(wrapper, 'app bar sits in an lg:hidden wrapper');
  assert.ok(tree.some(n => n.type?.__astryxFake === 'MobileNavToggle')); assert.ok(!tree.some(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined));
});

test('inner screens swap the menu button for a back arrow that runs the back action', () => {
  let went = 0; const { tree } = render({ back: { label: 'Back to Games', onClick: () => went++ } });
  assert.ok(!tree.some(n => n.type?.__astryxFake === 'MobileNavToggle'));
  const backs = tree.filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined); assert.ok(backs.length >= 1);
  assert.equal(backs[0].props.label, 'Back to Games'); backs[0].props.onClick(); assert.equal(went, 1);
});

test('the title shows in the app bar; the laptop page header only on Home or inner screens', () => {
  assert.equal(textOf(render().tree.find(n => n.type?.__astryxFake === 'TopNav').props.heading), 'Hello, Daw Mya!');
  const header = tree => tree.find(n => n.type?.__astryxFake === 'LayoutHeader');
  assert.ok(header(render({ hasWideHeader: true }).tree)); assert.equal(header(render().tree), undefined);
  const inner = render({ back: { label: 'Back', onClick() {} } }).tree; assert.ok(header(inner));
  assert.ok(/hidden lg:flex/.test(nodes(header(inner)).find(n => n.type?.__astryxFake === 'HStack').props.className));
});

test('menu items select, mark the current screen, and the shell is script-free (no media-query hook)', () => {
  const { tree, calls } = render({ current: 'explore' });
  const rows = tree.filter(n => n.type?.__astryxFake === 'SideNavItem');
  assert.equal(JSON.stringify(rows.map(r => [r.props.label, r.props.isSelected])), JSON.stringify([['Learning Home', false], ['Explore', true]]));
  rows[0].props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['select', 'home']]));
  assert.ok(!/useMediaQuery|useEffect|useState/.test(fs.readFileSync('app/assistant/companion-shell.tsx', 'utf8'))); // the layout switch is CSS
});

test('a screen can register the back arrow and its own title (<CompanionBack/>); the shell prop wins', () => {
  let went = 0; const registeredBack = { label: 'Games', title: '♠ Digital Maps', onClick: () => went++ };
  const { tree } = render({ registered: registeredBack });
  const back = tree.find(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-back'] !== undefined);
  assert.equal(back.props.label, 'Games'); back.props.onClick(); assert.equal(went, 1);
  assert.equal(textOf(tree.find(n => n.type?.__astryxFake === 'TopNav').props.heading), '♠ Digital Maps');
  assert.ok(!tree.some(n => n.type?.__astryxFake === 'MobileNavToggle'));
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
