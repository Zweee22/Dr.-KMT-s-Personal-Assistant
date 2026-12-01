// Test stand-ins for @astryxdesign/core components.
//
// The real package is ESM + StyleX and cannot load inside the node:vm test sandboxes. These
// fakes are hook-free function components that render the native element each Astryx
// component stands for, translating Astryx props (label, isDisabled, onChange(value, e)…) to
// native ones. Because they add no hooks, the order-based React hook fakes keep working, and
// because they return real React elements, renderToStaticMarkup tests work too.
//
// Use:
//   import {astryxModule, nodes} from './helpers/astryx-fakes.mjs';
//   require: name => deps[name] ?? astryxModule(name)
//   nodes(tree) // walks the tree, expanding Astryx fakes into their native elements
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const React = require('react');
const h = React.createElement;

const pick = (props, keys) => Object.fromEntries(keys.filter(k => props[k] !== undefined).map(k => [k, props[k]]));
const passthrough = props => ({
  ...Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-') || k.startsWith('aria-'))),
  ...pick(props, ['id', 'role', 'lang', 'ref', 'className', 'hidden', 'tabIndex', 'title', 'onSubmit', 'onScroll']),
});

const field = (tag, props, extra = {}) => h('label', null, props.label,
  h(tag, {
    ...passthrough(props),
    ...pick(props, ['type', 'value', 'placeholder', 'rows', 'maxLength', 'autoComplete', 'inputMode', 'autoFocus', 'min', 'max', 'onKeyDown', 'onBlur', 'onFocus', 'list']),
    readOnly: props.isReadOnly,
    name: props.htmlName ?? props.name,
    disabled: props.isDisabled,
    required: props.isRequired,
    'aria-invalid': props.status?.type === 'error' || props['aria-invalid'] || undefined,
    onChange: e => props.onChange?.(e.target.value, e),
    ...extra,
  }), props.description);

const check = (props, role) => h('label', null,
  h('input', {
    ...passthrough(props),
    type: 'checkbox', role, checked: props.value === true, disabled: props.isDisabled,
    name: props.htmlName,
    onChange: e => props.onChange?.(e.target.checked, e),
  }), props.label, props.description);

const button = props => props.href ? h('a', { ...passthrough(props), href: props.href, onClick: props.onClick }, props.children ?? props.label) : h('button', {
  ...passthrough(props),
  ...pick(props, ['onClick', 'form', 'name', 'value', 'autoFocus', 'onKeyDown']),
  type: props.type ?? 'button',
  disabled: props.isDisabled || undefined,
  'aria-label': props.isIconOnly ? props.label : props['aria-label'],
  'aria-pressed': props.isPressed ?? props['aria-pressed'],
}, props.children ?? (props.isIconOnly ? undefined : props.label));

const FAKES = {
  Button: button,
  IconButton: props => button({ ...props, isIconOnly: true }),
  ToggleButton: button,
  TextInput: props => field('input', props),
  NumberInput: props => field('input', { ...props, type: 'number' }),
  TextArea: props => field('textarea', props),
  Switch: props => check(props, 'switch'),
  CheckboxInput: props => check(props),
  // Selector: a native <select>, so tests read options and call onChange with the chosen value.
  Selector: props => h('label', null, props.label, h('select', { ...passthrough(props), value: props.value ?? '', disabled: props.isDisabled, onChange: e => props.onChange?.(e.target.value) }, (props.options ?? []).map(o => typeof o === 'string' ? h('option', { key: o, value: o }, o) : h('option', { key: o.value, value: o.value }, o.label)))),
  DateInput: props => field('input', { ...props, type: 'date', onChange: (value, e) => props.onChange?.(value || undefined, e) }),
  TimeInput: props => field('input', { ...props, type: 'time', onChange: (value, e) => props.onChange?.(value || undefined, e) }),
  Heading: props => h(`h${props.accessibilityLevel ?? props.level ?? 2}`, passthrough(props), props.children),
  Text: props => h(props.as ?? 'span', passthrough(props), props.children),
  Link: props => h('a', { ...passthrough(props), ...pick(props, ['href', 'target', 'rel', 'onClick']), 'aria-label': props.label ?? props['aria-label'] }, props.children ?? props.label),
  AspectRatio: props => h('div', passthrough(props), props.children),
  Lightbox: props => props.isOpen ? h('div', { role: 'dialog', 'aria-label': props.media?.alt }) : null,
  Banner: props => h('div', passthrough(props), props.title, props.description, props.children, props.endContent),
  BottomSheet: props => props.isOpen ? h('div', { ...passthrough(props), role: 'dialog', 'aria-label': props.label }, props.children) : null,
  ChatMessage: props => h('div', passthrough(props), props.name ? h('span', null, props.name) : null, props.children),
  ChatMessageBubble: props => h('p', passthrough(props), props.children),
  Dialog: props => h('dialog', { ...passthrough(props), open: props.isOpen }, props.children),
  AlertDialog: props => h('dialog', { ...passthrough(props), open: props.isOpen }, props.title, props.description, props.children),
  Badge: props => h('span', passthrough(props), props.label),
  Token: props => h('span', passthrough(props), props.label),
  TopNav: props => h('header', null, props.heading, props.startContent, props.children, props.centerContent, props.endContent),
  // The chat composer: the input, voice (sendActions) and the send button as plain elements.
  ChatLayout: props => h('div', null, props.children, props.composer),
  ChatComposer: props => h('div', null, props.drawer, props.headerActions, props.input, props.sendActions, props.sendButton),
  ChatComposerInput: props => h('textarea', { id: props.id, placeholder: props.placeholder, value: props.value ?? '', disabled: props.isDisabled, 'aria-label': props.label, 'data-max-rows': props.maxRows, onChange: e => props.onChange?.(e.target.value) }),
  Layout: props => h('div', null, props.header, props.content, props.footer),
  AppShell: props => h('div', null, props.topNav, props.sideNav, props.mobileNav?.content, h('main', null, props.children)),
  SideNav: props => h('nav', null, props.header, props.topContent, props.children, props.footer),
  ClickableCard: props => h(props.href ? 'a' : 'button', { ...passthrough(props), href: props.href, type: props.href ? undefined : 'button', onClick: props.onClick, 'aria-label': props.label }, props.children),
  List: props => h(props.listStyle === 'decimal' ? 'ol' : 'ul', { ...passthrough(props), start: props.start }, props.header, props.children),
  ListItem: props => h('li', passthrough(props), props.href ? h('a', { href: props.href }, props.label) : props.onClick ? h('div', { onClick: props.onClick }, props.label) : props.label, props.description, props.endContent),
  Collapsible: props => h('div', passthrough(props), props.trigger, props.children),
  MetadataList: props => h('dl', passthrough(props), props.children),
  MetadataListItem: props => h('div', passthrough(props), h('dt', null, props.label), h('dd', null, props.children)),
  ProgressBar: props => h('progress', { value: props.value ?? 0, max: props.max ?? 100, 'aria-label': props.label }),
  Icon: () => null,
};

const generic = props => h(typeof props.as === 'string' ? props.as : 'div', passthrough(props), props.children);
const cache = new Map();

function fake(name) {
  if (!cache.has(name)) {
    const render = FAKES[name] ?? generic;
    const component = props => render(props ?? {});
    component.displayName = `Astryx${name}`;
    component.__astryxFake = name;
    cache.set(name, component);
  }
  return cache.get(name);
}

/** A stand-in for one `@astryxdesign/*` import path (every named export is a fake component). */
export function astryxModule(path) {
  // Icon glyphs used with Astryx's <Icon> render nothing in tests.
  if (path === 'lucide-react') return new Proxy({}, { get: (_, name) => (name === '__esModule' ? true : typeof name === 'string' ? () => null : undefined) });
  // The shell's back arrow (<CompanionBack/>) is a plain element in tests: tests find it and read or call its props.
  // Portal line art (glyphs) renders as plain named elements; topic helpers return a slug.
  if (path === '@/app/ui/portal/line-art') return new Proxy({}, { get: (_, name) => name === '__esModule' ? false : name === 'topicSlug' || name === 'topicFromTitle' ? (topic => String(topic).toLowerCase().replaceAll(' ', '-')) : String(name) });
  if (path === './companion-back') return { __esModule: true, default: 'companion-back', useCompanionBackValue: () => null };
  if (typeof path !== 'string' || !path.startsWith('@astryxdesign/')) return undefined;
  return new Proxy({}, {
    get: (_, name) => (name === '__esModule' ? true : typeof name === 'string' ? fake(name) : undefined),
  });
}

/** Every element in a tree, with Astryx fakes expanded into the native elements they render. */
export function nodes(node) {
  if (node == null || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  // A fake's rendered element already contains its children, so walk that instead.
  if (node.type?.__astryxFake) return [node, ...nodes(node.type(node.props))];
  return [node, ...nodes(node.props?.children)];
}

/** Text content of a tree, including text inside Astryx fakes. */
export function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node.type?.__astryxFake) return textOf(node.type(node.props));
  return textOf(node.props?.children);
}
