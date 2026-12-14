import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import * as crypto from 'node:crypto';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes } from './helpers/astryx-fakes.mjs';

const id = '00000000-0000-0000-0000-000000000001';
const draftId = 'draft-00000000-0000-0000-0000-000000000002';
const categories = { 'google-maps': true, 'google-translate': true, grab: true, uber: true, 'food-ordering': true, 'online-payments': true, 'hotel-booking': true, other: true };
const authoringDefaults = { dailyPerCaregiver: 8, dailyGlobal: 100, categories, allowedTopics: '', blockedTopics: '', blockedReply: '' };
const settings = { ai: { explore: { model: 'test-model', timeoutSeconds: 90, maxOutputTokens: 9999 } }, lessonAuthoring: authoringDefaults };
const step = { heading: 'See the map?', instruction: 'Look at the map.', checkpoint: { version: 1, noInstruction: 'Open the map.', completion: true } };
const draft = { id: draftId, revision: 2, content: { id: draftId, language: 'en', topic: 'google-maps', guide: { steps: [step] } } };

function load(path, deps, env = {}, extras = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'), {
   compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
 }).outputText, { exports, require: name => deps[name] ?? astryxModule(name), ...extras, Request, Response, URL, AbortSignal, Buffer,
   process: { env: { OPENAI_API_KEY: 'fixture-only', COMPANION_ACCESS_CODE_HMAC_KEY: 'fixture-key'.repeat(4), ...env } } });
 return exports;
}
const inputs = load('lib/explore-authoring-input.ts', { './explore-cms-editor': { categoryLabels: { 'google-maps': 'Google Maps', grab: 'Grab', uber: 'Uber', 'food-ordering': 'Food ordering' } } });
function fixture({ lessonAuthoring = authoringDefaults, approved = true, household = true, state = 'admitted', output = { kind:'guide' }, suggest = 'Read the map.', ownDraft = true, staleAfter = false, venue = false } = {}) {
 const events = [];
 let draftReads = 0;
 const server = {
   authoringLimits: configured => ({ owner: configured.lessonAuthoring.dailyPerCaregiver, global: configured.lessonAuthoring.dailyGlobal }),
   aiDraft: (newId, topic, language, result) => result.kind === 'guide' ? { id: newId, topic, language } : null,
   suggestExploreStep: async (...args) => { events.push(['suggest', args[1], args[2].value]); return suggest; },
 };
 const query = {
   select(columns) { events.push(['select', columns]); return this; },
   eq(field, value) { events.push(['scope', field, value]); return this; },
   async maybeSingle() { return { data: household ? { id: 'person', full_record: 'PRIVATE' } : null }; },
 };
 const route = load('app/api/explore/drafts/assist/route.ts', {
   'node:crypto': { ...crypto, randomUUID: () => draftId.slice(6) },
   '@/lib/app-settings': { getAppSettings: async () => ({ ...settings, lessonAuthoring }) },
   '@/lib/caregiver-drafts-server': {
     caregiverDraftSession: async () => approved ? { owner:'owner', session: { from: () => query } } : null,
     getCaregiverDraft: async (_session, owner, requested) => {
       assert.equal(owner, 'owner');
       return ownDraft && requested === draftId ? { ...draft, revision: ++draftReads > 1 && staleAfter ? 3 : 2 } : null;
     },
   },
   '@/lib/companion-request-origin': { isSameOriginCompanionRequest: req => req.headers.get('origin') === 'https://test.invalid' },
   '@/lib/explore-authoring-input': inputs, '@/lib/explore-authoring-server': server,
   '@/lib/explore-cms': { validateCmsLesson: lesson => ({ lesson }) },
   '@/lib/explore-draft-server': { generateExploreDraft: async (input, _routing, language, configuration, _signal, home, authoring) => {
     events.push(['model', input, language, configuration, home, authoring]);
     if (output instanceof Error) throw output;
     return output;
   } },
   '@/lib/explore-reliability': { serviceLocationQuestion: input => venue && !input.country ? 'Which city?' : null },
   '@/lib/explore-saved-server': { validSavedId: value => value === id || value === draftId.slice(6) },
   '@/lib/help-threads': { readJsonBody: request => request.json() },
   '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name, args) => {
     events.push([name, args]);
     return { data: name === 'admit_explore_authoring' ? { state, draftId: state === 'done' ? draftId : undefined } : true };
   } }) },
 });
 const post = (body, origin = 'https://test.invalid') => route.POST(new Request('https://test.invalid', {
   method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({ requestId:id, ...body }),
 }));
 return { events, post };
}

const generate = { action:'generate', topic:'google-maps', language:'en', task:'Teach directions in Google Maps' };
const suggest = { action:'suggest', draftId, revision:2, stepIndex:0, mode:'simplify' };

test('AI route refuses unapproved accounts, cross-origin, out-of-scope categories and unsolicited household data', async () => {
 const denied = fixture({ approved:false });
 assert.equal((await denied.post(generate)).status,403);
 assert.deepEqual(denied.events,[]);
 const f = fixture({ household:false });
 assert.equal((await f.post(generate,'https://other.invalid')).status,403);
 assert.equal((await f.post({ ...generate, topic:'unrelated' })).status,400);
 assert.equal((await f.post({ ...generate, topic:'grab' })).status,400);
 assert.equal((await f.post({ ...generate, profileId:'person' })).status,403);
 assert.ok(f.events.every(([event]) => event === 'select' || event === 'scope'));
});

test('general and personalized generation pass only selected values and finalize a private draft', async () => {
 for (const personal of [false,true]) {
   const f = fixture();
   const request = { ...generate, fullProfile:'PRIVATE', conversation:'PRIVATE', homeInternet:'PRIVATE',
     ...(personal ? {profileId:'person',device:'android',pace:'slow',startingPoint:'app-open',confirmPreferences:true} : {}) };
   const response = await f.post(request);
   assert.equal(response.status,201);
   assert.equal((await response.json()).id,draftId);
   const model = f.events.find(([event]) => event === 'model');
   assert.equal(model[4],undefined);
   assert.equal(JSON.stringify(model).includes('PRIVATE'),false);
   assert.equal(JSON.stringify(model).includes('"person"'),false);
   assert.deepEqual(JSON.parse(JSON.stringify(model[5].preferences)), personal ? {device:'android',pace:'slow',startingPoint:'app-open'} : {});
   assert.equal(model[3].ai.explore.timeoutSeconds,65);
   assert.equal(model[3].ai.explore.maxOutputTokens,6500);
   assert.equal(f.events.at(-1)[1].p_content.id,draftId);
   assert.equal(JSON.stringify(f.events.find(([event]) => event === 'admit_explore_authoring')).includes(generate.task),false);
 }
});

test('focused clarification is bounded and local preflight is free of model calls', async () => {
 const local = fixture({ venue:true });
 assert.deepEqual(await (await local.post(generate)).json(),{question:'Which city?'});
 assert.deepEqual(local.events,[]);
 const output = { kind:'clarification',question:'Which starting screen are you using?' };
 const first = fixture({ output });
 assert.equal((await (await first.post(generate)).json()).question,output.question);
 assert.equal(first.events.at(-1)[1].p_state,'clarify');
 const repeated = fixture({ output });
 assert.equal((await repeated.post({ ...generate, question:output.question, answer:'The home screen' })).status,422);
 assert.equal(repeated.events.at(-1)[1].p_state,'failed');
});

test('duplicates and quota never call the model, and provider failure releases the request', async () => {
 for (const [state,status] of [['done',200],['inflight',409],['limit',429],['conflict',409]]) {
   const f=fixture({state});
   assert.equal((await f.post(generate)).status,status);
   assert.equal(f.events.length,1);
 }
 const failed=fixture({output:new Error('timeout')});
 assert.equal((await failed.post(generate)).status,503);
 assert.equal(failed.events.at(-1)[1].p_state,'failed');
});

test('suggestion never writes lesson content and rejects a changed or unowned draft', async () => {
 const f=fixture();
 const response=await f.post(suggest);
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{text:'Read the map.',original:step.instruction,revision:2});
 assert.equal('p_content' in f.events.at(-1)[1],false);
 assert.equal((await fixture({staleAfter:true}).post(suggest)).status,409);
 assert.equal((await fixture({ownDraft:false}).post(suggest)).status,404);
});

test('draft and step input reject common personal data and links without rejecting normal teaching guidance', () => {
 for (const value of ['learner@example.invalid','password: teaching123','+49 123 456789','https://test.invalid']) {
   assert.equal(inputs.safeAuthoringText(value,800),null);
 }
 assert.equal(inputs.safeAuthoringText('  Review the map before starting.  ',800),'Review the map before starting.');
});

test('step suggestions require explicit acceptance, reject a changed source and never save', async () => {
 let slot = 0;
 const values = [];
 const calls = [];
 const accepted = [];
 const component = load('app/courses/[id]/step-suggestions.tsx', {
   'react/jsx-runtime': jsx,
   react: {
     useState: initial => {
       const key = slot++;
       if (!(key in values)) values[key] = initial;
       return [values[key], value => { values[key] = value; }];
     },
     useRef: initial => {
       const key = slot++;
       if (!(key in values)) values[key] = { current: initial };
       return values[key];
     },
   },
   '@/lib/explore-authoring-input': inputs,
 }, {}, { crypto, fetch: async (_, request) => { calls.push(JSON.parse(request.body));
   return Response.json({ text: 'Read the map.', original: step.instruction, revision: 2 }); } }).default;
 const render = (lesson = draft.content, revision = 2) => {
   slot = 0;
   return nodes(component({ lesson, revision, dirty: false, disabled: false, onAccept: (...args) => accepted.push(args) }));
 };
 const find = (tree, label) => tree.find(node => node.type === 'button' && node.props.children === label);
 async function request() {
   find(render(), 'Get suggestion').props.onClick();
   await new Promise(resolve => setImmediate(resolve));
 }
 await request();
 assert.equal(accepted.length,0);
 const changed = { ...draft.content, guide: { steps: [{ ...step, heading: 'See the route?' }] } };
 assert.equal(find(render(changed),'Accept suggestion').props.disabled,true);
 find(render(changed),'Reject suggestion').props.onClick();
 assert.equal(accepted.length,0);
 await request();
 find(render(),'Accept suggestion').props.onClick();
 assert.equal(accepted.length,1);
 assert.equal(accepted[0][1].instruction,'Read the map.');
 assert.equal(step.instruction,'Look at the map.');
 assert.ok(calls.every(call => call.action === 'suggest'));
});

test('a topic the AI declines shows its own reason instead of the generic failure', async () => {
 const f = fixture({ output: { kind:'unavailable', title:'Not available', notice:'', question:'This request is outside digital teaching.', steps:[] } });
 const response = await f.post(generate);
 assert.equal(response.status,422);
 assert.match((await response.json()).error,/This request is outside digital teaching\./);
 assert.equal(f.events.at(-1)[1].p_state,'failed');
 const unsafe = fixture({ output: { kind:'unavailable', title:'', notice:'', question:'Write to help@example.invalid', steps:[] } });
 assert.match((await (await unsafe.post(generate)).json()).error,/^AI could not produce a complete, reliable draft/);
});

test('AI lesson text may mention a PIN or password but never contains a real secret, contact or link', () => {
 for (const value of ['Type the PIN: it has 4 numbers.','Your PIN is the code your caregiver gave you.','Enter your password in the app.','Never share your OTP with anyone.']) {
   assert.equal(inputs.safeLessonText(value,700),value);
 }
 for (const value of ['PIN: 4821','Your PIN is 482193','password: "teach123"','learner@example.invalid','+49 123 456789','https://test.invalid','<b>bold</b>']) {
   assert.equal(inputs.safeLessonText(value,700),null,value);
 }
 assert.equal(inputs.safeLessonText('x'.repeat(701),700),null);
 assert.equal(inputs.safeAuthoringText('PIN: tell me',800),null);
});

test('an AI draft that teaches PIN entry is kept', () => {
 const server = load('lib/explore-authoring-server.ts', {
   'server-only': {}, openai: function OpenAI() {}, './explore-generation-instructions': {},
   './explore-cms': { validateCmsLesson: lesson => ({ lesson }) },
   './explore-cms-editor': { newCmsLesson: id => ({ id, guide: {} }) },
   './explore-visual-matching': { validExploreVisualId: () => null },
   './explore-authoring-input': inputs,
 });
 const guide = { kind:'guide', title:'Open Slow Tech', notice:'', question:'', steps:[{ heading:'Do you see the PIN box?', instruction:'Type the PIN: it has 4 numbers.', checkpoint:{ version:1, noInstruction:'Ask your caregiver for your PIN.', completion:true }, safetyNote:'', sourceIds:[] }] };
 assert.ok(server.aiDraft('draft-x','other','en',guide));
 assert.equal(server.aiDraft('draft-x','other','en',{ ...guide, steps:[{ ...guide.steps[0], instruction:'Your PIN is 482193.' }] }),null);
});

test('admin settings: AI off, category off, limits and topic scope reach the route', async () => {
 const off = fixture({ lessonAuthoring: { ...authoringDefaults, dailyPerCaregiver: 0 } });
 const offResponse = await off.post(generate);
 assert.equal(offResponse.status,503);
 assert.equal((await offResponse.json()).error,'AI drafting is turned off by an administrator. You can continue manually.');
 assert.deepEqual(off.events,[]);
 const closed = fixture({ lessonAuthoring: { ...authoringDefaults, categories: { ...categories, 'google-maps': false } } });
 const closedResponse = await closed.post(generate);
 assert.equal(closedResponse.status,403);
 assert.equal((await closedResponse.json()).error,'An administrator has turned off AI drafting for this category. You can continue manually.');
 assert.deepEqual(closed.events,[]);
 const scope = { allowedTopics:'How to use Slow Tech', blockedTopics:'Crypto trading', blockedReply:'Not in this program.' };
 const tuned = fixture({ lessonAuthoring: { ...authoringDefaults, dailyPerCaregiver: 3, dailyGlobal: 40, ...scope } });
 assert.equal((await tuned.post(generate)).status,201);
 const admission = tuned.events.find(([event]) => event === 'admit_explore_authoring')[1];
 assert.equal(admission.p_owner_limit,3); assert.equal(admission.p_global_limit,40);
 assert.deepEqual(JSON.parse(JSON.stringify(tuned.events.find(([event]) => event === 'model')[5].scope)),scope);
});

test('authoringLimits reads the admin settings', () => {
 const server = load('lib/explore-authoring-server.ts', {
   'server-only': {}, openai: function OpenAI() {}, './explore-generation-instructions': {}, './explore-cms': {},
   './explore-cms-editor': {}, './explore-visual-matching': {}, './explore-authoring-input': inputs,
 });
 assert.deepEqual(JSON.parse(JSON.stringify(server.authoringLimits({ lessonAuthoring: { ...authoringDefaults, dailyPerCaregiver: 0, dailyGlobal: 250 } }))),{ owner: 0, global: 250 });
});

test('a blocked topic shows the admin message exactly, even with contact details', async () => {
 const reply = 'Not in this program. Ask help@slow-tech.example.';
 const f = fixture({ lessonAuthoring: { ...authoringDefaults, blockedTopics: 'Crypto trading', blockedReply: reply },
   output: { kind:'unavailable', title:'', notice:'', question: ` ${reply} `, steps:[] } });
 const response = await f.post(generate);
 assert.equal(response.status,422);
 assert.equal((await response.json()).error, reply);
});

test('Uber Eats and Grab Food are food ordering, not ride booking', async () => {
 for (const task of ['I want to teach how to order foods from Uber Eats','Order lunch with Grab Food','Use UberEats to order dinner']) {
   assert.equal((await fixture().post({ ...generate, topic:'food-ordering', task })).status,201,task);
 }
 assert.equal((await fixture().post({ ...generate, topic:'food-ordering', task:'Book an Uber ride home' })).status,400);
 assert.equal((await fixture().post({ ...generate, topic:'google-maps', task:'Book a Grab taxi' })).status,400);
});
