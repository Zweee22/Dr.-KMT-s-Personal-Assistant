import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverTiming } from './helpers/server-timing.mjs';

test('Server-Timing sums repeated steps, drops unsafe names and adds the total', async () => {
  assert.equal(serverTiming.serverTimingHeader([{ name: 'db', ms: 10 }, { name: 'db', ms: 5.55 }, { name: 'Bad Name;x', ms: 3 }, { name: 'ai', ms: -2 }]), 'db;dur=15.6, ai;dur=0.0');
  const handler = serverTiming.withServerTiming(async (value) => {
    await serverTiming.measure('auth', Promise.resolve(1));
    await serverTiming.measure('db', () => Promise.resolve(2));
    return Response.json({ value });
  });
  const response = await handler('x');
  assert.deepEqual(await response.json(), { value: 'x' });
  const header = response.headers.get('server-timing');
  assert.match(header, /^auth;dur=\d+\.\d, db;dur=\d+\.\d, total;dur=\d+\.\d$/);
  await assert.rejects(serverTiming.measure('db', Promise.reject(new Error('boom'))), /boom/, 'errors still propagate');
  assert.ok(!/profile|user|@/.test(header), 'no personal data in the header');
});
