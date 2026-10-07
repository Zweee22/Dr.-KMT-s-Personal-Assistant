import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { Readable } from 'node:stream';
import { NextRequestAdapter } from 'next/dist/server/web/spec-extension/adapters/next-request.js';
import { addRequestMeta } from 'next/dist/server/request-meta.js';
function checkOrigin(mode = 'development', configured = 'lan-test.example') {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/companion-request-origin.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, URL, process: { env: { NODE_ENV: mode, DEV_ALLOWED_ORIGINS: configured } }, require: () => ({}) });
  return exports.isSameOriginCompanionRequest;
}
function request(origin, host, extra = {}, url = 'http://localhost:3000/api/companion/logout') {
  return new Request(url, { method: 'POST', headers: { ...(origin === null ? {} : { Origin: origin }), ...(host === null ? {} : { Host: host }), ...extra } });
}
test('localhost and explicitly configured LAN origins must exactly match the incoming host, protocol and port', () => {
  const check = checkOrigin();
  assert.equal(check(request('http://localhost:3000', 'localhost:3000')), true);
  assert.equal(check(request('http://localhost:3000', null)), true);
  assert.equal(check(request('http://lan-test.example:3000', 'lan-test.example:3000')), true);
  assert.equal(checkOrigin('development', ' lan-test.example, another.local ')(request('http://another.local:3000', 'another.local:3000')), true);
  for (const [origin, host] of [
    ['http://lan-test.example:3000', 'localhost:3000'], ['http://localhost:3000', 'lan-test.example:3000'],
    ['https://lan-test.example:3000', 'lan-test.example:3000'], ['http://lan-test.example:4000', 'lan-test.example:4000'],
    ['http://evil.example:3000', 'evil.example:3000'], ['http://lan-test.example:3000', null],
    ['http://lan-test.example:3000', 'lan-test.example:3000/path'],
  ]) assert.equal(check(request(origin, host)), false, origin + ' / ' + host);
  assert.equal(checkOrigin('development', '')(request('http://lan-test.example:3000', 'lan-test.example:3000')), false);
  assert.equal(checkOrigin('development', '*.example')(request('http://evil.example:3000', 'evil.example:3000')), false);
});
test('missing, null, malformed and non-origin URL values fail closed', () => {
  for (const mode of ['development', 'production']) for (const origin of [null, '', 'null', 'not a URL', 'http://localhost:3000/', 'http://localhost:3000/path', 'http://user@localhost:3000', 'http://localhost:3000?x=1', 'http://localhost:3000#x', 'http://localhost:3000 https://evil.example', 'file://localhost']) {
    assert.equal(checkOrigin(mode)(request(origin, 'localhost:3000')), false, String(origin));
  }
});
test('forwarded headers cannot authorize an origin or override transport protocol', () => {
  const forged = { Forwarded: 'host=lan-test.example:3000;proto=https', 'X-Forwarded-Host': 'lan-test.example:3000', 'X-Forwarded-Proto': 'https' };
  for (const mode of ['development','production']) {
    assert.equal(checkOrigin(mode)(request('https://lan-test.example:3000', 'localhost:3000', forged)), false);
    assert.equal(checkOrigin(mode)(request('http://lan-test.example:3000', 'localhost:3000', forged)), false);
    assert.equal(checkOrigin(mode)(request('http://localhost:3000', 'localhost:3000', forged)), true);
  }
});
test('production ignores development host configuration and preserves the canonical URL boundary', () => {
  const check = checkOrigin('production');
  assert.equal(check(request('http://lan-test.example:3000', 'lan-test.example:3000')), false);
  assert.equal(check(request('https://app.example', 'app.example', {}, 'https://app.example/api/companion/logout')), true);
  assert.equal(check(request('https://evil.example', 'evil.example', { 'X-Forwarded-Host': 'evil.example' }, 'https://app.example/api/companion/logout')), false);
  assert.equal(check(request('http://app.example', 'app.example', {}, 'https://app.example/api/companion/logout')), false);
});
test('installed Next.js adapter normalization does not break configured LAN requests', () => {
  const req = { method: 'POST', url: '/api/companion/logout', headers: { host: 'lan-test.example:3000', origin: 'http://lan-test.example:3000' }, body: Readable.from([]) };
  addRequestMeta(req, 'initURL', 'http://localhost:3000/api/companion/logout');
  const adapted = NextRequestAdapter.fromNodeNextRequest(req, new AbortController().signal);
  assert.equal(new URL(adapted.url).origin, 'http://localhost:3000');
  assert.equal(checkOrigin()(adapted), true);
  assert.equal(checkOrigin('production')(adapted), false);
});
