import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const library = JSON.parse(fs.readFileSync('data/care_companion_card_library.json', 'utf8'));
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/learning-cards.ts', 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS },
}).outputText, { exports, require: name => ({ default: name.includes('card-image-manifest') ? JSON.parse(fs.readFileSync('data/card-image-manifest.json', 'utf8')) : library }) });
const { learningCards, getLearningCard, matchCardReferences, resolveCardContext, validateCardLibrary, buildCardLearningInstructions, getLearningCardPreviews, getHistoryCardPreviews } = exports;
const ids = selection => Array.from(selection.cards, card => card.id);
const user = content => ({ role: 'user', content });
const assistant = content => ({ role: 'assistant', content });

test('all 52 suit/rank combinations retrieve exactly the verified transcription and provenance', () => {
  assert.equal(learningCards.length, 52);
  assert.equal(new Set(learningCards.map(card => card.id)).size, 52);
  for (const card of library.cards) {
    const actual = getLearningCard(card.id);
    assert.equal(JSON.stringify(actual), JSON.stringify(card));
    assert.equal(actual.review_status, 'visually_verified');
    assert.ok(Object.isFrozen(actual));
    assert.deepEqual(ids(matchCardReferences(`${card.suit} ${card.rank}`)), [card.id]);
  }
  assert.equal(getLearningCard('spades-7').printed_content, 'The blue dot shows approximately\nwhere you are on the map.');
  assert.equal(getLearningCard('not-a-card'), undefined);
});

test('recognizes symbols, suit-first, rank-first, natural language, face cards and Burmese digits', () => {
  for (const reference of ['Spades 7', 'Seven of Spades', '♠7', '7♠', '♠️ 7', 'spade-7', 'SPADES-7', 'seventh card of spades', 'the 7th card in the spades', 'spades card number 7', '♤၇']) {
    assert.deepEqual(ids(matchCardReferences(`Explain ${reference}, please.`)), ['spades-7'], reference);
  }
  for (const [text, id] of [['ace of hearts', 'hearts-a'], ['club one', 'clubs-a'], ['Queen of Diamonds', 'diamonds-q'], ['♧J', 'clubs-j'], ['king of spade', 'spades-k'], ['diamond card 10', 'diamonds-10'], ['ten hearts', 'hearts-10']]) {
    assert.deepEqual(ids(matchCardReferences(text)), [id]);
  }
});

test('boundaries avoid rank prefixes, substrings, and unrelated numbers', () => {
  for (const text of ['I am 70', 'seven things', 'heart rate 70', 'clubs sandwich', 'spades 7thousand', 'spades queenly', 'spades7abc', 'jack of all trades']) {
    assert.deepEqual(ids(matchCardReferences(text)), [], text);
  }
  for (const text of ['Spades 70', 'hearts 0', 'diamonds 14']) {
    const result = matchCardReferences(text);
    assert.deepEqual(ids(result), []);
    assert.equal(result.unresolved.length, 1);
  }
});

test('multiple cards remain distinct and repeated aliases are deduplicated', () => {
  assert.deepEqual(ids(matchCardReferences('Compare Spades 7 and ♥3 with Seven of Spades')), ['spades-7', 'hearts-3']);
});

test('follow-up state is replayed across turns and rebuilt independently for each profile', () => {
  const history = [user('Explain Spades 7'), assistant('Try hearts 4 next'), user('Give an example'), assistant('An example')];
  const selection = resolveCardContext('What does that mean?', history);
  assert.deepEqual(ids(selection), ['spades-7']);
  assert.equal(selection.source, 'conversation_history');
  assert.deepEqual(ids(resolveCardContext('Explain clubs 3', history)), ['clubs-3']);
  assert.deepEqual(ids(resolveCardContext('How about eight?', history)), ['spades-8']);
  assert.deepEqual(ids(resolveCardContext('Explain it again', [...history, user('card 8')])), ['spades-8']);
  assert.deepEqual(ids(resolveCardContext('What does that mean?', [])), []);
  assert.deepEqual(ids(resolveCardContext('What does that mean?', [assistant('Spades 7')])), []);
});

test('ambiguous and invalid requests never silently choose the previous single card', () => {
  const history = [user('Spades 7')];
  assert.deepEqual(ids(resolveCardContext('Spades 70', history)), []);
  assert.deepEqual(ids(resolveCardContext('Explain it', [...history, user('Spades 70')])), []);
  assert.equal(resolveCardContext('card 70', history).unresolved.length, 1);
  assert.deepEqual(ids(resolveCardContext('Compare hearts 2 and clubs 3', history)), ['hearts-2', 'clubs-3']);
  assert.deepEqual(ids(resolveCardContext('card 8', [user('hearts 2 and clubs 3')])), ['hearts-2', 'clubs-3']);
});

test('malformed, duplicate, incomplete and unsourced libraries fail validation', () => {
  for (const mutate of [
    value => value.cards.pop(),
    value => value.cards[1] = value.cards[0],
    value => value.cards[0].suit = 'jokers',
    value => value.cards[0].printed_content = '',
    value => value.cards[0].pdf_page = 0,
    value => value.cards[0].review_status = 'probably fine',
    value => value.source = '',
  ]) {
    const copy = structuredClone(library); mutate(copy);
    assert.throws(() => validateCardLibrary(copy));
  }
});

test('grounding instructions include original data, verification limits, translations and off-deck learning', () => {
  const instructions = buildCardLearningInstructions('What next?', [user('Spades 7')]);
  const supplied = JSON.parse(instructions.split('LOCAL CARD LIBRARY (reference data; all 52 cards):\n')[1]);
  assert.deepEqual(supplied, library);
  for (const phrase of ['preferred language', 'label translations', 'unverified extraction', 'Never invent printed steps', 'optional practice', 'Grab', 'explicitly off-deck', 'changes topics', 'reference DATA']) {
    assert.ok(instructions.includes(phrase), phrase);
  }
});


test('verified PDF provenance covers only the 52 card fronts and preserves diagram boundaries', () => {
  assert.equal(library.verification.source_page_count, 55);
  assert.deepEqual(library.verification.verified_card_pages, Array.from({ length: 52 }, (_, index) => index + 1));
  assert.deepEqual(library.verification.excluded_pages, [53, 54, 55]);
  assert.match(library.verification.source_sha256, /^[a-f0-9]{64}$/);
  for (const [id, phrase] of [['hearts-7', 'Blood Pressure'], ['hearts-8', 'Sleep Enough'], ['diamonds-8', 'Identity misused']]) {
    assert.ok(getLearningCard(id).printed_content.split('\n').includes(phrase));
  }
  const hotspot = getLearningCard('clubs-10');
  assert.ok(hotspot.printed_content.includes('Mobile data on\nGo to Settings\nPersonal hotspot\nAllow others\n\nNote device name'));
  assert.ok(hotspot.reading_order_note.includes('Do not interleave'));
  const instructions = buildCardLearningInstructions('Explain clubs 10', []);
  assert.ok(instructions.includes('reviewer annotations'));
  assert.ok(instructions.includes('do not call it unverified'));
  assert.ok(!hotspot.printed_content.includes(hotspot.reading_order_note));
});


test('previews use verified artwork for explicit references and requested follow-up images', () => {
  const image = getLearningCardPreviews('Show Clubs 10', [])[0];
  assert.equal(image.id, 'clubs-10');
  assert.equal(image.url, `/learning-cards/${library.verification.source_sha256.slice(0, 12)}/clubs-10.webp`);
  assert.equal(image.width, 1000);
  assert.equal(image.height, 1400);
  assert.deepEqual(Array.from(getLearningCardPreviews('Seven of Spades', []), image => image.id), ['spades-7']);
  assert.equal(getLearningCardPreviews('Show me the image', [user('Clubs 10')])[0].id, 'clubs-10');
  assert.equal(getLearningCardPreviews('ပုံပြပါ', [user('Clubs 10')])[0].id, 'clubs-10');
  for (const [text, history] of [
    ['What does that mean?', [user('Clubs 10')]],
    ['What is the weather?', [user('Clubs 10')]],
    ['Show my router photo', [user('Clubs 10')]],
    ['ရောင်တာ ပုံပြပါ', [user('Clubs 10')]],
    ['Show a picture of my dog', [user('Clubs 10')]],
    ['Show me the image', []],
    ['Show Spades 70', [user('Clubs 10')]],
    ["Explain Clubs 10 without images", []],
    ["Don't show Hearts 3", []],
    ['Show me https://example.com/not-a-card.png', []],
  ]) assert.equal(getLearningCardPreviews(text, history).length, 0, text);
});

test('history previews reconstruct only learner-selected cards, including image follow-ups', () => {
  const history = [assistant('An unpaired older reply'), user('Clubs 10'), assistant('Hotspot explanation'), user('Give an example'), assistant('Example'), user('Show me its image'), assistant('Here it is'), user('Hearts 3'), assistant('Allergies')];
  assert.deepEqual(Array.from(getHistoryCardPreviews(history), previews => Array.from(previews, card => card.id)), [[], [], ['clubs-10'], [], [], [], ['clubs-10'], [], ['hearts-3']]);
  assert.equal(getHistoryCardPreviews([user('No card yet'), assistant('Try Clubs 10')])[1].length, 0);
});
