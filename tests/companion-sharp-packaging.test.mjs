import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { verifySharpTrace } from '../scripts/verify-sharp-runtime.mjs';

test('Linux packaging check rejects missing libvips even when the native addon is traced', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'companion-sharp-trace-'));
  try {
    const addon = 'node_modules/@img/sharp-linux-x64/lib/sharp-linux-x64-0.35.5.node';
    const library = 'node_modules/@img/sharp-libvips-linux-x64/lib/libvips-cpp.so.8.18.7';
    for (const file of [addon, library]) { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), 'fixture'); }
    const trace = path.join(root, 'route.js.nft.json');
    fs.writeFileSync(trace, JSON.stringify({ files: [addon] }));
    assert.throws(() => verifySharpTrace(trace, 'linux-x64', root), /Missing native asset/);
    fs.writeFileSync(trace, JSON.stringify({ files: [addon, library] }));
    verifySharpTrace(trace, 'linux-x64', root);
    fs.rmSync(path.join(root, library));
    assert.throws(() => verifySharpTrace(trace, 'linux-x64', root), /Missing native library/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
