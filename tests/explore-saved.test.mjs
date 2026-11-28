import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';
function load(path, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => deps[name], Buffer, Request, Response, URL, process: { env: { COMPANION_ACCESS_CODE_HMAC_KEY: 'test-only-key-'.repeat(4) } } });
  return exports;
}
const visuals = load('lib/explore-visuals.ts');
const guide = load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'), './explore-visuals': visuals });
const sources = load('lib/explore-sources.ts');
const matching = load('lib/explore-visual-matching.ts', { './explore-visuals': visuals });
const saved = load('lib/explore-saved-server.ts', { 'node:crypto': crypto, './explore': guide, './explore-sources': sources, './explore-visual-matching': matching, './explore-saved': { MAX_SNAPSHOT_BYTES: 262144 } });
const content = { kind: 'guide', title: 'Search', question: '', notice: '', steps: [{ heading: 'Search', instruction: 'Type a destination.', safetyNote: 'Stop before using your phone.', sourceIds: [], action: 'search', application: 'google-maps', visualId: 'action-search-v1' }], sources: [] };
const provenance = { id: 'search-lesson', version: 1, startingPoint: 'beginning' };
const envelope = () => saved.issueSavedGuide(content, 'owned', 'my', 'iphone', provenance);
test('signed provenance binds profile and exact content; invalid, oversized and non-guide payloads fail', () => {
  const e = envelope(); assert.ok(saved.verifySavedGuide(e, 'owned'));
  assert.equal(saved.verifySavedGuide(e, 'stranger'), null);
  const changed = structuredClone(e); changed.snapshot.guide.steps[0].instruction = 'Different';
  assert.equal(saved.verifySavedGuide(changed, 'owned'), null);
  assert.equal(saved.verifySavedGuide({ ...e, signature: 'invalid' }, 'owned'), null);
  assert.equal(saved.parseSavedSnapshot({ ...e.snapshot, padding: 'x'.repeat(262144) }), null);
  assert.equal(saved.parseSavedSnapshot({ ...e.snapshot, guide: { ...content, kind: 'clarification' } }), null);
  assert.equal(saved.parseSavedSnapshot({ ...e.snapshot, guide: { ...content, sources: [{ id: 'fake', url: 'https://fake.test', checkedAt: new Date().toISOString() }] } }), null);
});
test('snapshot preserves saved language, safety and historical sources; withdrawn/mismatched visuals fall back', () => {
  const s = envelope().snapshot;
  const parsed = saved.parseSavedSnapshot(s);
  assert.equal(parsed.language, 'my'); assert.equal(parsed.guide.steps[0].safetyNote, content.steps[0].safetyNote);
  const resource = sources.exploreResources[0];
  const withSource = { ...s, guide: { ...content, sources: [{ id: resource.id, label: resource.label, url: resource.url, checkedAt: '2026-01-01T00:00:00Z' }] } };
  assert.equal(saved.parseSavedSnapshot(withSource).guide.sources[0].checkedAt, '2026-01-01T00:00:00Z');
  for (const visualId of ['withdrawn-id', 'action-tap-v1', 'https://fake.test/image.svg']) {
    assert.equal(saved.parseSavedSnapshot({ ...s, guide: { ...content, steps: [{ ...content.steps[0], visualId }] } }).guide.steps[0].visualId, null);
  }
});
function endpoint({ mode = 'end-user', origin = true } = {}) {
  const rows = new Map(); let rpcCalls = 0;
  const client = { async rpc(name, args) {
    assert.equal(args.p_profile_id, 'owned');
    assert.equal(args.p_auth_user_id, 'session');
    if (name === 'read_explore_guides') {
      const data = [...rows.entries()].filter(([id, row]) => row.guide.curated && (!args.p_id || args.p_id === id))
        .map(([id, row]) => ({ id, guide: row.guide, saved_at: '2026-11-28' }));
      return { data };
    }
    if (name === 'remove_explore_guide') {
      if (rows.get(args.p_id)?.guide.curated) rows.delete(args.p_id);
      return { data: true };
    }
    assert.equal(name, 'save_explore_guide');
    rpcCalls++;
    if ([...rows.values()].filter(row => row.guide.curated).length >= 30 && !rows.has(args.p_guide.id)) return { data: 'limit' };
    rows.set(args.p_guide.id, { guide: structuredClone(args.p_guide) });
    return { data: 'saved' };
  } };
  const route = load('app/api/companion/explore/saved/route.ts', {
    '@/lib/companion-authorization': { resolveCompanionAccess: async () => ({ ok: true, mode, profile: { id: 'owned' }, user: { id: 'session' }, supabase: client }) },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => origin },
    '@/lib/explore-saved-server': saved,
    '@/lib/explore-approved-server': { approvedSnapshot: async value => value?.curated ? saved.parseSavedSnapshot(value) : null, exploreLanguage: () => 'my' },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => client },
  });
  const request = (method, body, query = '') => new Request(`https://example.test/api/companion/explore/saved${query}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) });
  return { route, rows, request, calls: () => rpcCalls };
}
test('explicit save/list/reopen/delete persists snapshot, is idempotent and never invokes AI admission', async () => {
  const f = endpoint(), e = envelope();
  assert.equal((await f.route.GET(f.request('GET'))).status, 200); assert.equal(f.rows.size, 0);
  assert.equal((await f.route.POST(f.request('POST', e))).status, 200);
  assert.equal((await f.route.POST(f.request('POST', e))).status, 200); assert.equal(f.rows.size, 1);
  const reopened = await (await f.route.GET(f.request('GET', null, `?id=${e.snapshot.id}`))).json();
  assert.equal(reopened.snapshot.language, 'my'); assert.equal(reopened.snapshot.guide.steps.length, 1);
  assert.ok(saved.verifySavedGuide(reopened.saveEnvelope, 'owned'));
  assert.equal(f.calls(), 2); // Only the scoped save/read/remove RPCs are available in the fixture.
  assert.equal((await f.route.DELETE(f.request('DELETE', { id: e.snapshot.id }))).status, 200);
  assert.equal(f.rows.size, 0);
});
test('authorization, CSRF, tampering, missing rows and 30-guide limit fail safely', async () => {
  for (const options of [{ mode: 'caregiver' }, { origin: false }]) {
    const f = endpoint(options); assert.equal((await f.route.POST(f.request('POST', envelope()))).status, 403); assert.equal(f.calls(), 0);
    assert.equal((await f.route.DELETE(f.request('DELETE', { id: envelope().snapshot.id }))).status, 403);
  }
  const f = endpoint();
  assert.equal((await f.route.GET(f.request('GET', null, '?profileId=stranger'))).status, 400);
  assert.equal((await f.route.GET(f.request('GET', null, `?id=${crypto.randomUUID()}`))).status, 404);
  assert.equal((await f.route.POST(f.request('POST', { ...envelope(), signature: '0'.repeat(64) }))).status, 400);
  for (let i = 0; i < 30; i++) assert.equal((await f.route.POST(f.request('POST', envelope()))).status, 200);
  assert.equal((await f.route.POST(f.request('POST', envelope()))).status, 409);
});
test('streamed request rejects excessive payload and migration keeps browser writes and caregivers out', async () => {
  assert.equal(await saved.readSavedBody(new Request('https://example.test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ x: 'x'.repeat(270000) }) })), null);
  const sql = fs.readFileSync('supabase/migrations/20261105120000_explore_saved_guides.sql', 'utf8');
  for (const token of ['ENABLE ROW LEVEL SECURITY', 'GRANT SELECT, DELETE', 'FOR UPDATE', '>= 30', '262144', 'ON DELETE CASCADE', 'end_user_auth_id', 'TO service_role']) assert.ok(sql.includes(token));
  assert.ok(!/CREATE POLICY[^;]+FOR (INSERT|UPDATE)/s.test(sql));
  const api = fs.readFileSync('app/api/companion/explore/saved/route.ts', 'utf8');
  assert.ok(!/openai|admit_companion_ai_message/i.test(api));
});

test('legacy signed envelopes verify unchanged and saved IDs survive newly preferred visuals', () => {
  const e = envelope();
  assert.equal(e.snapshot.guide.steps[0].visualIntent, undefined);
  const rawBefore = JSON.stringify(e);
  assert.ok(saved.verifySavedGuide(e, 'owned')); assert.equal(JSON.stringify(e), rawBefore);
  const generic = visuals.exploreVisuals.find(asset => asset.id === 'action-tap-v1');
  const semantic = visuals.exploreVisuals.find(asset => asset.id === 'translate-languages-v1');
  const context = { application: 'google-translate', device: 'unknown', visualIntent: 'select-languages' };
  assert.equal(matching.matchExploreVisual('tap', context), semantic.id);
  assert.equal(matching.validExploreVisualId(generic.id, 'tap', context), generic.id);
  const snapshot = { ...e.snapshot, device: 'unknown', guide: { ...content, steps: [{ ...content.steps[0], action: 'tap', application: 'google-translate', visualIntent: 'select-languages', visualId: generic.id }] } };
  assert.equal(saved.parseSavedSnapshot(snapshot).guide.steps[0].visualId, generic.id);
  assert.equal(saved.parseSavedSnapshot({ ...snapshot, guide: { ...snapshot.guide, steps: [{ ...snapshot.guide.steps[0], visualId: semantic.id }] } }).guide.steps[0].visualId, semantic.id);
  assert.equal(saved.parseSavedSnapshot({ ...snapshot, guide: { ...snapshot.guide, steps: [{ ...snapshot.guide.steps[0], visualIntent: 'none', visualId: semantic.id }] } }).guide.steps[0].visualId, null);
  // No new semantic match is attached to a legacy guide without intent metadata.
  assert.equal(saved.parseSavedSnapshot(e.snapshot).guide.steps[0].visualId, 'action-search-v1');
});

test('Maps saved IDs survive normalization while legacy signatures and generic visuals remain unchanged', () => {
 const legacy = envelope(), unchanged = JSON.stringify(legacy);
 assert.ok(saved.verifySavedGuide(legacy, 'owned')); assert.equal(JSON.stringify(legacy), unchanged);
 assert.equal(saved.parseSavedSnapshot(legacy.snapshot).guide.steps[0].visualId, 'action-search-v1');
 const step = { ...content.steps[0], application: 'google-maps', visualIntent: 'enter-destination', visualId: 'maps-destination-entry-v1' };
 const signed = saved.issueSavedGuide({ ...content, steps: [step] }, 'owned', 'my', 'unknown');
 assert.ok(saved.verifySavedGuide(signed, 'owned'));
 assert.equal(saved.parseSavedSnapshot(signed.snapshot).guide.steps[0].visualId, step.visualId);
 const generic = { ...signed.snapshot, guide: { ...content, steps: [{ ...step, visualId: 'action-search-v1' }] } };
 assert.equal(saved.parseSavedSnapshot(generic).guide.steps[0].visualId, 'action-search-v1');
 const missingIntent = { ...signed.snapshot, guide: { ...content, steps: [{ ...step, visualIntent: undefined }] } };
 assert.equal(saved.parseSavedSnapshot(missingIntent).guide.steps[0].visualId, null);
 const asset = visuals.exploreVisuals.find(item => item.id === step.visualId), originalStatus = asset.status;
 try { asset.status = 'withdrawn'; assert.equal(saved.parseSavedSnapshot(signed.snapshot).guide.steps[0].visualId, null); }
 finally { asset.status = originalStatus; }
 assert.equal(saved.parseSavedSnapshot({ ...signed.snapshot, guide: { ...content, steps: [{ ...step, visualId: 'missing-image-id' }] } }).guide.steps[0].visualId, null);
});


test('new reliability notes and curated source metadata survive existing signed snapshots without regeneration', () => {
  const reliability = load('lib/explore-reliability.ts');
  const resource = sources.exploreResources.find(item => item.id === 'payment-safety-ftc');
  const generated = { ...content, title: 'Pay online', steps: [
    { heading: 'Review', instruction: 'Review the amount and recipient.', sourceIds: [resource.id], safetyNote: '', action: 'none', application: 'other', visualIntent: 'none', visualId: null },
    { heading: 'Check', instruction: 'Check the service status.', sourceIds: [], safetyNote: '', action: 'none', application: 'other', visualIntent: 'none', visualId: null },
  ], sources: [{ id: resource.id, label: resource.label, url: resource.url, checkedAt: '2026-11-06T12:00:00Z' }] };
  const guarded = { ...reliability.applyExploreReliability(generated, { task: 'Pay online', device: 'unknown', country: '', clarification: '' }, 'my'), sources: generated.sources };
  const envelope = saved.issueSavedGuide(guarded, 'owned', 'my', 'unknown');
  assert.ok(saved.verifySavedGuide(envelope, 'owned'));
  const reopened = saved.parseSavedSnapshot(envelope.snapshot);
  assert.equal(reopened.version, 1); assert.equal(reopened.language, 'my');
  assert.equal(reopened.guide.steps[0].safetyNote, guarded.steps[0].safetyNote);
  assert.equal(reopened.guide.steps[1].safetyNote, guarded.steps[1].safetyNote);
  assert.equal(reopened.guide.sources[0].checkedAt, '2026-11-06T12:00:00Z');
});

test('shared route illustration intents reopen through the existing signed snapshot format', () => {
  for (const visualIntent of ['get-directions', 'select-travel-mode', 'review-route']) {
    const generated = { ...content, steps: [{ ...content.steps[0], action: 'tap', application: 'google-maps', visualIntent, visualId: 'maps-route-overview-v1' }] };
    const signed = saved.issueSavedGuide(generated, 'owned', 'en', 'unknown');
    const original = JSON.stringify(signed);
    assert.ok(saved.verifySavedGuide(signed, 'owned'));
    assert.equal(saved.parseSavedSnapshot(signed.snapshot).guide.steps[0].visualId, 'maps-route-overview-v1');
    assert.equal(JSON.stringify(signed), original);
    const asset = visuals.exploreVisuals.find(asset => asset.id === 'maps-route-overview-v1'), status = asset.status;
    try {
      asset.status = 'withdrawn';
      assert.equal(saved.parseSavedSnapshot(signed.snapshot).guide.steps[0].visualId, null);
      assert.ok(saved.verifySavedGuide(signed, 'owned')); // no snapshot rewrite/resign
    } finally { asset.status = status; }
  }
});
test('adaptive metadata survives v1 snapshot signing/storage; legacy signatures remain valid and progress stays separate',async()=>{
 const legacy=envelope();assert.ok(saved.verifySavedGuide(legacy,'owned'));assert.equal(saved.parseSavedSnapshot(legacy.snapshot).guide.steps[0].checkpoint,undefined);
 const dynamic={...content,steps:[{...content.steps[0],checkpoint:{version:1,noInstruction:'Look for the search field again.',completion:true}}]};
 const signed=saved.issueSavedGuide(dynamic,'owned','my','unknown',provenance);assert.equal(signed.snapshot.version,1);assert.ok(saved.verifySavedGuide(signed,'owned'));
 const normalized=saved.parseSavedSnapshot(signed.snapshot);assert.equal(normalized.guide.steps[0].checkpoint.noInstruction,dynamic.steps[0].checkpoint.noInstruction);assert.equal(normalized.language,'my');assert.ok(!('index' in normalized));
 const api=endpoint();const request=(method,body)=>new Request('https://example.test/api/companion/explore/saved',{method,headers:{'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal((await api.route.POST(request('POST',signed))).status,200);
 const opened=await (await api.route.GET(new Request(`https://example.test/api/companion/explore/saved?id=${signed.snapshot.id}`))).json();assert.equal(opened.snapshot.guide.steps[0].checkpoint.version,1);
 const tampered=structuredClone(signed);tampered.snapshot.guide.steps[0].checkpoint.noInstruction='Different recovery';assert.equal(saved.verifySavedGuide(tampered,'owned'),null);assert.equal(saved.verifySavedGuide(signed,'other-household'),null);
});

test('curated versions and authoring sources persist unchanged through signing, saving and reopening',()=>{
 const guideContent=JSON.parse(fs.readFileSync('content/explore/google-translate-text.en.v1.json','utf8'));
 const sourcesForLesson=sources.savedSourceReferences.filter(s=>s.id.startsWith('translate-text-')).map(({id,label,url})=>({id,label,url,checkedAt:'2026-11-09T00:00:00.000Z'}));
 const original={...guideContent,sources:sourcesForLesson};const provenance={id:'google-translate-text',version:1,startingPoint:'beginning'};
 const issued=saved.issueSavedGuide(original,'owned','en','unknown',provenance);assert.ok(saved.verifySavedGuide(issued,'owned'));const parsed=saved.parseSavedSnapshot(issued.snapshot);assert.equal(parsed.curated.version,1);assert.equal(parsed.curated.id,provenance.id);assert.equal(parsed.language,'en');assert.equal(parsed.guide.steps[0].instruction,original.steps[0].instruction);
 const persisted=JSON.parse(JSON.stringify(issued.snapshot));original.steps[0].instruction='Future edition';const reopened=saved.parseSavedSnapshot(persisted);assert.notEqual(reopened.guide.steps[0].instruction,original.steps[0].instruction);assert.equal(reopened.curated.version,1);assert.equal(reopened.guide.sources[0].checkedAt,'2026-11-09T00:00:00.000Z');assert.ok(saved.verifySavedGuide(saved.signSavedSnapshot(reopened,'owned'),'owned'));
 const tampered=structuredClone(issued);tampered.snapshot.curated.version=2;assert.equal(saved.verifySavedGuide(tampered,'owned'),null);
 for(const version of [0,-1,1.5]) assert.equal(saved.parseSavedSnapshot({...persisted,curated:{...provenance,version}}),null);
 // Same shared adaptive transformation and viewer contract as generated guides.
 const adaptive=load('lib/explore-adaptive.ts');assert.equal(adaptive.guideCheckpoints(reopened.guide).length,guideContent.steps.length);
});

test('curated snapshot goes through the existing manual Save and reopen endpoints without registry substitution',async()=>{
 const c=JSON.parse(fs.readFileSync('content/explore/google-translate-text.en.v1.json','utf8'));
 const refs=sources.savedSourceReferences.filter(s=>s.id.startsWith('translate-text-')).map(({id,label,url})=>({id,label,url,checkedAt:'2026-11-09T00:00:00.000Z'}));
 const e=saved.issueSavedGuide({...c,sources:refs},'owned','en','unknown',{id:'google-translate-text',version:1,startingPoint:'app-open'});
 const f=endpoint();assert.equal((await f.route.POST(f.request('POST',e))).status,200);assert.equal(f.rows.size,1);
 const reopened=await (await f.route.GET(f.request('GET',null,`?id=${e.snapshot.id}`))).json();assert.equal(reopened.snapshot.curated.version,1);assert.equal(reopened.snapshot.curated.startingPoint,'app-open');assert.equal(reopened.snapshot.guide.steps[0].instruction,c.steps[0].instruction);assert.ok(saved.verifySavedGuide(reopened.saveEnvelope,'owned'));assert.equal(f.calls(),1);
});

test('uploaded immutable media references survive signing, saving and historical reopening without URLs',async()=>{
 const media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Example interface',attribution:'Original teaching image',reviewed:true};
 const original={...content,steps:[{...content.steps[0],media}]};const signed=saved.issueSavedGuide(original,'owned','en','unknown',{id:'media-lesson',version:1,startingPoint:'beginning'});
 const persisted=JSON.parse(JSON.stringify(signed));assert.ok(saved.verifySavedGuide(persisted,'owned'));const reopened=saved.parseSavedSnapshot(persisted.snapshot);assert.equal(reopened.guide.steps[0].media.key,media.key);
 const later={...media,key:'abcdef12-1234-1234-1234-123456789abc.webp'};assert.notEqual(reopened.guide.steps[0].media.key,later.key);
 const changed=structuredClone(persisted);changed.snapshot.guide.steps[0].media.key=later.key;assert.equal(saved.verifySavedGuide(changed,'owned'),null);
 const invalid=structuredClone(persisted.snapshot);invalid.guide.steps[0].media.key='https://untrusted/image.png';assert.equal(saved.parseSavedSnapshot(invalid),null);
});

test('older signed snapshots stay valid while optional popup references are checked independently', () => {
 const old = envelope(); assert.ok(saved.verifySavedGuide(old, 'owned'));
 assert.equal(saved.parseSavedSnapshot(old.snapshot).guide.steps[0].popupVisuals, undefined);
 const lesson = structuredClone(content);
 lesson.steps[0] = { ...lesson.steps[0], heading: 'Find Settings', instruction: 'Find Wi-Fi in Settings.', checkpoint: { version: 1, noInstruction: 'Find the Camera app.', completion: true }, popupVisuals: {
  yes: { action: 'none', application: 'other', visualIntent: 'recognize-wifi', visualId: 'concept-wifi-v1' },
  no: { action: 'none', application: 'other', visualIntent: 'recognize-camera', visualId: 'concept-settings-v1' },
 } };
 const e = saved.issueSavedGuide(lesson, 'owned', 'en', 'unknown');
 assert.ok(saved.verifySavedGuide(e, 'owned'));
 const parsed = saved.parseSavedSnapshot(e.snapshot);
 assert.equal(parsed.guide.steps[0].popupVisuals.yes.visualId, 'concept-wifi-v1');
 assert.equal(parsed.guide.steps[0].popupVisuals.no.visualId, null);
 const changed = structuredClone(e); changed.snapshot.guide.steps[0].popupVisuals.yes.visualId = 'concept-power-v1';
 assert.equal(saved.verifySavedGuide(changed, 'owned'), null);
});

test('legacy generated rows stay stored but are hidden, cannot reopen and cannot be saved again', async () => {
  const f = endpoint();
  const legacy = saved.issueSavedGuide(content, 'owned', 'my', 'iphone');
  const approved = envelope();
  f.rows.set(legacy.snapshot.id, { guide: legacy.snapshot });
  f.rows.set(approved.snapshot.id, { guide: approved.snapshot });
  const { guides } = await (await f.route.GET(f.request('GET'))).json();
  assert.deepEqual(guides.map(guide => guide.id), [approved.snapshot.id]);
  assert.equal((await f.route.GET(f.request('GET', null, `?id=${legacy.snapshot.id}`))).status, 404);
  assert.equal((await f.route.POST(f.request('POST', legacy))).status, 400);
  assert.equal(f.calls(), 0);
  assert.equal(f.rows.size, 2);
});
