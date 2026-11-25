import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule, nodes as walkNodes, textOf } from './helpers/astryx-fakes.mjs';

function load(file, dependencies = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, require: name => dependencies[name] ?? ({ react: React, 'react/jsx-runtime': jsx }[name]) ?? astryxModule(name), ...globals,
  });
  return exports;
}
const library = JSON.parse(fs.readFileSync('data/care_companion_card_library.json', 'utf8'));
const images = JSON.parse(fs.readFileSync('data/card-image-manifest.json', 'utf8'));
const catalog = load('lib/learning-catalog.ts', { '../data/care_companion_card_library.json': { default: library }, '../data/card-image-manifest.json': { default: images } });
const copy = load('lib/learner-copy.ts');
const explore = load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'), './explore-visuals': load('lib/explore-visuals.ts') });
const exploreCopy = load('lib/explore-copy.ts', { './learner-copy': copy });
const activities = load('lib/learning-activities.ts');
const nodes = walkNodes;
function hooks(initial = []) {
  const states = [...initial], refs = [], effects = []; let s = 0, r = 0;
  return { states, refs, effects, reset() { s = r = 0; effects.length = 0; }, react: {
    useState(value) { const index = s++; if (!(index in states)) states[index] = value; return [states[index], next => { states[index] = typeof next === 'function' ? next(states[index]) : next; }]; },
    useRef(value) { const index = r++; return refs[index] ??= { current: value }; }, useEffect(fn) { effects.push(fn); }, useLayoutEffect() {},
  } };
}
function experience({ history = [], draft = '', language } = {}) {
  const h = hooks([draft, history, false, false, null, '']);
  const requests = [], windowEvents = {}, documentEvents = {};
  const browserHistory = { state: null, pushState(value) { this.state = value; }, replaceState(value) { this.state = value; }, back() { this.state = null; windowEvents.popstate?.({ state: null }); } };
  const component = load('app/assistant/assistant-client.tsx', { ...uiDeps,
    '@/lib/explore-session': { clearActiveGuide() {}, readActiveGuide() { return null; } },
    react: h.react, './explore': { default: 'explore' }, '@/lib/explore': explore, '@/lib/explore-copy': exploreCopy, 'next/link': { default: 'a' }, '@/lib/companion-history-scroll': { restorePrependedScroll() {} },
    '@/app/companion-logo': { default: 'logo' }, '@/app/ui/states/offline': { OfflineBanner: () => null }, '@/app/ui/states/state-views': { Skeleton: ({ label }) => label }, '@/lib/companion-image-client': { prepareCompanionChatImage: async value => value },
    '@/lib/companion-image-limits': { IMAGE_PAYLOAD_BYTES: 2 * 1024 * 1024 }, '@/lib/chat-limits': { MAX_MESSAGE_CHARS: 4_000 }, './voice-input': { default: 'voice-input' }, './companion-logout': { default: 'options' },
    './learning-card-preview': { default: 'card-preview' }, './learner-home': { default: 'learner-home' }, './card-learning-game': { default: 'learning-explorer' }, './learning-reply': { default: 'learning-reply' }, './reference-information': { default: 'reference-information' }, '@/lib/learner-copy': copy,
  }, {
    Response, FormData, AbortController, URL, setTimeout, clearTimeout,
    fetch: async (url, options) => { requests.push({ url, options }); return Response.json(options?.method === 'POST' ? { reply: 'A reply' } : { messages: history }); },
    window: { history: browserHistory, addEventListener(name, fn) { windowEvents[name] = fn; }, removeEventListener() {} },
    document: { hidden: false, addEventListener(name, fn) { documentEvents[name] = fn; }, removeEventListener() {}, getElementById() { return null; } },
    requestAnimationFrame: fn => fn(),
  });
  const render = () => { h.reset(); return nodes(component.default({ mode: 'end-user', profileName: 'Daw Mya', profileLanguage: language })); };
  return { ...h, requests, windowEvents, documentEvents, browserHistory, render };
}

test('Learning Home opens for new and returning learners without automatically sending anything', async () => {
  for (const history of [[], [{ id: 'saved', sender: 'user', text: 'Earlier question' }]]) {
    const f = experience({ history }), initial = f.render();
    assert.equal(initial.find(node => node.type === 'main').props['data-learner-view'], 'home');
    assert.equal(initial.find(node => node.props?.['data-conversation'] !== undefined).props.hidden, true);
    assert.equal(initial.find(node => node.type === 'learner-home').props.name, 'Daw Mya');
    const effects = [...f.effects]; effects.forEach(fn => fn()); await new Promise(resolve => setTimeout(resolve, 0));
    const tree = f.render(); assert.ok(tree.some(node => node.type === 'learner-home'));
    assert.equal(typeof tree.find(node => node.type === 'learner-home').props.onHealth, 'function');
    assert.equal(f.requests.filter(request => request.options?.method === 'POST').length, 0);
    tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick();
    assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'chat');
    f.windowEvents.pageshow(); assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'home');
    tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick(); f.documentEvents.visibilitychange();
    assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'home');
  }
});

test('navigation preserves drafts; Ask About This Card prepares an editable question without an AI request', async () => {
  const f = experience({ draft: 'Keep my question' });
  f.render().find(node => node.type === 'learner-home').props.onGames();
  const explorer = f.render().find(node => node.type === 'learning-explorer');
  explorer.props.onPrepareQuestion(catalog.catalogCards.find(card => card.id === 'clubs-10'));
  let tree = f.render();
  assert.ok(tree.find(node => node.type === 'textarea').props.value.includes('Keep my question\n\nPlease explain clubs 10.'));
  assert.equal(f.requests.length, 0);
  assert.ok(tree.some(node => node.props?.role === 'status' && String(node.props.children).includes('existing draft')));
  tree.find(node => node.props?.className === 'learning-home-link').props.onClick();
  assert.equal(f.states[0], 'Keep my question\n\nPlease explain clubs 10.');
  assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'cards');
  assert.equal(typeof f.render().find(node => node.type === 'learning-explorer').props.onPrepareQuestion, 'function');
  tree = f.render(); tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick();
  tree = f.render(); tree.find(node => node.type === 'textarea').props.onChange({ target: { value: 'Can we talk about cooking instead?\nI have a question.' } });
  tree = f.render(); assert.equal(tree.find(node => node.type === 'textarea').props.onKeyDown, undefined);
  tree.find(node => node.type === 'button' && node.props.children === 'Send').props.onClick();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].options.body.get('message'), 'Can we talk about cooking instead?\nI have a question.');
  assert.equal(f.requests[0].options.body.has('profileId'), false);
});

test('revised Home has four distinct destinations and a separate floating Ask action', () => {
  const Home = load('app/assistant/learner-home.tsx', uiDeps).default;
  const html = renderToStaticMarkup(React.createElement(Home, { name: 'Mya', labels: copy.getLearnerCopy().labels }));
  for (const text of ['Explore', 'Games', 'My Health', 'My Home', 'What would you like to do?']) assert.ok(html.includes(text));
  for (const text of ['Discover topics through games and cards.', 'Medicines, allergies, and emergency contacts.', 'Wi-Fi, utilities, and household instructions.']) assert.ok(!html.includes(text));
  assert.ok(!html.includes('Continue Learning'));
  const f = experience({ history: [{ id: 'saved', sender: 'assistant', text: 'Earlier conversation' }] });
  let tree = f.render();
  assert.equal(tree.find(node => node.props?.['data-composer'] !== undefined).props.hidden, true);
  assert.ok(tree.some(node => node.props?.['data-floating-chat'] !== undefined));
  tree.find(node => node.type === 'learner-home').props.onHealth();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'reference-information').props.kind, 'health');
  assert.ok(tree.some(node => node.props?.['data-floating-chat'] !== undefined));
  tree.find(node => node.props?.className === 'learning-home-link').props.onClick();
  tree = f.render(); tree.find(node => node.type === 'learner-home').props.onHousehold();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'reference-information').props.kind, 'home');
  tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick();
  tree = f.render(); assert.equal(tree.find(node => node.props?.['data-conversation'] !== undefined).props.hidden, false);
  assert.equal(f.states[1][0].text, 'Earlier conversation');
  assert.equal(f.requests.length, 0);
});

test('the catalog has 13 cards per topic, readable identities and verified unchanged printed content', () => {
  assert.equal(catalog.catalogCards.length, 52);
  for (const topic of catalog.learningTopics) {
    const cards = catalog.catalogCards.filter(card => card.suit === topic.suit);
    assert.equal(cards.length, 13);
    assert.equal(new Set(cards.map(card => card.title)).size, 13);
    for (const card of cards) {
      assert.equal(card.printed_content, library.cards.find(item => item.id === card.id).printed_content);
      assert.ok(card.name.endsWith('of ' + topic.name)); assert.ok(card.title.length > 5);
    }
  }
});

test('topic browsing and suit/rank lookup open the correct detail without sending requests', () => {
  const h = hooks(), prepared = [];
  const Explorer = load('app/assistant/learning-explorer.tsx', { react: h.react, '@/lib/learner-copy': copy, '@/lib/learning-catalog': catalog, '@/lib/learning-activities': activities, './card-image-viewer': { default: 'card-viewer' } }, { requestAnimationFrame: fn => fn() }).default;
  const render = () => { h.reset(); return nodes(Explorer({ onPrepareQuestion: card => prepared.push(card.id) })); };
  let tree = render(); const selects = tree.filter(node => node.type === 'select');
  selects[0].props.onChange({ target: { value: 'clubs' } }); selects[1].props.onChange({ target: { value: '10' } });
  render().find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  tree = render(); assert.equal(tree.find(node => node.type === 'card-viewer').props.card.id, 'clubs-10');
  assert.ok(tree.some(node => node.type === 'p' && node.props.lang === 'en' && node.props.children.includes('Mobile data on')));
  assert.equal(prepared.length, 0);
  tree.find(node => node.type === 'button' && node.props.children === 'Ask About This Card').props.onClick(); assert.deepEqual(prepared, ['clubs-10']);
  tree.find(node => node.type === 'button' && textOf(node).includes('Back')).props.onClick();
  tree = render(); const topics = tree.find(node => node.props?.['data-topic-list'] !== undefined);
  nodes(topics).filter(node => node.type === 'button')[0].props.onClick();
  const cards = nodes(render().find(node => node.props?.['data-card-list'] !== undefined)).filter(node => node.type === 'button');
  assert.equal(cards.length, 13); cards[6].props.onClick();
  assert.equal(render().find(node => node.type === 'card-viewer').props.card.id, 'spades-7');
});

test('reply formatting renders paragraphs, emphasis and lists while escaping HTML and unsafe links', () => {
  const Reply = load('app/assistant/learning-reply.tsx').default;
  const html = renderToStaticMarkup(React.createElement(Reply, { text: '## An explanation\n\nThis is **important**.\n\n- First item\n- Second item\n\n1. One step\n2. Another step\n\n<script>alert(1)</script>\n\n[Unsafe](javascript:alert) [Source](https://example.com)' }));
  for (const tag of ['<h3>', '<strong>', '<ul>', '<li>', '<ol', '<p>']) assert.ok(html.includes(tag));
  assert.ok(!html.includes('**')); assert.ok(!html.includes('<script>')); assert.ok(!html.includes('href="javascript:'));
  assert.ok(html.includes('&lt;script&gt;')); assert.ok(html.includes('rel="noopener noreferrer"'));
});

test('core labels follow the existing language preference with a safe English fallback', () => {
  assert.equal(copy.getLearnerCopy('Burmese').lang, 'my');
  assert.equal(copy.getLearnerCopy('my-MM').labels.send, 'ပို့မယ်');
  assert.equal(copy.getLearnerCopy('English').labels.send, 'Send');
  assert.equal(copy.getLearnerCopy(null).lang, 'en');
  assert.equal(experience({ language: 'Burmese' }).render().find(node => node.type === 'main').props.lang, 'my');
});

test('learner card enlargement opens a lightbox that closes (Escape, outside tap) without leaving the conversation', () => {
  const h = hooks(); const Viewer = load('app/assistant/card-image-viewer.tsx', { react: h.react, '@/lib/learner-copy': copy }).default;
  const card = { ...images.images[6], name: 'Seven of Spades' };
  const render = () => { h.reset(); return nodes(Viewer({ card })); };
  let tree = render(); const opener = tree.find(node => node.type?.__astryxFake === 'ClickableCard');
  assert.ok(opener.props.label.includes('Seven of Spades')); assert.equal(tree.some(node => node.type?.__astryxFake === 'Lightbox' && node.props.isOpen), false, 'closed until opened');
  opener.props.onClick(); tree = render(); const box = tree.find(node => node.type?.__astryxFake === 'Lightbox');
  assert.equal(box.props.isOpen, true); assert.equal(box.props.media.alt, 'Seven of Spades'); assert.equal(box.props.hasZoom, true);
  box.props.onOpenChange(false); tree = render(); assert.equal(tree.find(node => node.type?.__astryxFake === 'Lightbox').props.isOpen, false);
  assert.ok(!tree.some(node => node.type === 'a' && node.props.target === '_blank'));
});

test('Floating Ask a Question opens the existing conversation and returns to the mounted guide', () => {
  const f = experience({ draft: 'Keep this draft', history: [{ id: 'saved', sender: 'assistant', text: 'Earlier conversation' }] });
  let tree = f.render(); tree.find(node => node.type === 'learner-home').props.onExplore();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'explore');
  const view = tree.find(node => node.type === 'explore'); assert.equal(view.props.active, true);
  tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'chat');
  assert.equal(tree.find(node => node.type === 'textarea').props.value, 'Keep this draft');
  assert.equal(f.requests.length, 0); assert.equal(f.states[1][0].id, 'saved');
  tree.find(node => node.props.className === 'learning-home-link').props.onClick();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'explore').props.active, true);
  assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'explore');
});

test('Home header owns the greeting and logout icon; Explore has no duplicate text Home control', () => {
  const f = experience(); let tree = f.render(); [...f.effects].forEach(effect => effect());
  const header = tree.find(node => node.type === 'header'); const contents = nodes(header);
  assert.ok(contents.some(node => node.props.className === 'learner-header-greeting'));
  assert.ok(!contents.some(node => node.type === 'logo'));
  assert.equal(contents.find(node => node.type === 'options').props.iconOnly, true);
  tree.find(node => node.type === 'learner-home').props.onExplore();
  tree = f.render(); assert.ok(!nodes(tree.find(node => node.type === 'header')).some(node => node.props.className === 'learning-home-link'));
  const explorer = tree.find(node => node.type === 'explore'); assert.equal(typeof explorer.props.onHome, 'function');
  explorer.props.onHome(); assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'home');
  f.windowEvents.popstate({ state: { careCompanionView: 'explore' } });
  assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'explore');
});

test('reloaded Explore history entry is normalized so Home does not bounce back into Explore', () => {
  const f = experience(); f.browserHistory.state = { careCompanionView: 'explore', existing: 'preserved' };
  f.render(); [...f.effects].forEach(effect => effect());
  assert.equal(f.browserHistory.state.careCompanionView, 'home'); assert.equal(f.browserHistory.state.existing, 'preserved');
  f.render().find(node => node.type === 'learner-home').props.onExplore();
  assert.equal(f.browserHistory.state.careCompanionView, 'explore');
  f.render().find(node => node.type === 'explore').props.onHome();
  assert.equal(f.render().find(node => node.type === 'main').props['data-learner-view'], 'home');
});

test('all learner destinations omit branded headers and subpage Options; Home keeps confirmed logout', () => {
 for (const language of ['English','Burmese']) {
  for (const destination of ['onExplore','onGames','onHealth','onHousehold']) {
   const f = experience({ language }); let tree=f.render();
   assert.equal(tree.filter(n=>n.type==='options').length,1);
   tree.find(n=>n.type==='learner-home').props[destination](); tree=f.render();
   assert.ok(!tree.some(n=>n.type==='logo')); assert.ok(!tree.some(n=>n.type==='options'));
   assert.ok(tree.some(n=>n.props['data-floating-chat']!==undefined));
  }
 }
});

test('Home to Explore starts a fresh task, while chat return preserves the guide instance', () => {
 const f=experience(); let tree=f.render();tree.find(n=>n.type==='learner-home').props.onExplore();
 tree=f.render();const first=tree.find(n=>n.type==='explore').key;
 tree.find(n=>n.type==='button'&&n.props.children?.includes?.('Ask a Question')).props.onClick();
 tree=f.render();tree.find(n=>n.props.className==='learning-home-link').props.onClick();
 tree=f.render();assert.equal(tree.find(n=>n.type==='explore').key,first);
 tree.find(n=>n.type==='explore').props.onHome();tree=f.render();
 tree.find(n=>n.type==='learner-home').props.onExplore();tree=f.render();
 assert.notEqual(tree.find(n=>n.type==='explore').key,first);
});

test('Explore and guide chatbot handoff survive tab visibility and pageshow without changing the mounted guide key', () => {
  const f = experience();
  f.render().find(node => node.type === 'learner-home').props.onExplore();
  let tree = f.render(); [...f.effects].forEach(effect => effect());
  const key = tree.find(node => node.type === 'explore').key;
  f.documentEvents.visibilitychange(); f.windowEvents.pageshow();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'explore');
  assert.equal(tree.find(node => node.type === 'explore').key, key);
  tree.find(node => node.type === 'button' && node.props.children?.includes?.('Ask a Question')).props.onClick();
  tree = f.render(); [...f.effects].forEach(effect => effect());
  f.documentEvents.visibilitychange(); f.windowEvents.pageshow();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'chat');
  tree.find(node => node.props.className === 'learning-home-link').props.onClick();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'main').props['data-learner-view'], 'explore');
  assert.equal(tree.find(node => node.type === 'explore').key, key);
  assert.equal(f.requests.filter(request => request.url === '/api/companion/explore').length, 0);
});
