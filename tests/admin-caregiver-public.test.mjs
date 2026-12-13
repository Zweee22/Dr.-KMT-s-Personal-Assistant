import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const course = 'draft-12345678-1234-1234-1234-123456789abc';
function load(state) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('app/api/admin/explore/caregiver-public/route.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const query = { select: () => query, is: () => query, order: () => query, limit: async () => ({ data: [
    { course_id: course, language: 'my', author_name: 'Daw Aye', published_at: '2026-12-13T00:00:00Z', edition: { content: { guide: { title: 'Viber' } } } },
  ], error: null }) };
  vm.runInNewContext(code, { exports, Response, Request, URL, require: name => ({
    '@/lib/explore-admin': { resolveExploreAdmin: async () => state.admin ? { supabase: { rpc: async (n, a) => { state.calls.push([n, a]); return { data: state.answer, error: null }; } } } : null },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => state.sameOrigin },
    '@/lib/caregiver-draft-content': { draftIdPattern: /^draft-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/ },
    '@/lib/help-threads': { readJsonBody: async request => request.json() },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ from: () => query }) },
  })[name] });
  return exports;
}
const post = (route, body) => route.POST(new Request('https://x.test', { method: 'POST', body: JSON.stringify(body) }));

test('admin lists caregiver public lessons; others are refused', async () => {
  assert.equal((await load({ admin: false }).GET()).status, 403);
  const body = await (await load({ admin: true }).GET()).json();
  assert.deepEqual(body.items, [{ courseId: course, language: 'my', title: 'Viber', author: 'Daw Aye', publishedAt: '2026-12-13T00:00:00Z' }]);
});

test('admin withdraw: origin, admin, id and RPC result are all checked', async () => {
  const state = { admin: true, sameOrigin: false, answer: true, calls: [] };
  assert.equal((await post(load(state), { courseId: course })).status, 403);
  state.sameOrigin = true; state.admin = false;
  assert.equal((await post(load(state), { courseId: course })).status, 403);
  state.admin = true;
  assert.equal((await post(load(state), { courseId: 'grab-ride' })).status, 400);
  assert.equal((await post(load(state), { courseId: course })).status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(state.calls)), [['withdraw_caregiver_public_edition', { p_course: course }]]);
  state.answer = false;
  assert.equal((await post(load(state), { courseId: course })).status, 409);
});
