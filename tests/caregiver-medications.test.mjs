import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file, deps = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require: name => deps[name], Response, Request, Date, Map, Set });
 return exports;
}
const helper = load('lib/medication-schedules.ts');
const valid = { action: 'create', requestId: '11111111-1111-4111-8111-111111111111', name: 'Example', instructions: '', times: ['08:00','20:00'], weekdays: [1,3,5] };
test('medication validation bounds names, instructions, weekdays and distinct minute-resolution times', () => {
 assert.equal(helper.validateMedicationInput(valid).name, 'Example');
 for (const patch of [{ name: '' }, { name: 'x'.repeat(201) }, { instructions: 'x'.repeat(2001) }, { times: ['24:00'] }, { times: ['08:00','08:00'] }, { times: [] }, { times: ['08:00:01'] }, { weekdays: [0] }, { weekdays: [1,1] }, { weekdays: [] }, { action: {} }, { requestId: 'bad' }]) assert.throws(() => helper.validateMedicationInput({ ...valid, ...patch }));
 assert.throws(() => helper.validateMedicationInput({ ...valid, action: 'edit', scheduleId: valid.requestId, expectedVersion: 1 }));
 for (const action of ['pause','resume','archive']) assert.equal(helper.validateMedicationInput({ action, scheduleId: valid.requestId, expectedVersion: 2 }).action, action);
});
test('version display preserves current content until the exact UTC boundary and ignores superseded empty intervals', () => {
 const base = { schedule_id: 'one', medication_name: 'Example', instructions: '', local_time: '08:00', weekdays: [1], state: 'active', timezone_snapshot: 'Asia/Yangon' };
 const rows = [ { ...base, version: 1, effective_from: '2026-10-10T00:00:00Z', effective_until: '2026-10-11T17:30:00Z' }, { ...base, version: 2, state: 'paused', effective_from: '2026-10-11T17:30:00Z', effective_until: '2026-10-11T17:30:00Z' }, { ...base, version: 3, timezone_snapshot: 'Europe/Berlin', effective_from: '2026-10-11T17:30:00Z', effective_until: null } ];
 const before = helper.groupMedicationVersions(rows, Date.parse('2026-10-11T17:29:59Z'))[0];
 assert.equal(before.current.version, 1); assert.equal(before.upcoming.version, 3);
 const after = helper.groupMedicationVersions(rows, Date.parse('2026-10-11T17:30:00Z'))[0];
 assert.equal(after.current.version, 3); assert.equal(after.upcoming, null);
});
function fixture({ mode = 'caregiver', authorized = true, origin = true, error = null } = {}) {
 const calls = [];
 const route = load('app/api/profiles/[profileId]/medications/route.ts', {
  '@/lib/medication-schedules': helper,
  '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
  '@/lib/companion-authorization': { resolveCompanionAccess: async () => authorized ? { ok: true, mode, user: { id: 'verified-owner' }, profile: { id: 'verified-profile', timezone: 'Asia/Yangon' }, supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }) } } : { ok: false, status: 403 } },
  '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name,args) => { calls.push([name,args]); return { error }; } }) },
 });
 const context = { params: Promise.resolve({ profileId: 'requested-profile' }) };
 return { calls, get: () => route.GET(new Request('https://app.example/api'), context), post: (body = valid) => route.POST(new Request('https://app.example/api', { method: 'POST', body: JSON.stringify(body) }), context) };
}
test('medication routes reject Companion, unapproved and cross-origin mutation before privileged calls', async () => {
 for (const options of [{ mode: 'end-user' }, { authorized: false }, { origin: false }]) { const f = fixture(options); assert.equal((await f.post()).status, 403); assert.equal(f.calls.length, 0); }
 assert.equal((await fixture({ mode: 'end-user' }).get()).status, 403);
 const bad = fixture(); assert.equal((await bad.post({ ...valid, times: ['25:00'] })).status, 400); assert.equal(bad.calls.length, 0);
});
test('approved mutation uses verified identity and profile; conflicts and failures are explicit', async () => {
 const f = fixture(); const response = await f.post({ ...valid, p_actor: 'attacker', profileId: 'other' });
 assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
 assert.equal(f.calls[0][0], 'manage_caregiver_medication'); assert.equal(f.calls[0][1].p_actor, 'verified-owner'); assert.equal(f.calls[0][1].p_profile_id, 'verified-profile');
 for (const [code,status] of [['40001',409],['22023',400],['42501',503]]) assert.equal((await fixture({ error: { code } }).post()).status, status);
 const read = await f.get(); assert.equal(read.status, 200); assert.equal(read.headers.get('cache-control'), 'no-store');
});
