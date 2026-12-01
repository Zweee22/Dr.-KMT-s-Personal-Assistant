import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule, nodes as walkNodes } from './helpers/astryx-fakes.mjs';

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

// The companion shell (a plain element in tests) owns navigation, the back arrow and the Ask button.
const shellOf = tree => tree.find(node => node.type === 'companion-shell');
// The parent's chat is its own component; the client passes it everything through props.
const chatOf = tree => tree.find(node => node.type === 'learner-chat');
const viewOf = tree => tree.find(node => node.props?.['data-learner-view'] !== undefined).props['data-learner-view'];

test('Learning Home opens for new and returning learners without automatically sending anything', async () => {
  for (const history of [[], [{ id: 'saved', sender: 'user', text: 'Earlier question' }]]) {
    const f = experience({ history }), initial = f.render();
    assert.equal(viewOf(initial), 'home');
    assert.equal(chatOf(initial), undefined, 'the chat opens only when asked for');
    assert.equal(initial.find(node => node.type === 'learner-home').props.name, 'Daw Mya');
    const effects = [...f.effects]; effects.forEach(fn => fn()); await new Promise(resolve => setTimeout(resolve, 0));
    const tree = f.render(); assert.ok(tree.some(node => node.type === 'learner-home'));
    assert.equal(typeof tree.find(node => node.type === 'learner-home').props.onHealth, 'function');
    assert.equal(f.requests.filter(request => request.options?.method === 'POST').length, 0);
    shellOf(tree).props.onSelect('chat');
    assert.equal(viewOf(f.render()), 'chat');
    f.windowEvents.pageshow(); assert.equal(viewOf(f.render()), 'home');
    shellOf(tree).props.onSelect('chat'); f.documentEvents.visibilitychange();
    assert.equal(viewOf(f.render()), 'home');
  }
});

test('navigation preserves drafts; Ask About This Card prepares an editable question without an AI request', async () => {
  const f = experience({ draft: 'Keep my question' });
  f.render().find(node => node.type === 'learner-home').props.onGames();
  const explorer = f.render().find(node => node.type === 'learning-explorer');
  explorer.props.onPrepareQuestion(catalog.catalogCards.find(card => card.id === 'clubs-10'));
  let tree = f.render();
  assert.ok(chatOf(tree).props.message.includes('Keep my question\n\nPlease explain clubs 10.'));
  assert.equal(f.requests.length, 0);
  assert.ok(chatOf(tree).props.draftNotice.includes('existing draft'));
  shellOf(tree).props.back.onClick(); // the chat's back arrow returns to the game
  assert.equal(f.states[0], 'Keep my question\n\nPlease explain clubs 10.');
  assert.equal(viewOf(f.render()), 'cards');
  assert.equal(typeof f.render().find(node => node.type === 'learning-explorer').props.onPrepareQuestion, 'function');
  tree = f.render(); shellOf(tree).props.onSelect('chat');
  tree = f.render(); chatOf(tree).props.onMessageChange('Can we talk about cooking instead?\nI have a question.');
  tree = f.render(); assert.equal(chatOf(tree).props.message, 'Can we talk about cooking instead?\nI have a question.');
  chatOf(tree).props.onSend();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].options.body.get('message'), 'Can we talk about cooking instead?\nI have a question.');
  assert.equal(f.requests[0].options.body.has('profileId'), false);
});

test('Home has a separate Ask action and the places not already in the navigation, each described', () => {
  const Home = load('app/assistant/learner-home.tsx', uiDeps).default;
  const html = renderToStaticMarkup(React.createElement(Home, { name: 'Mya', labels: copy.getLearnerCopy().labels, onAsk() {} }));
  assert.ok(html.includes('Ask a Question') && html.includes('Chat with the AI about anything.'), 'the Ask card on Home');
  assert.ok(fs.readFileSync('app/assistant/learner-home.tsx', 'utf8').includes('isFeatured ? lessons : suggestions'), 'with no featured lessons, Explore\'s suggested tasks fill the area');
  assert.ok(fs.readFileSync('app/assistant/learner-home.tsx', 'utf8').includes('data-featured-loading'), 'placeholders while the tasks load');
  for (const text of ['Games', 'My Health', 'My Home', 'What would you like to do?', 'More for you']) assert.ok(html.includes(text));
  // Each Home row has a one-line description; Explore and Messages live in the bottom bar / top nav instead of repeating here.
  for (const text of ['Discover topics through games and cards.', 'Medicines, allergies, and emergency contacts.', 'Wi-Fi, utilities, and household instructions.']) assert.ok(html.includes(text));
  assert.ok(!html.includes('Step-by-step help with apps and your phone.'), 'no duplicate Explore row');
  assert.ok(!html.includes('Continue Learning'));
  const f = experience({ history: [{ id: 'saved', sender: 'assistant', text: 'Earlier conversation' }] });
  let tree = f.render();
  assert.equal(chatOf(tree), undefined);
  assert.ok(shellOf(tree).props.items.some(item => item.id === 'chat'), 'Ask is in the bottom bar');
  tree.find(node => node.type === 'learner-home').props.onHealth();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'reference-information').props.kind, 'health');
  assert.equal(shellOf(tree).props.back, undefined);
  shellOf(tree).props.onSelect('home');
  tree = f.render(); tree.find(node => node.type === 'learner-home').props.onHousehold();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'reference-information').props.kind, 'home');
  shellOf(tree).props.onSelect('chat');
  tree = f.render(); assert.equal(JSON.stringify(chatOf(tree).props.messages.map(m => m.text)), JSON.stringify(['Earlier conversation']));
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
  const Explorer = load('app/assistant/learning-explorer.tsx', { react: h.react, '@/lib/learner-copy': copy, '@/lib/learning-catalog': catalog, '@/lib/learning-activities': activities, './card-image-viewer': { default: 'card-viewer' }, './companion-back': { default: 'companion-back' } }, { requestAnimationFrame: fn => fn() }).default;
  const render = () => { h.reset(); return nodes(Explorer({ onPrepareQuestion: card => prepared.push(card.id) })); };
  let tree = render(); const selects = tree.filter(node => node.type === 'select');
  selects[0].props.onChange({ target: { value: 'clubs' } }); selects[1].props.onChange({ target: { value: '10' } });
  render().find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  tree = render(); assert.equal(tree.find(node => node.type === 'card-viewer').props.card.id, 'clubs-10');
  assert.ok(tree.some(node => node.type === 'p' && node.props.lang === 'en' && node.props.children.includes('Mobile data on')));
  assert.equal(prepared.length, 0);
  tree.find(node => node.type === 'button' && node.props.children === 'Ask About This Card').props.onClick(); assert.deepEqual(prepared, ['clubs-10']);
  tree.find(node => node.type === 'companion-back' && node.props.label === 'Back to cards').props.onClick();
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
  assert.equal(experience({ language: 'Burmese' }).render().find(node => node.props?.['data-learner-view'] !== undefined).props.lang, 'my');
});

test('learner card enlargement opens a lightbox that closes (Escape, outside tap) without leaving the conversation', () => {
  const h = hooks(); const Viewer = load('app/assistant/card-image-viewer.tsx', { react: h.react, '@/lib/learner-copy': copy }).default;
  const card = { ...images.images[6], name: 'Seven of Spades' };
  const render = () => { h.reset(); return nodes(Viewer({ card })); };
  const lightbox = t => t.find(node => node.props?.['data-card-lightbox'] !== undefined);
  let tree = render(); const opener = tree.find(node => node.props?.['data-card-open'] !== undefined);
  assert.ok(opener.props['aria-label'].includes('Seven of Spades')); assert.equal(lightbox(tree), undefined, 'closed until opened');
  opener.props.onClick(); tree = render(); const box = lightbox(tree);
  assert.equal(box.props.role, 'dialog'); assert.ok(tree.some(node => node.type === 'img' && node.props.alt === 'Seven of Spades' && node.props.onClick), 'full-size picture; tap to zoom');
  box.props.onKeyDown({ key: 'Escape', stopPropagation() {} }); tree = render(); assert.equal(lightbox(tree), undefined, 'Escape closes');
  opener.props.onClick(); tree = render(); lightbox(tree).props.onClick({ target: 'backdrop', currentTarget: 'backdrop' }); assert.equal(lightbox(render()), undefined, 'a tap outside the picture closes');
  assert.ok(!tree.some(node => node.type === 'a' && node.props.target === '_blank'));
});

test('Floating Ask a Question opens the existing conversation and returns to the mounted guide', () => {
  const f = experience({ draft: 'Keep this draft', history: [{ id: 'saved', sender: 'assistant', text: 'Earlier conversation' }] });
  let tree = f.render(); tree.find(node => node.type === 'learner-home').props.onExplore();
  tree = f.render(); assert.equal(viewOf(tree), 'explore');
  const view = tree.find(node => node.type === 'explore'); assert.equal(view.props.active, true);
  shellOf(tree).props.onSelect('chat');
  tree = f.render(); assert.equal(viewOf(tree), 'chat');
  assert.equal(chatOf(tree).props.message, 'Keep this draft');
  assert.equal(f.requests.length, 0); assert.equal(f.states[1][0].id, 'saved');
  shellOf(tree).props.back.onClick();
  tree = f.render(); assert.equal(tree.find(node => node.type === 'explore').props.active, true);
  assert.equal(viewOf(tree), 'explore');
});

test('menu items never discard a lesson: from the chat, Explore and Games return to where it came from; leaving Explore marks its history entry as Home', () => {
  // Review finding: the "Explore" menu item used to restart the lesson the chat was opened from.
  const f = experience(); let tree = f.render(); tree.find(node => node.type === 'learner-home').props.onExplore();
  tree = f.render(); const key = tree.find(node => node.type === 'explore').key;
  shellOf(tree).props.onSelect('chat'); tree = f.render(); assert.equal(viewOf(tree), 'chat');
  shellOf(tree).props.onSelect('explore'); tree = f.render();
  assert.equal(viewOf(tree), 'explore'); assert.equal(tree.find(node => node.type === 'explore').key, key, 'same lesson instance');
  assert.equal(f.browserHistory.state.careCompanionView, 'explore'); // returning is not a new history entry
  // Games: same rule with the game it came from.
  tree.find(node => node.type === 'explore'); shellOf(tree).props.onSelect('cards'); tree = f.render(); shellOf(tree).props.onSelect('chat'); tree = f.render();
  shellOf(tree).props.onSelect('cards'); assert.equal(viewOf(f.render()), 'cards');
  // Review finding: leaving Explore by the menu must not leave a stale "explore" history entry behind.
  const g = experience(); g.render().find(node => node.type === 'learner-home').props.onExplore();
  assert.equal(g.browserHistory.state.careCompanionView, 'explore');
  shellOf(g.render()).props.onSelect('health'); assert.equal(g.browserHistory.state.careCompanionView, 'home');
  assert.equal(viewOf(g.render()), 'health');
});

test('the shell owns the greeting and confirmed logout; Explore is a main screen without a back arrow', () => {
  const f = experience(); let tree = f.render(); [...f.effects].forEach(effect => effect());
  const shell = shellOf(tree);
  assert.equal(shell.props.title, 'Hello, Daw Mya!'); assert.ok(!shell.props.hasWideHeader, 'Home draws its own greeting, so the shell adds none');
  assert.equal(shell.props.accountMenu.type, 'options'); assert.equal(shell.props.accountMenu.props.asAccount, true); assert.equal(shell.props.logoutButton, undefined, 'Log out lives in the account menu (a PIN is needed to come back)');
  assert.ok(!tree.some(node => node.type === 'logo'));
  // Places: phones keep at most five in the bottom bar (Games is laptop-nav only, also a Home tile); "My info" groups health, home and medicines.
  assert.equal(JSON.stringify(shell.props.items.map(item => item.id)), JSON.stringify(['home', 'chat', 'explore', 'cards', 'info']));
  assert.equal(JSON.stringify(shell.props.items.filter(item => item.wideOnly).map(item => item.id)), JSON.stringify(['cards']));
  tree.find(node => node.type === 'learner-home').props.onExplore();
  tree = f.render(); assert.equal(shellOf(tree).props.back, undefined); assert.equal(shellOf(tree).props.title, 'Explore');
  const explorer = tree.find(node => node.type === 'explore'); assert.equal(typeof explorer.props.onHome, 'function');
  explorer.props.onHome(); assert.equal(viewOf(f.render()), 'home');
  f.windowEvents.popstate({ state: { careCompanionView: 'explore' } });
  assert.equal(viewOf(f.render()), 'explore');
});

test('bottom bar and home tiles reach every screen; choosing the current screen keeps it (no restart)', () => {
  const f = experience(); let tree = f.render();
  for (const [id, view] of [['explore', 'explore'], ['cards', 'cards'], ['health', 'health'], ['household', 'household'], ['home', 'home']]) {
    shellOf(tree).props.onSelect(id); tree = f.render(); assert.equal(viewOf(tree), view); assert.equal(shellOf(tree).props.current, view);
  }
  shellOf(tree).props.onSelect('explore'); tree = f.render(); const key = tree.find(node => node.type === 'explore').key;
  shellOf(tree).props.onSelect('explore'); tree = f.render(); assert.equal(tree.find(node => node.type === 'explore').key, key);
  shellOf(tree).props.onSelect('chat'); tree = f.render(); assert.equal(shellOf(tree).props.current, 'chat'); assert.equal(shellOf(tree).props.back.label, exploreCopy.getExploreCopy().backGuide);
  shellOf(tree).props.back.onClick(); tree = f.render(); assert.equal(viewOf(tree), 'explore'); assert.equal(tree.find(node => node.type === 'explore').key, key);
});

test('reloaded Explore history entry is normalized so Home does not bounce back into Explore', () => {
  const f = experience(); f.browserHistory.state = { careCompanionView: 'explore', existing: 'preserved' };
  f.render(); [...f.effects].forEach(effect => effect());
  assert.equal(f.browserHistory.state.careCompanionView, 'home'); assert.equal(f.browserHistory.state.existing, 'preserved');
  f.render().find(node => node.type === 'learner-home').props.onExplore();
  assert.equal(f.browserHistory.state.careCompanionView, 'explore');
  f.render().find(node => node.type === 'explore').props.onHome();
  assert.equal(viewOf(f.render()), 'home');
});

test('every learner destination keeps one confirmed logout in the shell, no branded header, and the Ask action', () => {
 for (const language of ['English','Burmese']) {
  for (const destination of ['onExplore','onGames','onHealth','onHousehold']) {
   const f = experience({ language }); let tree=f.render();
   tree.find(n=>n.type==='learner-home').props[destination](); tree=f.render();
   assert.ok(!tree.some(n=>n.type==='logo')); assert.ok(!tree.some(n=>n.type==='options'));
   assert.equal(shellOf(tree).props.accountMenu.props.asAccount, true);
   assert.ok(shellOf(tree).props.items.some(item => item.id === 'chat')); // Ask stays one tap away in the bottom bar
  }
 }
});

test('Home to Explore starts a fresh task, while chat return preserves the guide instance', () => {
 const f=experience(); let tree=f.render();tree.find(n=>n.type==='learner-home').props.onExplore();
 tree=f.render();const first=tree.find(n=>n.type==='explore').key;
 shellOf(tree).props.onSelect('chat');
 tree=f.render();shellOf(tree).props.back.onClick();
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
  tree = f.render(); assert.equal(viewOf(tree), 'explore');
  assert.equal(tree.find(node => node.type === 'explore').key, key);
  shellOf(tree).props.onSelect('chat');
  tree = f.render(); [...f.effects].forEach(effect => effect());
  f.documentEvents.visibilitychange(); f.windowEvents.pageshow();
  tree = f.render(); assert.equal(viewOf(tree), 'chat');
  shellOf(tree).props.back.onClick();
  tree = f.render(); assert.equal(viewOf(tree), 'explore');
  assert.equal(tree.find(node => node.type === 'explore').key, key);
  assert.equal(f.requests.filter(request => request.url === '/api/companion/explore').length, 0);
});
