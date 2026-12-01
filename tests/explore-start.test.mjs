import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/explore-start.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports });

test('Home hands one lesson to Explore once; a caregiver-shared lesson carries its share id', () => {
  exports.setExploreStartTask('How do I use Google Maps?');
  assert.equal(exports.takeExploreStartTask(), 'How do I use Google Maps?');
  assert.equal(exports.takeExploreStartShare(), '', 'a featured lesson has no share id');
  assert.equal(exports.takeExploreStartTask(), '', 'taken only once');

  exports.setExploreStartTask('Call a Grab to the clinic', 'share-123');
  assert.equal(exports.takeExploreStartTask(), 'Call a Grab to the clinic');
  assert.equal(exports.takeExploreStartShare(), 'share-123');
  assert.equal(exports.takeExploreStartShare(), '', 'the share id is also taken only once');

  exports.setExploreStartTask('Shared', 'old-share'); exports.setExploreStartTask('Featured');
  assert.equal(exports.takeExploreStartShare(), '', 'a later plain request clears an earlier share id');
});
