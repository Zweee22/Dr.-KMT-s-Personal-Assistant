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
const items = [{ id: 'home', label: 'Home', icon: 'x' }, { id: 'explore', label: 'Explore', icon: 'x' }];
function render(extra = {}) {
  const calls = [];
  registered = extra.registered ?? null; delete extra.registered;
  const tree = nodes(Shell({ appName: 'Care Companion', personName: 'Daw Mya', menuLabel: 'Menu', items, current: 'home', onSelect: id => calls.push(['select', id]), title: 'Hello, Daw Mya!', askLabel: 'Ask a Question', onAsk: () => calls.push(['ask']), showAsk: true, logout: 'logout-row', logoutButton: 'logout-button', homeBack: { label: 'Back to Home', onClick: () => calls.push(['home']) }, contentWidth: 1200, children: 'screen', ...extra }));
  return { tree, calls };
}
const asks = tree => tree.filter(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-ask'] !== undefined);

test('laptops: a top bar with big labelled Home, Ask a Question and Log out buttons; tablets and phones: a floating Ask button', () => {
  const { tree, calls } = render();
  const bar = tree.find(n => n.type?.__astryxFake === 'VStack' && /hidden lg:flex/.test(n.props.className || '') && nodes(n).some(m => m.type?.__astryxFake === 'TopNav'));
  assert.ok(bar, 'the laptop top bar is hidden below 1024px');
  const inBar = nodes(bar), wideAsk = asks(inBar)[0], floating = asks(tree).find(n => /lg:hidden/.test(n.props.className || ''));
  assert.equal(asks(tree).length, 2); assert.ok(wideAsk && floating);
  assert.equal(wideAsk.props.size, 'lg'); assert.equal(wideAsk.props.variant, 'primary');
  assert.equal(floating.props.elevation, 'med'); assert.ok(/\bfixed\b/.test(floating.props.className));
  const home = inBar.find(n => n.type?.__astryxFake === 'Button' && n.props['data-companion-home'] !== undefined);
  assert.equal(home.props.label, 'Home'); assert.equal(home.props.size, 'lg');
  assert.ok(textOf(bar).includes('logout-button'), 'Log out is a top-bar button'); assert.ok(textOf(bar).includes('Care Companion') && textOf(bar).includes('Daw Mya'));
  wideAsk.props.onClick(); floating.props.onClick(); home.props.onClick(); assert.equal(JSON.stringify(calls), JSON.stringify([['ask'], ['ask'], ['select', 'home']]));
  assert.ok(!tree.some(n => n.type?.__astryxFake === 'SideNav'), 'no sidebar on any screen size');
});

test('the laptop Ask button can be hidden on its own (the chat) without removing the floating one', () => {
  const tree = render({ showAskWide: false }).tree;
  assert.equal(asks(tree).length, 1); assert.ok(/lg:hidden/.test(asks(tree)[0].props.className));
});

test('showAsk=false removes the floating Ask (lessons); the top-bar Ask stays unless showAskWide is false too (chat)', () => {
  assert.equal(asks(render({ showAsk: false, showAskWide: true }).tree).length, 1);
  assert.equal(asks(render({ showAsk: false }).tree).length, 0, 'showAskWide follows showAsk unless set');
  assert.equal(asks(render({ showAsk: false, showAskWide: false }).tree).length, 0);
});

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
  // Drawer rows are DrawerItem elements (each closes the drawer, then selects).
  const rows = tree.filter(n => typeof n.type === 'function' && n.type.name === 'DrawerItem');
  assert.equal(JSON.stringify(rows.map(r => [r.props.item.label, r.props.isSelected])), JSON.stringify([['Home', false], ['Explore', true]]));
  assert.ok(tree.some(n => n.type?.__astryxFake === 'MobileNav'), 'the menu is the drawer for tablets and phones');
  rows[0].props.onSelect(rows[0].props.item.id); assert.equal(JSON.stringify(calls), JSON.stringify([['select', 'home']]));
  assert.ok(!/useMediaQuery|useEffect|useState/.test(fs.readFileSync('app/assistant/companion-shell.tsx', 'utf8'))); // the layout switch is CSS
  assert.match(fs.readFileSync('app/assistant/companion-shell.tsx', 'utf8'), /closeMobileNav\(\); onSelect\(item\.id\)/, 'choosing a drawer row closes the drawer');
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
