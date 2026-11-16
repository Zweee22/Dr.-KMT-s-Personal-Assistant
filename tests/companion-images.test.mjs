import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
function load(file, deps, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText,
    { exports, require: name => deps[name], Buffer, File, Blob, Response, ...extra });
  return exports;
}
const limits = load('lib/companion-image-limits.ts', {});
const server = load('lib/companion-image-server.ts', { 'server-only': {}, sharp: { default: sharp }, './companion-image-limits': limits });

test('real JPEG/PNG/WebP validation and oriented, transparent, bounded display derivatives', async () => {
  for (const format of ['jpeg', 'png', 'webp']) {
    const source = await sharp({ create: { width: 3000, height: 1500, channels: 4, background: { r: 30, g: 80, b: 120, alpha: 0.5 } } })[format]().toBuffer();
    const copy = Buffer.from(source);
    await server.validateCompanionImage(source, 'image/' + format);
    const result = await server.createCompanionDisplayImage(source, 'image/' + format);
    const bytes = Buffer.from(result.split(',')[1], 'base64');
    assert.ok(bytes.length <= limits.TRANSPORT_IMAGE_BYTES);
    assert.ok(Buffer.byteLength(JSON.stringify({ referencePhoto: { dataUrl: result, name: 'Saved' } })) < limits.IMAGE_PAYLOAD_BYTES);
    const info = await sharp(bytes).metadata();
    assert.equal(info.width, 1280); assert.equal(info.height, 640, 'phone/tablet display size (was 2048)');
    if (format !== 'jpeg') assert.equal(info.hasAlpha, true);
    assert.deepEqual(source, copy);
    // Lesson-photo copy: binary WebP, at most 1024 px, alpha kept, original untouched.
    const webp = await server.createCompanionDisplayWebp(source, 'image/' + format);
    const webpInfo = await sharp(webp).metadata();
    assert.equal(webpInfo.format, 'webp'); assert.equal(webpInfo.width, 1024); assert.equal(webpInfo.height, 512);
    if (format !== 'jpeg') assert.equal(webpInfo.hasAlpha, true);
    assert.ok(webp.length < bytes.length, 'smaller than the chat display copy');
    assert.deepEqual(source, copy);
  }
  const oriented = await sharp({ create: { width: 90, height: 40, channels: 3, background: 'red' } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const output = await server.createCompanionDisplayImage(oriented, 'image/jpeg');
  const info = await sharp(Buffer.from(output.split(',')[1], 'base64')).metadata();
  assert.equal(info.width, 40); assert.equal(info.height, 90); assert.equal(info.orientation, undefined);
});

test('reject empty, spoofed, truncated, oversize and excessive-dimension images', async () => {
  const valid = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } }).png().toBuffer();
  for (const [bytes, mime] of [[Buffer.alloc(0), 'image/png'], [valid, 'image/jpeg'], [valid.subarray(0, 35), 'image/png'], [Buffer.alloc(limits.ORIGINAL_IMAGE_BYTES + 1), 'image/png']]) {
    await assert.rejects(server.validateCompanionImage(bytes, mime));
  }
  const tooWide = await sharp({ create: { width: 17000, height: 1, channels: 3, background: 'red' } }).png().toBuffer();
  await assert.rejects(server.validateCompanionImage(tooWide, 'image/png'));
  const tooManyPixels = await sharp({ create: { width: 6500, height: 6500, channels: 3, background: 'red' } }).png().toBuffer();
  await assert.rejects(server.validateCompanionImage(tooManyPixels, 'image/png'));
  await server.validateCompanionImage(valid, 'image/png', valid.length);
  await assert.rejects(server.validateCompanionImage(valid, 'image/png', valid.length - 1));
});

function browser({ outputSize = 1000, outputType = 'image/webp', width = 3000, height = 1500, decodeFailure = false } = {}) {
  const revoked = [], draws = [], outputs = []; const canvas = { getContext: () => ({ drawImage: (...args) => draws.push(args) }), toBlob: (fn, mime, quality) => { outputs.push({ width: canvas.width, height: canvas.height, mime, quality }); fn(new Blob([new Uint8Array(outputSize)], { type: outputType })); } };
  const client = load('lib/companion-image-client.ts', { './companion-image-limits': limits }, {
    URL: { createObjectURL: () => 'blob:local', revokeObjectURL: value => revoked.push(value) },
    Image: class { naturalWidth = width; naturalHeight = height; async decode() { if (decodeFailure) throw new Error('decode'); } },
    document: { createElement: () => canvas },
  });
  return { ...client, revoked, draws, outputs };
}
test('browser keeps small originals, prepares large selections within budget and preserves ratio', async () => {
  for (const mime of ['image/jpeg', 'image/png', 'image/webp']) {
    const f = browser(); const small = new File([new Uint8Array(limits.TRANSPORT_IMAGE_BYTES)], 'small', { type: mime });
    assert.equal(await f.prepareCompanionChatImage(small), small); assert.equal(f.outputs.length, 0);
    const large = new File([new Uint8Array(limits.ORIGINAL_IMAGE_BYTES)], 'original', { type: mime });
    const prepared = await f.prepareCompanionChatImage(large);
    assert.ok(prepared.size <= limits.TRANSPORT_IMAGE_BYTES); assert.equal(prepared.type, 'image/webp');
    assert.equal(f.outputs[0].width / f.outputs[0].height, 2);
    const form = new FormData(); form.append('message', 'x'.repeat(100_000)); form.append('image', prepared);
    assert.ok((await new Response(form).blob()).size < limits.IMAGE_PAYLOAD_BYTES);
    assert.equal(f.revoked.length, 2);
  }
});
test('browser fails closed on unsuccessful compression, decode failure, invalid selection or dimensions', async () => {
  const large = new File([new Uint8Array(limits.TRANSPORT_IMAGE_BYTES + 1)], 'large', { type: 'image/png' });
  for (const options of [{ outputSize: limits.TRANSPORT_IMAGE_BYTES + 1 }, { decodeFailure: true }, { width: 17000 }, { width: 6500, height: 6500 }, { outputType: 'text/plain' }]) {
    const f = browser(options); await assert.rejects(f.prepareCompanionChatImage(large)); assert.equal(f.revoked.length, 1);
  }
  for (const file of [new File([], 'empty', { type: 'image/png' }), new File(['x'], 'bad', { type: 'text/plain' }), new File([new Uint8Array(limits.ORIGINAL_IMAGE_BYTES + 1)], 'oversize', { type: 'image/png' })]) await assert.rejects(browser().prepareCompanionChatImage(file));
  const fallback = browser({ outputType: 'image/png' }); assert.equal((await fallback.prepareCompanionChatImage(large)).type, 'image/png');
});

test('learner copies of the approved Maps screens are pixel-identical to the reviewed PNG masters', async () => {
  const sharp = (await import('sharp')).default;
  for (const name of ['maps-destination-entry-v1', 'maps-route-overview-v1']) {
    const master = await sharp(`public/explore-visuals/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const display = await sharp(`public/explore-visuals/${name}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([display.info.width, display.info.height], [master.info.width, master.info.height]);
    assert.ok(display.data.equals(master.data), `${name}: every pixel matches the approved image`);
  }
});
