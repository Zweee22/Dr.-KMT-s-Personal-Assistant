import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function verifySharpTrace(traceFile, runtime, projectRoot = root) {
  const trace = JSON.parse(fs.readFileSync(traceFile, 'utf8'));
  const files = new Set(trace.files.map(file => path.resolve(path.dirname(traceFile), file)));
  const img = path.join(projectRoot, 'node_modules', '@img');
  const addonDir = path.join(img, `sharp-${runtime}`, 'lib');
  const vipsDir = runtime.startsWith('win32-') ? addonDir : path.join(img, `sharp-libvips-${runtime}`, 'lib');
  for (const [directory, pattern] of [[addonDir, /\.node$/], [vipsDir, /(?:\.so(?:\.|$)|\.dylib$|\.dll$)/]]) {
    assert.ok(fs.existsSync(directory), `Missing installed native package: ${path.relative(projectRoot, directory)}`);
    const libraries = fs.readdirSync(directory).filter(file => pattern.test(file));
    assert.ok(libraries.length, `Missing native library in ${path.relative(projectRoot, directory)}`);
    for (const name of libraries) assert.ok(files.has(path.join(directory, name)), `Missing native asset from route trace: ${path.relative(projectRoot, path.join(directory, name))}`);
  }
}

export async function verifySharpRuntime() {
  const runtime = `${process.platform === 'linux' && process.report.getReport().header.glibcVersionRuntime === undefined ? 'linuxmusl' : process.platform}-${process.arch}`;
  for (const route of ['api/chat', 'api/chat/messages/[messageId]/reference-photo', 'api/companion/explore/photo/[photoId]', 'api/admin/explore/media', 'api/explore/drafts/[id]']) {
    verifySharpTrace(path.join(root, '.next/server/app', route, 'route.js.nft.json'), runtime);
  }
  // Decode/encode on the build platform as well as checking deployment traces.
  const sharp = require('sharp');
  const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'white' } }).png().toBuffer();
  assert.equal((await sharp(image).metadata()).width, 2);
  console.log(`Sharp runtime and all image route traces verified (${runtime}).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await verifySharpRuntime();
