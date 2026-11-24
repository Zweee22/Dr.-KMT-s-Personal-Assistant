import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clarification as context } from './helpers/app-settings-fake.mjs';

const append = context.appendClarification;
const answers = context.clarificationAnswers;

test('bounded clarification retains different questions with identical binary answers, without retry duplicates', () => {
  const first = append('', 'Do you want to do this now?', 'Yes');
  const second = append(first, 'Have you done this before?', 'Yes');
  assert.equal(JSON.parse(second).turns.length, 2);
  assert.equal(append(second, 'Have you done this before?', 'Yes'), second);
  assert.equal(answers(second), '', 'bare Yes is not an independent device, location or intent fact');
});

test('corrections replace an earlier answer to the same question and retain other turns', () => {
  let history = append('', 'Are you at home?', 'Yes');
  history = append(history, 'Which phone do you use?', 'iPhone');
  history = append(history, 'Are you at home?', 'No');
  const turns = JSON.parse(history).turns;
  assert.equal(turns.length, 2);
  assert.equal(turns.at(-1).answer, 'No');
  assert.equal(answers(history), 'iPhone');
});

test('only answers enter heuristics, even when question alternatives mention devices, locations, apps or household data', () => {
  let history = append('', 'Are you using Android in Bangkok with Google Maps on home Wi-Fi?', 'No');
  history = append(history, 'Which phone?', 'iPhone');
  assert.equal(answers(history), 'iPhone');
  assert.equal(answers(append(history, 'Which city?', 'Yangon')), 'iPhone\nYangon');
  assert.equal(answers('Android\nYangon'), 'Android\nYangon', 'legacy descriptive answers remain supported');
  assert.equal(answers('{"turns":"malformed Android Bangkok"}'), '', 'malformed structured context is not scanned as facts');
});

test('context overflow is refused without truncating previous answers or inventing missing pairs', () => {
  const first = append('', 'Which task?', 'A'.repeat(850));
  assert.ok(first.length <= 1000);
  assert.equal(append(first, 'Where?', 'B'.repeat(200)), null);
  assert.equal(JSON.parse(first).turns[0].answer.length, 850);
  assert.equal(append('', '', 'Yes'), null);
  assert.equal(append('', 'Which task?', '  '), null);
  const legacy = append('I use Android', 'Which city?', 'Yangon');
  assert.equal(JSON.parse(legacy).prior, 'I use Android');
  assert.equal(answers(legacy), 'I use Android\nYangon');
});
