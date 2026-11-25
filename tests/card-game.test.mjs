import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes as walk, textOf } from './helpers/astryx-fakes.mjs';
function load(file, dependencies = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: name => dependencies[name] ?? ({ 'react/jsx-runtime': jsx }[name]) ?? astryxModule(name), ...globals });
  return exports;
}
const game = load('lib/card-game.ts'), copy = load('lib/card-game-copy.ts'), learnerCopy = load('lib/learner-copy.ts');
const library = JSON.parse(fs.readFileSync('data/care_companion_card_library.json', 'utf8'));
const images = JSON.parse(fs.readFileSync('data/card-image-manifest.json', 'utf8'));
const catalog = load('lib/learning-catalog.ts', { '../data/care_companion_card_library.json': { default: library }, '../data/card-image-manifest.json': { default: images } });
const nodes = walk;
function fixture({ learnerId = 'learner-one', saved = null, blocked = false, language } = {}) {
  const states = [], refs = [], effects = [], stored = new Map(saved ? [[game.progressStorageKey(learnerId), saved]] : []), prepared = [];
  let s = 0, r = 0, home = 0;
  const Component = load('app/assistant/card-learning-game.tsx', {
    react: { useState(value) { const i = s++; if (!(i in states)) states[i] = value; return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }]; }, useRef(value) { return refs[r++] ??= { current: value }; }, useEffect(fn) { effects.push(fn); } },
    '@/lib/learning-catalog': catalog, '@/lib/card-game': game, '@/lib/card-game-copy': copy, '@/lib/learner-copy': learnerCopy,
    './card-image-viewer': { default: 'card-viewer' }, './learning-explorer': { default: 'browser' }, './companion-back': { default: 'companion-back' },
  }, { requestAnimationFrame: fn => fn(), localStorage: { getItem(key) { if (blocked) throw Error('blocked'); return stored.get(key) || null; }, setItem(key, value) { if (blocked) throw Error('blocked'); stored.set(key, value); } } }).default;
  const render = () => { s = r = 0; return nodes(Component({ learnerId, language, onPrepareQuestion: card => prepared.push(card) })); };
  const button = text => render().find(node => node.type === 'button' && (node.props.children === text || node.props.children?.includes?.(text)));
  const boot = async () => { render(); effects[0](); await Promise.resolve(); };
  const choose = index => nodes(render().find(node => node.props?.['data-game-topics'] !== undefined)).filter(node => node.type === 'button' || node.type === 'a').find((_, i) => i === index).props.onClick();
  // Inner levels register the shell's back arrow (<CompanionBack/>); a main level has none.
  const tile = label => render().find(node => node.type === 'button' && node.props['aria-label'] === label); // a ClickableCard
  const back = () => render().find(node => node.type === 'companion-back');
  return { render, button, boot, choose, back, tile, states, stored, prepared, home: () => home };
}

test('shuffle retains all 13 ranks, starts unsolved, and swaps without mutating', () => {
  for (const random of [() => 0, () => .5, () => .999999, Math.random]) {
    const order = game.shuffledRanks(random); assert.equal(game.isRankOrder(order), true); assert.equal(game.isCorrectOrder(order), false);
    const before = [...order], swapped = game.swapCards(order, 0, 12);
    assert.deepEqual([...order], before); assert.equal(swapped[0], order[12]); assert.equal(swapped[12], order[0]);
    assert.equal(game.swapCards(order, -1, 2), order);
  }
  assert.equal(game.isCorrectOrder([...game.gameRanks]), true);
  assert.equal(game.isCorrectOrder(['A']), false);
});

test('progress validates version, position, order and completion instead of trusting stored values', () => {
  for (const raw of ['bad json', '{"version":2}', null]) assert.equal(Object.keys(game.readProgress(raw).suits).length, 0);
  const data = { version: 1, suits: { spades: { position: 6, order: [...game.gameRanks].reverse(), completed: true, flipped: true, stage: 'arrange', secret: 'ignored' }, clubs: { position: 99 } } };
  const result = game.readProgress(JSON.stringify(data));
  assert.equal(result.suits.spades.completed, true); assert.equal(result.suits.spades.position, 6); assert.equal(result.suits.clubs, undefined); assert.equal(JSON.stringify(result).includes('secret'), false);
  assert.notEqual(game.progressStorageKey('one'), game.progressStorageKey('two'));
});

test('all four suits use the verified artwork and content, with navigation, flips, swipe and editable AI handoff', async () => {
  const f = fixture(); await f.boot();
  for (let suit = 0; suit < 4; suit++) {
    f.choose(suit);
    let tree = f.render(), viewer = tree.find(n => n.type === 'card-viewer');
    assert.equal(viewer.props.card.id, `${game.gameSuits[suit]}-a`);
    for (let rank = 0; rank < 13; rank++) {
      tree = f.render(); viewer = tree.find(n => n.type === 'card-viewer');
      const actual = catalog.catalogCards.find(c => c.id === viewer.props.card.id);
      assert.equal(viewer.props.card.url, images.images.find(i => i.id === actual.id).url);
      f.button('Flip card').props.onClick(); tree = f.render();
      assert.ok(tree.some(n => n.type === 'p' && n.props.lang === 'en' && n.props.children === library.cards.find(c => c.id === actual.id).printed_content));
      f.button('Ask About This Card').props.onClick(); assert.equal(f.prepared.at(-1).id, actual.id);
      f.button('Show card artwork').props.onClick();
      if (rank < 12) f.button('Next').props.onClick();
    }
    assert.equal(f.button('Next').props.disabled, true);
    f.button('Previous').props.onClick(); assert.equal(f.render().find(n => n.type === 'card-viewer').props.card.id, `${game.gameSuits[suit]}-q`);
    const surface = f.render().find(n => n.props?.['data-game-card'] !== undefined);
    surface.props.onTouchStart({ touches: [{ clientX: 200, clientY: 100 }] }); surface.props.onTouchEnd({ changedTouches: [{ clientX: 50, clientY: 105 }] });
    assert.equal(f.render().find(n => n.type === 'card-viewer').props.card.id, `${game.gameSuits[suit]}-k`);
    assert.equal(f.back().props.label, 'Games'); assert.ok(f.back().props.title.includes(copy.gameCopy('en').topics[suit]));
    f.back().props.onClick(); assert.equal(f.back(), undefined, 'main level has no back arrow');
  }
  assert.equal(f.prepared.length, 52);
});

test('arrangement supports selection, swap, retry, keyboard focus, cancellation and completion for every next-level placeholder', async () => {
  for (let suit = 0; suit < 4; suit++) {
    const f = fixture(); await f.boot(); f.choose(suit); f.button('Arrange Cards').props.onClick();
    const slots = () => nodes(f.render().find(n => n.props?.['data-game-arrangement'] !== undefined)).filter(n => n.type === 'button' && n.props['aria-pressed'] !== undefined);
    assert.equal(slots().length, 13); assert.ok(slots().every(n => !nodes(n).some(child => child.type === 'span' && typeof child.props.children === 'number'))); assert.ok(slots().every(n => n.props['aria-label'].includes('Position')));
    f.button('Check My Order').props.onClick(); assert.ok(f.render().some(n => n.props?.role === 'status' && textOf(n).includes('Not quite')));
    slots()[0].props.onClick(); assert.equal(slots()[0].props['aria-pressed'], true);
    let focused = false; slots()[0].props.onKeyDown({ key: 'ArrowRight', preventDefault() {}, currentTarget: { parentElement: { parentElement: { children: [{}, { querySelector: () => ({ focus() { focused = true; } }) }] } } } }); assert.equal(focused, true);
    slots()[0].props.onKeyDown({ key: 'Escape' }); assert.equal(slots()[0].props['aria-pressed'], false);
    for (let index = 0; index < 13; index++) {
      const order = f.states[0].suits[game.gameSuits[suit]].order;
      const target = order.indexOf(game.gameRanks[index]);
      if (target !== index) { slots()[index].props.onClick(); slots()[target].props.onClick(); }
    }
    f.button('Check My Order').props.onClick();
    assert.ok(f.render().some(n => textOf(n) === "Congratulations! You've completed this game!" || (n.props?.title === "Congratulations! You've completed this game!")));
    assert.ok(f.render().some(n => n.type === 'h4' && n.props.children === copy.gameCopy().levels[suit]));
    assert.ok(f.render().some(n => textOf(n) === 'Coming Soon'));
    assert.equal(f.button('Check My Order'), undefined);
    const saved = f.stored.get(game.progressStorageKey('learner-one')), restored = fixture({ saved }); await restored.boot(); restored.choose(suit);
    assert.ok(restored.button('Flip card'));
    assert.equal(restored.states[0].suits[game.gameSuits[suit]].completed, true);
    assert.equal(f.render().filter(n => n.props?.role === 'listitem').length, 13);
    f.button('Play Again').props.onClick();
    assert.equal(game.isCorrectOrder(f.states[0].suits[game.gameSuits[suit]].order), false);
    assert.ok(f.button('Check My Order'));
    assert.equal(f.states[0].suits[game.gameSuits[suit]].completed, true);
    const replayRestored = fixture({ saved: f.stored.get(game.progressStorageKey('learner-one')) }); await replayRestored.boot(); replayRestored.choose(suit);
    assert.equal(replayRestored.states[0].suits[game.gameSuits[suit]].completed, true);
    assert.ok(replayRestored.button('Flip card'));
    replayRestored.button('Arrange Cards').props.onClick();
    assert.equal(game.isCorrectOrder(replayRestored.states[0].suits[game.gameSuits[suit]].order), false);
  }
});

test('position and flip restore per learner; unavailable storage still allows play; browser stays available', async () => {
  const f = fixture(); await f.boot(); f.choose(0); f.button('Next').props.onClick(); f.button('Flip card').props.onClick();
  const saved = f.stored.get(game.progressStorageKey('learner-one')), restored = fixture({ saved }); await restored.boot(); restored.choose(0);
  assert.equal(restored.button('Show card artwork').props['aria-pressed'], true);
  assert.equal(restored.states[0].suits.spades.position, 1);
  restored.back().props.onClick(); restored.tile('Use the card browser').props.onClick(); assert.ok(restored.render().some(n => n.type === 'browser'));
  restored.render().find(n => n.type === 'browser').props.onExit(); assert.ok(restored.tile('Use the card browser'));
  const blocked = fixture({ blocked: true }); await blocked.boot(); assert.ok(blocked.render().some(n => textOf(n).includes('cannot be saved'))); blocked.choose(3); blocked.button('Next').props.onClick(); assert.equal(blocked.states[0].suits.diamonds.position, 1);
});

test('Burmese essential game controls and placeholders are translated', async () => {
  const f = fixture({ language: 'my' }); await f.boot(); f.choose(0);
  assert.ok(f.button(copy.gameCopy('my').next)); assert.ok(f.button(copy.gameCopy('my').flip));
  assert.notEqual(copy.gameCopy('my').success, copy.gameCopy('en').success);
  assert.equal(copy.gameCopy('my').levels.length, 4);
});
