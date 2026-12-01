import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes as astryxNodes } from './helpers/astryx-fakes.mjs';
function load(file, deps = {}, extra = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>deps[name]??astryxModule(name),Buffer,TextEncoder,Request,Response,URL,AbortController,AbortSignal,setTimeout,clearTimeout,Date,process:{env:{COMPANION_ACCESS_CODE_HMAC_KEY:'synthetic-session-test-key-'.repeat(3)}},requestAnimationFrame:fn=>fn(),...extra});
 return exports;
}
const visual = load('lib/explore-visuals.ts');
const guide = load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'),'./explore-visuals':visual});
const copy = load('lib/learner-copy.ts');
const exploreCopy = load('lib/explore-copy.ts',{'./learner-copy':copy});
const matching = load('lib/explore-visual-matching.ts',{'./explore-visuals':visual});
const saved = load('lib/explore-saved-server.ts',{'node:crypto':crypto,'./explore':guide,'./explore-sources':load('lib/explore-sources.ts'),'./explore-visual-matching':matching,'./explore-saved':{MAX_SNAPSHOT_BYTES:262144}});
const provenance = { id: 'translation', version: 1, startingPoint: 'beginning' };
const scopeModule = load('lib/explore-session-server.ts',{'node:crypto':crypto});
const scope = scopeModule.exploreSessionScope('profile','anonymous-user');
const content={kind:'guide',title:'Translation',notice:'',question:'',sources:[],steps:[{heading:'First',instruction:'Open the app.',sourceIds:[],action:'none',application:'google-translate',visualIntent:'open-app',safetyNote:''},{heading:'Second',instruction:'Choose your languages.',sourceIds:[],action:'tap',application:'google-translate',visualIntent:'select-languages',safetyNote:'Keep private details out.'}]};
function storage() {const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
function session(store) {return load('lib/explore-session.ts',{}, {window:{sessionStorage:store}});}
function record() {return {scope,envelope:saved.issueSavedGuide(content,'profile','my','unknown',provenance),index:1,finished:false,savedId:null,historical:false,updatedAt:Date.now()};}
function endpoint({identity='anonymous-user', mode='end-user', origin=true, authorized=true}={}) {
 const calls=[];
 const route=load('app/api/companion/explore/active/route.ts',{
  '@/lib/companion-authorization':{resolveCompanionAccess:async()=>{calls.push('auth');return {ok:authorized,mode,profile:{id:'profile'},user:{id:identity}};}},
  '@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>origin},
  '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({}) },
  '@/lib/explore-approved-server': { approvedSnapshot: async value => value?.curated ? saved.parseSavedSnapshot(value) : null, exploreLanguage: () => 'my' },
  '@/lib/explore-saved-server':saved,'@/lib/explore-session-server':scopeModule,
 });
 return {calls,post:body=>route.POST(new Request('https://example.test/api/companion/explore/active',{method:'POST',headers:{origin:'https://example.test','content-type':'application/json'},body:JSON.stringify(body)}))};
}
test('single bounded session entry expires and is cleared on profile/session changes, corruption and storage denial',()=>{
 const store=storage(), s=session(store), r=record();s.writeActiveGuide(r);
 assert.equal(s.readActiveGuide(scope).index,1);assert.equal(s.readActiveGuide(scope).envelope.snapshot.language,'my');
 assert.equal(s.readActiveGuide(scope,r.updatedAt+8*60*60*1000+1),null);assert.equal(store.getItem(s.ACTIVE_GUIDE_KEY),null);
 s.writeActiveGuide(r);assert.equal(s.readActiveGuide(scopeModule.exploreSessionScope('other-profile','anonymous-user')),null);
 s.writeActiveGuide(r);assert.equal(s.readActiveGuide(scopeModule.exploreSessionScope('profile','new-user')),null);
 store.setItem(s.ACTIVE_GUIDE_KEY,'{broken');assert.equal(s.readActiveGuide(scope),null);
 store.setItem(s.ACTIVE_GUIDE_KEY,'x'.repeat(s.ACTIVE_GUIDE_BYTES+1));assert.equal(s.readActiveGuide(scope),null);
 s.writeActiveGuide(r);s.clearActiveGuide();assert.equal(s.readActiveGuide(scope),null);
 assert.doesNotThrow(()=>session({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}}).writeActiveGuide(r));
 assert.equal(JSON.stringify(r).includes('anonymous-user'),false);
});
test('restore validates mapped identity, scope and signed content with no AI/admission/write dependencies',async()=>{
 const r=record(),f=endpoint();const response=await f.post({scope,envelope:r.envelope});assert.equal(response.status,200);
 const data=await response.json();assert.equal(data.snapshot.language,'my');assert.equal(data.snapshot.guide.steps[1].safetyNote,'Keep private details out.');assert.deepEqual(f.calls,['auth']);
 for(const options of [{identity:'new-user'},{mode:'caregiver'},{origin:false},{authorized:false}])assert.equal((await endpoint(options).post({scope,envelope:r.envelope})).status,403);
 r.envelope.snapshot.guide.steps[0].instruction='Tampered';assert.equal((await endpoint().post({scope,envelope:r.envelope})).status,400);
 const source=fs.readFileSync('app/api/companion/explore/active/route.ts','utf8');
 assert.ok(!/openai|admit_companion_ai_message/.test(source));
 assert.deepEqual([...source.matchAll(/\.rpc\("([^"]+)"/g)].map(match=>match[1]),['read_explore_guides']);
});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const nodes=astryxNodes;
function viewer(store, { failOnce = false } = {}) {
 const values=[],deps=[],cleanup=[],pending=[];let cursor=0;const requests=[];let active=true;
 const react={useCallback:fn=>fn,useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return[values[i],v=>{values[i]=typeof v==='function'?v(values[i]):v;}]},useRef(initial){const i=cursor++;return values[i]??=( {current:initial})},useEffect(fn,next){const i=cursor++;if(!deps[i]||next.some((v,j)=>!Object.is(v,deps[i][j]))){deps[i]=next;pending.push(()=>{cleanup[i]?.();cleanup[i]=fn();});}}};
 const s=session(store),api=endpoint();
 const Component=load('app/assistant/explore.tsx',{'./shared-lessons':{default:'shared-lessons'},'@/app/ui/portal/line-art':new Proxy({},{get:(_,k)=>k==='topicFromTitle'?(()=>'phone'):k==='__esModule'?false:String(k)}),'@/lib/explore-start':{takeExploreStartTask:()=>''},'@/lib/explore-clarification': load('lib/explore-clarification.ts'), './generation-progress': { default: 'generation-progress' }, 'next/link': { default: 'a' }, './explore-no-results': { default: 'explore-no-results' }, '@/app/ui/states/state-views': { Skeleton: ({ label }) => label }, './caregiver-step-photo': { default: 'caregiver-step-photo' }, react,'react/jsx-runtime':jsx,'./explore-adaptive':{default:'adaptive'},'@/lib/explore-session':s,'@/lib/explore-adaptive':load('lib/explore-adaptive.ts'),'@/lib/explore-copy':exploreCopy,'@/lib/learner-copy':copy,'@/lib/explore':guide,'@/lib/explore-visuals':visual,'./step-listen':{default:'listen'},'./explore-visual':{default:'visual'},'./voice-input':{default:'voice'}},{fetch:async(url,options)=>{requests.push(url);if(url.endsWith('/active') && failOnce) { failOnce = false; return Response.json({code:'unavailable'},{status:503}); } if(url.endsWith('/active'))return api.post(JSON.parse(options.body));if(url.endsWith('/saved'))return Response.json(options.method==='GET'?{guides:[]}:{ok:true});return Response.json({...content,saveEnvelope:saved.issueSavedGuide(content,'profile','my','unknown',provenance)});}}).default;
 const render=()=>{cursor=0;const tree=nodes(Component({scope,active,language:'English',onHome(){s.clearActiveGuide();}}));while(pending.length)pending.shift()();return tree;};
 return {render,requests,async settle(){for(let i=0;i<3;i++){render();await tick();}return render();},active(v){active=v},unmount(){cleanup.forEach(fn=>fn?.())}};
}
test('refresh/remount restores exact step, safety and language without generation; background retains in-memory position',async()=>{
 const store=storage(),s=session(store);s.writeActiveGuide(record());const f=viewer(store);let tree=await f.settle();
 assert.ok(tree.some(n=>n.props.id==='current-step-heading'&&n.props.children==='Second'));
 assert.ok(tree.some(n=>n.type==='listen'&&n.props.language==='my'));
 assert.ok(!f.requests.includes('/api/companion/explore'));
 f.active(false);tree=await f.settle();assert.ok(tree.some(n=>n.props.children==='Second'));assert.ok(!tree.some(n=>n.type==='listen'));
 f.active(true);tree=await f.settle();assert.ok(tree.some(n=>n.props.children==='Second'));f.unmount();
 const refreshed=viewer(store);tree=await refreshed.settle();assert.ok(tree.some(n=>n.props.children==='Second'));assert.equal(s.readActiveGuide(scope).index,1);
 tree.find(n=>n.type==='companion-back'&&n.props.label==='Back to Explore').props.onClick();await refreshed.settle();assert.equal(s.readActiveGuide(scope),null);
});
test('step changes persist; completion restores; explicit Home clears temporary state',async()=>{
 const store=storage(),s=session(store);s.writeActiveGuide({...record(),index:0});const f=viewer(store);let tree=await f.settle();
 tree.find(n=>n.type==='button'&&n.props.children==='Next Step').props.onClick();tree=await f.settle();assert.equal(s.readActiveGuide(scope).index,1);
 tree.find(n=>n.type==='button'&&n.props.children==='End of Guide').props.onClick();await f.settle();assert.equal(s.readActiveGuide(scope).finished,true);f.unmount();
 const refreshed=viewer(store);tree=await refreshed.settle();assert.ok(tree.some(n=>n.props.children==='You have reached the end of the guide.'));
 tree.find(n=>n.type==='companion-back').props.onClick();assert.equal(s.readActiveGuide(scope),null); // leaving the lesson clears the temporary state (Home itself is the shell menu)
});

test('temporary validation failure keeps snapshot and offers a retry without regeneration', async () => {
 const store=storage(),s=session(store);s.writeActiveGuide(record());const f=viewer(store,{failOnce:true});let tree=await f.settle();
 assert.ok(tree.some(n=>n.props.role==='alert'));assert.ok(s.readActiveGuide(scope));
 tree.find(n=>n.type==='button'&&n.props.children==='Try again').props.onClick();tree=await f.settle();
 assert.ok(tree.some(n=>n.props.children==='Second'));assert.ok(!f.requests.includes('/api/companion/explore'));
});
test('signed adaptive snapshot restores through the existing active endpoint without AI or conversion',async()=>{
 const store=storage(),s=session(store),r=record();const adaptive={...content,steps:content.steps.map((step,i)=>({...step,checkpoint:{version:1,noInstruction:'Check your screen before continuing.',completion:i===content.steps.length-1}}))};
 r.envelope=saved.issueSavedGuide(adaptive,'profile','my','unknown',provenance);s.writeActiveGuide(r);const f=viewer(store);let tree=await f.settle();let child=tree.find(n=>n.type==='adaptive');assert.ok(child);assert.equal(child.props.initialIndex,1);assert.equal(child.props.language,'my');assert.equal(child.props.lesson.steps[0].checkpoint.version,1);assert.ok(f.requests.includes('/api/companion/explore/active'));assert.ok(!f.requests.includes('/api/companion/explore'));
 child.props.onProgress(0,false);tree=f.render();assert.equal(s.readActiveGuide(scope).index,0);f.unmount();
});

test('a properly signed legacy generated lesson cannot resume', async () => {
  const envelope = saved.issueSavedGuide(content, 'profile', 'my', 'unknown');
  assert.ok(saved.verifySavedGuide(envelope, 'profile'));
  const response = await endpoint().post({ scope, envelope });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).snapshot, undefined);
});

test('private resume stores a grant and progress without storing the lesson body', () => {
 const store = storage(), active = session(store);
 const { envelope, ...progress } = record();
 const grant = '332bda8a-cc23-4800-9ea0-d768ace396b0';
 active.writeActiveGuide({ ...progress, privateGrant: grant });
 assert.equal(active.readActiveGuide(scope).privateGrant, grant);
 assert.equal(active.readActiveGuide(scope).envelope, undefined);
 assert.equal(store.getItem(active.ACTIVE_GUIDE_KEY).includes(envelope.snapshot.guide.title), false);
});

test('private resume requires a current grant for the mapped household and performs no writes', async () => {
 const grant = '332bda8a-cc23-4800-9ea0-d768ace396b0';
 let allowed = true;
 const route=load('app/api/companion/explore/active/route.ts',{
  '@/lib/companion-authorization':{resolveCompanionAccess:async()=>({ok:true,mode:'end-user',profile:{id:'profile'},user:{id:'anonymous-user'}})},
  '@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>true},
  '@/lib/supabase/admin':{createPrivilegedSupabaseClient:()=>({})},
  '@/lib/explore-approved-server':{exploreLanguage:()=> 'my'},
  '@/lib/explore-saved-server':saved,'@/lib/explore-session-server':scopeModule,
  '@/lib/explore-private':{resolvePrivateGrant:async(_db,profile,id,language)=>{
    assert.deepEqual([profile,id,language],['profile',grant,'my']);
    return allowed ? {edition:{course_id:'private-lesson',version:2},lesson:{guide:content}} : null;
  }},
  '@/lib/explore-cms':{materializeCmsLesson:lesson=>lesson.guide},
 });
 const post=target=>route.POST(new Request('https://example.test/api/companion/explore/active',{method:'POST',
  headers:{'content-type':'application/json'},body:JSON.stringify({scope:target,privateGrant:grant,savedId:null})}));
 assert.equal((await post('another scope')).status,403);
 const first=await post(scope);
 assert.equal(first.status,200);
 assert.equal((await first.json()).snapshot.curated.privateGrant,grant);
 allowed=false;
 assert.equal((await post(scope)).status,400);
});
