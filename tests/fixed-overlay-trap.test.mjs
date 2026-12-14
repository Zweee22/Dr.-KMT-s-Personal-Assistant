import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Safari treats an element whose transform animation keeps its last frame (fill both/forwards) as the box for
// position:fixed children, so the "Try this" sheet dimmed and scrolled only the lesson column (Dec 2026).
test('no transform animation keeps its last frame (it would trap fixed sheets in Safari)', () => {
  const css = ['app/assistant/parent-chat.css', 'app/ui/portal/portal.css', 'app/ui/theme.css'].map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const moving = new Set([...css.matchAll(/@keyframes\s+([\w-]+)\s*\{([^{}]*\{[^}]*\})*[^}]*\}/g)]
    .filter(m => /transform/.test(m[0])).map(m => m[1]));
  const kept = [...css.matchAll(/animation:\s*([\w-]+)[^;}]*\b(both|forwards)\b/g)].filter(m => moving.has(m[1])).map(m => m[0]);
  assert.deepEqual(kept, []);
});
