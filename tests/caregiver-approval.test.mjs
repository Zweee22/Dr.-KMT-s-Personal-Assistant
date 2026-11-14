import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/caregiver-approval.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: () => ({}) });
test('eligibility requires literal true and fails closed on RPC failures', async () => {
  for (const data of [true, false, null, 'true', {}, 1]) {
    assert.equal(await exports.isApprovedCaregiver({ rpc: async name => { assert.equal(name, 'is_approved_caregiver'); return { data, error: null }; } }), data === true);
  }
  assert.equal(await exports.isApprovedCaregiver({ rpc: async () => ({ data: true, error: {} }) }), false);
  assert.equal(await exports.isApprovedCaregiver({ rpc: async () => { throw new Error('private'); } }), false);
});

test('unapproved caregiver cannot reach privileged access status, PIN change or revoke', async () => {
  const route = {};
  const deps = {
    '@/lib/caregiver-approval': exports,
    '@/lib/companion-access-pin': {},
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => true },
    '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'synthetic-caregiver', is_anonymous: false } }, error: null }) }, rpc: async () => ({ data: false, error: null }), from: () => { throw new Error('Must deny before profile lookup'); } }) },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => { throw new Error('Must deny before privileged access'); } },
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/profiles/[profileId]/companion-access/route.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: route, require: name => deps[name], Response });
  for (const method of ['GET', 'POST', 'DELETE']) {
    const response = await route[method]({}, { params: Promise.resolve({ profileId: 'synthetic-profile' }) });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
