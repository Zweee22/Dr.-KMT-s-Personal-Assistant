import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes } from './helpers/astryx-fakes.mjs';
import { appSettingsDeps, appSettingsFake } from './helpers/app-settings-fake.mjs';
const settingsDeps = appSettingsDeps();
function load(file, deps = {}, extra = {}) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:n=>deps[n]??settingsDeps[n]??astryxModule(n),Buffer,Response,Request,AbortSignal,AbortController,Date,queueMicrotask,process:{env:{OPENAI_API_KEY:'test',COMPANION_ACCESS_CODE_HMAC_KEY:'synthetic-adaptive-test-key-'.repeat(3)}},...extra}); return exports;
}
const model = load('lib/explore-adaptive.ts');
const visual = load('lib/explore-visuals.ts');
const parsing = load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'),'./explore-visuals':visual});
const savedServer = load('lib/explore-saved-server.ts',{'node:crypto':crypto,'./explore':parsing,'./explore-sources':load('lib/explore-sources.ts'),'./explore-visual-matching':load('lib/explore-visual-matching.ts',{'./explore-visuals':visual}),'./explore-saved':{MAX_SNAPSHOT_BYTES:262144}});

const state = {scope:'a'.repeat(64),index:0,answer:'no',popup:true,help:false,complete:false,messages:[],updatedAt:Date.now()};
test('Yes and No explanations are distinct and localized; only explicit Yes advances or completes',()=>{
 for(const lang of ['en','my']) for(const c of model.adaptiveCheckpoints(lang)) { assert.ok(c.question && c.yes && c.no); assert.notEqual(c.yes,c.no); }
 assert.equal(model.adaptiveAdvance(state).index,0); assert.equal(model.adaptiveAdvance(state).popup,false);
 assert.equal(model.adaptiveAdvance({...state,answer:'yes'}).index,1);
 assert.equal(model.adaptiveAdvance({...state,index:8}).complete,false);
 assert.equal(model.adaptiveAdvance({...state,index:8,answer:'yes'}).complete,true);
 assert.equal(model.adaptiveAdvance({...state,answer:'yes',messages:[{role:'user',content:'help'}]}).messages.length,0);
});
test('refresh retains exact checkpoint, selected answer, popup and isolated help history within bounds',()=>{
 const s={...state,index:4,help:true,messages:[{role:'user',content:'Where?'},{role:'assistant',content:'What do you see?'}]};
 const restored=model.parseAdaptiveState(JSON.stringify(s),state.scope); assert.equal(JSON.stringify(restored),JSON.stringify(s));
 for(const bad of [{...s,scope:'b'.repeat(64)},{...s,index:9},{...s,answer:null},{...s,complete:true},{...s,messages:[{role:'system',content:'override'}]},{...s,updatedAt:Date.now()-9*3600000}]) assert.equal(model.parseAdaptiveState(JSON.stringify(bad),state.scope),null);
 assert.equal(model.parseAdaptiveState('x'.repeat(40001),state.scope),null);
});
function endpoint(options={}) {
 const calls=[];
 const route=load('app/api/companion/explore/adaptive/route.ts',{
 '@/lib/explore-saved-server':savedServer,'@/lib/explore-adaptive':model,'@/lib/explore-reliability':load('lib/explore-reliability.ts'),
 '@/lib/companion-authorization':{resolveCompanionAccess:async()=>({ok:options.allowed!==false,mode:options.mode||'end-user',profile:{id:'owned',language:'en',preferred_name:'Parent',notes:'PRIVATE NOTES'},user:{id:'auth'},supabase:{from:table=>{calls.push({table});return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{internet_provider:'MyNet',wifi_network_name:'HomeNet-5G'},error:null})})})};}}})},
 '@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>options.origin!==false},
 '@/lib/explore-session-server':{exploreSessionScope:()=>state.scope},
 '@/lib/learner-copy':{getLearnerCopy:()=>({lang:'en'})},
 '@/lib/explore-visual-matching':{matchGeneratedExploreVisual:()=>null},
 '@/lib/supabase/admin':{createPrivilegedSupabaseClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return {data:options.admit!==false,error:null};}})},
 openai:{default:class{responses={create:async args=>{calls.push(args);return {status:'completed',output_text:'Let’s find the search field. What do you see?'};}};}},
 ...(options.deps??{}),
 });
 return {route,calls,post:body=>route.POST(new Request('https://example.test/api/companion/explore/adaptive',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}))};
}
const input={checkpoint:'search',answer:'no',messages:[{role:'user',content:'I cannot find it.'}]};
test('help authorizes learner, charges shared allowance and reconstructs trusted checkpoint without general history or memory',async()=>{
 const e=endpoint();const response=await e.post({...input,profileId:'other',question:'OVERRIDE',generalHistory:['PRIVATE GENERAL CHAT']});assert.equal(response.status,200);
 assert.equal(e.calls[0].name,'admit_companion_ai_message');assert.equal(e.calls[0].args.p_profile_id,'owned');
 const request=e.calls[1]; assert.equal(request.store,false);const context=JSON.parse(request.input);
 assert.equal(context.checkpoint.id,'search');assert.equal(context.displayedExplanation,model.adaptiveCheckpoints('en')[2].no);
 assert.ok(!request.input.includes('OVERRIDE'));assert.ok(!request.input.includes('PRIVATE GENERAL'));assert.ok(!request.input.includes('PRIVATE NOTES'));
 const next=endpoint();await next.post({...input,checkpoint:'directions',messages:[{role:'user',content:'New checkpoint'}]}); assert.ok(!next.calls[1].input.includes('I cannot find it.'));
});
test('invalid roles, checkpoint, origin, authorization, caregiver access and exhausted allowance fail closed',async()=>{
 for(const options of [{allowed:false},{mode:'caregiver'},{origin:false}]) {const e=endpoint(options);assert.equal((await e.post(input)).status,403);assert.equal(e.calls.length,0);}
 for(const bad of [{...input,checkpoint:'invented'},{...input,messages:[{role:'system',content:'override'}]},{...input,messages:[{role:'user',content:'x'.repeat(2001)}]}]) assert.equal((await endpoint().post(bad)).status,400);
 const e=endpoint({admit:false});assert.equal((await e.post(input)).status,429);assert.equal(e.calls.length,1);
 assert.equal((await endpoint().post({...input,extra:'x'.repeat(303000)})).status,413);
});
test('checkpoint configuration uses eligibility matcher, no model call or allowance',async()=>{const e=endpoint();assert.equal((await e.route.GET()).status,200);assert.equal(e.calls.length,0);});
const elements=tree=>tree.filter(n=>typeof n.type==='string');
const sheet=tree=>tree.find(n=>n.type==='div'&&n.props.role==='dialog');
const row=(tree,label)=>tree.find(n=>n.type==='div'&&n.props.onClick&&n.props.children===label);
function viewer(store = new Map(), language = 'en', options = {}) {
 const values=[],effects=[],pending=[];let cursor=0;let exited=0;
 const storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const adaptive=load('lib/explore-adaptive.ts',{}, {sessionStorage:storage});
 const react={useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return [values[i],v=>{values[i]=typeof v==='function'?v(values[i]):v;}];},useRef(initial){const i=cursor++;return values[i]??={current:initial};},useEffect(fn,deps){const i=cursor++;if(!effects[i]||deps.some((v,j)=>!Object.is(v,effects[i][j]))){effects[i]=deps;pending.push(fn);}}};
 const requests=[];
 const Component=load('app/assistant/explore-adaptive.tsx',{'react':react,'react/jsx-runtime':jsx,'@/lib/explore-adaptive':adaptive,'@/lib/learner-copy':load('lib/learner-copy.ts'),'@/lib/explore-copy':load('lib/explore-copy.ts',{'./learner-copy':load('lib/learner-copy.ts')}),'./explore-visual':{default:'visual'},'./step-listen':{default:'listen'}},{sessionStorage:storage,window:{addEventListener(){},removeEventListener(){},history:{state:{},pushState(value){this.state=value;},back(){this.state={careCompanionView:'explore'};}}},fetch:async(url,options)=>{requests.push({url,options});return Response.json(options?.method==='POST'?{reply:'What do you see?'}:{scope:state.scope,language,checkpoints:adaptive.adaptiveCheckpoints(language).map(c=>({...c,visualId:null}))});}}).default;
 function render(){cursor=0;const tree=nodes(Component({scope:state.scope,language,active:true,onExit:()=>exited++,...options}));pending.splice(0).forEach(fn=>fn());return tree;}
 return {render,store,requests,exited:()=>exited};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const button=(tree,label)=>tree.find(n=>n.type==='button'&&(n.props.children===label||n.props['aria-label']===label));
test('rendered adaptive journey keeps unresolved No, returns from isolated help without advancing, advances Yes, and supports Back',async()=>{
 const v=viewer();v.render();await tick();let tree=v.render();assert.ok(button(tree,'Yes'));
 button(tree,'No').props.onClick();tree=v.render();assert.ok(tree.some(n=>n.type==='p'&&String(n.props.children).includes('App Store')));
 button(tree,'Okay').props.onClick();tree=v.render();assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,0);
 button(tree,'No').props.onClick();tree=v.render();button(tree,'Still need help').props.onClick();tree=v.render();assert.ok(button(tree,'Return to Explore'));
 const textarea=tree.find(n=>n.type==='textarea');textarea.props.onChange({target:{value:'Help me find the app',style:{},scrollHeight:80}});tree=v.render();tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await tick();tree=v.render();
 assert.ok(tree.some(n=>n.type==='p'&&n.props.children?.includes?.('What do you see?')));
 button(tree,'Return to Explore').props.onClick();tree=v.render();const stored=JSON.parse(v.store.get(model.ADAPTIVE_KEY));assert.equal(stored.index,0);assert.equal(stored.answer,'no');assert.equal(stored.popup,true);assert.equal(stored.complete,false);
 button(tree,'Okay').props.onClick();tree=v.render();button(tree,'Yes').props.onClick();tree=v.render();button(tree,'Okay').props.onClick();tree=v.render();assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,1);
 button(tree,'Back').props.onClick();v.render();assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,0);
 assert.equal(v.requests.filter(r=>r.options?.method==='POST').length,1);
});
test('remount restores help/popup without Pause; explicit exit removes the temporary entry',async()=>{
 const store=new Map([[model.ADAPTIVE_KEY,JSON.stringify({...state,index:3,help:true})]]);const v=viewer(store);v.render();await tick();let tree=v.render();assert.ok(button(tree,'Return to Explore'));
 button(tree,'Return to Explore').props.onClick();tree=v.render();button(tree,'Okay').props.onClick();tree=v.render();assert.equal(button(tree,'Pause'),undefined);assert.ok(store.has(model.ADAPTIVE_KEY));const restored=viewer(store);restored.render();await tick();restored.render();assert.equal(JSON.parse(store.get(model.ADAPTIVE_KEY)).index,3);
 button(tree,'Leave lesson').props.onClick();assert.equal(store.has(model.ADAPTIVE_KEY),false);
});
test('reviewed visuals match only meaningful checkpoints; mode does not immediately repeat Directions image',()=>{
 const assets=load('lib/explore-visuals.ts');const matcher=load('lib/explore-visual-matching.ts',{'./explore-visuals':assets,'server-only':{}});
 const checkpoints=model.adaptiveCheckpoints('en');const ids=checkpoints.map(c=>matcher.matchGeneratedExploreVisual(c.action,{application:'google-maps',device:'unknown',visualIntent:c.intent}));
 assert.ok(ids[0]);assert.ok(ids[2]);assert.ok(ids[5]);assert.equal(ids[6],null);assert.equal(ids[7],ids[5]);assert.equal(ids[4],null);assert.equal(ids[8],null);
});
test('existing logout and explicit-exit cleanup removes adaptive and linear temporary storage',()=>{
 const store=new Map([['care-companion:active-explore:v1','linear'],[model.ADAPTIVE_KEY,'adaptive']]);
 const session=load('lib/explore-session.ts',{}, {window:{sessionStorage:{removeItem:key=>store.delete(key)}}});session.clearActiveGuide();assert.equal(store.size,0);
});
test('Stage 1 routes explicit Maps directions and basics, not other apps or unsupported Maps tasks',()=>{
 for(const task of ['How do I use Google Maps?','How do I get walking directions to a nearby library using Google Maps?','Google Maps route to the library','How do I review a walking route in Google Maps?','How can I get to the hospital with Google Maps?','Google Maps လမ်းကြောင်း ရှာမယ်']) assert.equal(model.isAdaptiveMapsTask(task),true,task);
 for(const task of ['How do I pay online?','Google Translate directions','Walking directions to the library','How do I delete my Google Maps history?','How do I download offline Google Maps?','Google Maps Street View','How do I review a business on Google Maps?']) assert.equal(model.isAdaptiveMapsTask(task),false,task);
});
test('question-first screen and compact popup retain localized Listen, progress, and a single question',async()=>{
 for(const lang of ['en','my']) {
  const v=viewer(new Map(),lang);v.render();await tick();let tree=v.render();const checkpoint=model.adaptiveCheckpoints(lang)[0];
  assert.ok(tree.some(n=>n.type==='h2'&&n.props.children===checkpoint.question&&n.props.tabIndex===-1));
  const progress=tree.find(n=>n.type==='progress');assert.equal(progress.props.value,1);assert.equal(progress.props.max,9);assert.ok(progress.props['aria-label']);
  assert.equal(elements(tree).filter(n=>n.props.children===checkpoint.question).length,1);
  assert.ok(tree.some(n=>n.type==='listen'&&n.props.title===checkpoint.question));
  button(tree,lang==='en'?'No':'မဟုတ်ပါ').props.onClick();tree=v.render();
  const popup=sheet(tree);assert.ok(popup);assert.equal(popup.props['aria-label'],lang==='en'?'Try this':'ဤသို့ လုပ်ကြည့်ပါ');
  assert.notEqual(tree.find(n=>n.props.id==='adaptive-explanation-title').props.children,checkpoint.question);
  assert.equal(tree.find(n=>n.props.id==='adaptive-explanation-text').props.children,checkpoint.no);
  assert.ok(button(tree,lang==='en'?'Okay':'ကောင်းပါပြီ'));
  tree.find(n=>n.type?.__astryxFake==='BottomSheet').props.onOpenChange(false);v.render();const s=JSON.parse(v.store.get(model.ADAPTIVE_KEY));assert.equal(s.popup,false);assert.equal(s.index,0);
 }
});
test('help has separate bubbles, immediate assistant question, expanding composer and fresh-help action',async()=>{
 const v=viewer();v.render();await tick();let tree=v.render();button(tree,'No').props.onClick();tree=v.render();button(tree,'Still need help').props.onClick();tree=v.render();
 assert.ok(tree.some(n=>n.props.role==='log'&&n.props['aria-label']==='Help conversation'&&n.props.tabIndex===0));
 assert.equal(elements(tree).filter(n=>n.props['data-adaptive-bubble']==='assistant').length,1);
 const input=tree.find(n=>n.type==='textarea');assert.equal(input.props.rows,2);input.props.onChange({target:{value:'Where is Maps?'}});
 tree=v.render();tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});tree=v.render();assert.ok(elements(tree).some(n=>n.props['data-adaptive-bubble']==='user'));
 await tick();tree=v.render();assert.equal(elements(tree).filter(n=>n.props['data-adaptive-bubble']==='assistant').length,2);
 assert.equal(button(tree,'Send message').props.disabled,true);button(tree,'Start fresh help').props.onClick();tree=v.render();assert.equal(elements(tree).filter(n=>n.props['data-adaptive-bubble']==='user').length,0);
 assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,0);
});
test('loading uses selected language only; both adaptive Listen controls request icon-only rendering',async()=>{
 for(const lang of ['en','my']) {
  const v=viewer(new Map(),lang);let tree=v.render();const loading=tree.find(n=>n.props.role==='status').props.children;
  assert.equal(loading,lang==='my'?'ဖွင့်နေသည်…':'Loading…');
  await tick();tree=v.render();assert.ok(!button(tree,lang==='my'?'ခဏရပ်ရန်':'Pause'));
  let audio=tree.filter(n=>n.type==='listen');assert.equal(audio.length,1);assert.ok(audio.every(n=>n.props.iconOnly===true));
  button(tree,lang==='my'?'မဟုတ်ပါ':'No').props.onClick();tree=v.render();audio=tree.filter(n=>n.type==='listen');assert.equal(audio.length,2);assert.ok(audio.every(n=>n.props.iconOnly===true));
 }
});
test('dock visibility is scoped to adaptive Explore; home and General Chat controls are preserved',()=>{
 const css=fs.readFileSync('app/assistant/parent-chat.css','utf8');
 assert.ok(css.includes('[data-parent-chat="true"][data-learner-view="explore"] .learning-chat-dock { display: none; }'));
 assert.ok(css.includes('.adaptive-listen .explore-listen-icon { width: 3rem; min-width: 3rem; height: 3rem; min-height: 3rem;'));
 const client=fs.readFileSync('app/assistant/assistant-client.tsx','utf8');assert.ok(client.includes('onClick={() => openConversation(true)}'));assert.ok(client.includes('data-floating-chat'));
});
function dynamicLesson(count=3,language='en') {
 return {kind:'guide',title:language==='my'?'ဝိုင်ဖိုင် ချိတ်ရန်':'Connect to Wi-Fi',notice:'',question:'',sources:[],steps:Array.from({length:count},(_,i)=>({heading:language==='my'?'ကွန်ရက်ကို တွေ့ပါသလား။':`Do you see the network ${i+1}?`,instruction:'Select the trusted network.',safetyNote:'Enter the password only in device settings.',sourceIds:[],action:'tap',application:'other',visualIntent:'none',visualId:null,checkpoint:{version:1,noInstruction:'Check the network name with its owner.',completion:i===count-1}}))};
}
test('generated lessons render variable checkpoint counts and explicit completion without fixed Maps fetches',async()=>{
 for(const count of [1,3,10]) for(const language of ['en','my']) {
  const lesson=dynamicLesson(count,language);const envelope=savedServer.issueSavedGuide(lesson,'owned',language,'unknown');const progress=[];
  const v=viewer(new Map(),language,{lesson,envelope,onProgress:(...args)=>progress.push(args)});v.render();await tick();let tree=v.render();assert.equal(v.requests.length,0);assert.equal(tree.find(n=>n.type==='progress').props.max,count);
  assert.equal(tree.find(n=>n.props.id==='howto-title').props.children,lesson.steps[0].heading);
  for(let i=0;i<count;i++) {
   button(tree,language==='my'?'မဟုတ်ပါ':'No').props.onClick();tree=v.render();button(tree,language==='my'?'ကောင်းပါပြီ':'Okay').props.onClick();tree=v.render();assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,i);
   button(tree,language==='my'?'ဟုတ်ပါသည်':'Yes').props.onClick();tree=v.render();button(tree,language==='my'?'ကောင်းပါပြီ':'Okay').props.onClick();tree=v.render();
  }
  const state=JSON.parse(v.store.get(model.ADAPTIVE_KEY));assert.equal(state.complete,true);assert.equal(state.lessonId,envelope.snapshot.id);assert.equal(progress.at(-1)[1],true);
 }
});
test('dynamic resume binds progress/help to the signed snapshot ID and does not regenerate',async()=>{
 const lesson=dynamicLesson();const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown');const stored={...state,lessonId:envelope.snapshot.id,index:1,popup:true,help:true,messages:[{role:'user',content:'Which network?'}]};
 const store=new Map([[model.ADAPTIVE_KEY,JSON.stringify(stored)]]);const v=viewer(store,'en',{lesson,envelope,initialIndex:1});v.render();await tick();let tree=v.render();assert.ok(button(tree,'Return to Explore'));assert.equal(v.requests.length,0);
 button(tree,'Return to Explore').props.onClick();tree=v.render();assert.equal(JSON.parse(store.get(model.ADAPTIVE_KEY)).index,1);assert.equal(JSON.parse(store.get(model.ADAPTIVE_KEY)).answer,'no');
 const other=savedServer.issueSavedGuide(lesson,'owned','en','unknown');const fresh=viewer(store,'en',{lesson,envelope:other});fresh.render();await tick();fresh.render();assert.equal(JSON.parse(store.get(model.ADAPTIVE_KEY)).index,0);assert.equal(JSON.parse(store.get(model.ADAPTIVE_KEY)).messages.length,0);
});
test('dynamic Help authenticates original checkpoint content, language and task before quota admission',async()=>{
 const lesson=dynamicLesson(2,'my');const envelope=savedServer.issueSavedGuide(lesson,'owned','my','android');const e=endpoint();
 const payload={checkpoint:'step-0',answer:'no',envelope,messages:[{role:'user',content:'Help with this network'}],question:'CLIENT OVERRIDE',profileId:'stranger'};
 assert.equal((await e.post(payload)).status,200);const context=JSON.parse(e.calls[1].input);assert.equal(context.task,lesson.title);assert.equal(context.device,'android');assert.equal(context.checkpoint.question,lesson.steps[0].heading);assert.equal(context.displayedExplanation,lesson.steps[0].checkpoint.noInstruction);assert.ok(e.calls[1].instructions.includes('Burmese'));assert.ok(!e.calls[1].input.includes('CLIENT OVERRIDE'));
 for(const invalid of [{...payload,checkpoint:'step-9'},{...payload,envelope:savedServer.issueSavedGuide(lesson,'stranger','en','unknown')},{...payload,envelope:{...envelope,signature:'0'.repeat(64)}},{...payload,envelope:{...envelope,snapshot:{...envelope.snapshot,guide:{...lesson,title:'Changed'}}}}]) {
  const bad=endpoint();assert.equal((await bad.post(invalid)).status,400);assert.equal(bad.calls.length,0);
 }
});
test('dynamic Help retains compact step context and accessible speakers without a redundant page heading',async()=>{
 const lesson=dynamicLesson();const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown');const v=viewer(new Map(),'en',{lesson,envelope});v.render();await tick();let tree=v.render();button(tree,'No').props.onClick();tree=v.render();button(tree,'Still need help').props.onClick();tree=v.render();
 const headings=tree.filter(n=>n.type==='h2');assert.equal(headings.length,1);assert.ok(String(headings[0].props.children).includes(lesson.steps[0].heading));assert.notEqual(headings[0].props.children,'Explore Help');assert.ok(tree.some(n=>n.props.name==='Explore Help'));
 const input=tree.find(n=>n.type==='textarea');input.props.onChange({target:{value:'Which setting?',style:{},scrollHeight:80}});tree=v.render();tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await tick();
 const post=v.requests.find(r=>r.options?.method==='POST');const payload=JSON.parse(post.options.body);assert.equal(payload.envelope.signature,envelope.signature);assert.equal(payload.checkpoint,'step-0');
});

test('overview reviews every checkpoint without changing completed progress or making requests',async()=>{
 const lesson=dynamicLesson();const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown');
 const v=viewer(new Map(),'en',{lesson,envelope,initialIndex:lesson.steps.length-1,initialFinished:true});v.render();await tick();let tree=v.render();
 const before=v.store.get(model.ADAPTIVE_KEY);const calls=v.requests.length;
 button(tree,'Review').props.onClick();tree=v.render();assert.ok(tree.some(n=>n.type==='h2'&&n.props.children==='Lesson overview'));
 for(const step of lesson.steps){row(tree,step.heading).props.onClick();tree=v.render();assert.ok(tree.some(n=>n.type==='p'&&n.props.children===step.instruction));assert.ok(tree.some(n=>n.type==='p'&&n.props.children===step.checkpoint.noInstruction));assert.ok(!button(tree,'Okay'));button(tree,'Back to overview').props.onClick();tree=v.render();}
 button(tree,'Back to lesson').props.onClick();tree=v.render();assert.ok(button(tree,'Review'));assert.equal(v.store.get(model.ADAPTIVE_KEY),before);assert.equal(v.requests.length,calls);
});
test('reopened adaptive saved lesson can review without answering or advancing',async()=>{
 const lesson=dynamicLesson();const envelope=savedServer.issueSavedGuide(lesson,'owned','my','unknown');const v=viewer(new Map(),'my',{lesson,envelope});v.render();await tick();let tree=v.render();const before=v.store.get(model.ADAPTIVE_KEY);
 button(tree,'သင်ခန်းစာ ပြန်ကြည့်ရန်').props.onClick();tree=v.render();assert.ok(tree.some(n=>n.type==='h2'&&n.props.children==='သင်ခန်းစာ အကျဉ်းချုပ်'));button(tree,'သင်ခန်းစာသို့ ပြန်ရန်').props.onClick();v.render();assert.equal(v.store.get(model.ADAPTIVE_KEY),before);
});

test('review preserves unsupported-source and safety notices, including on sourced lessons',async()=>{
 const lesson=dynamicLesson();lesson.sources=[{id:'checked',label:'Official help',url:'https://support.google.com',checkedAt:'2026-11-09T00:00:00Z'}];
 const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown');const v=viewer(new Map(),'en',{lesson,envelope});v.render();await tick();let tree=v.render();button(tree,'Review lesson').props.onClick();tree=v.render();row(tree,lesson.steps[0].heading).props.onClick();tree=v.render();
 assert.ok(tree.some(n=>n.type==='p'&&String(n.props.children).includes('No supporting source was verified')));assert.ok(tree.some(n=>n.props['data-explore-safety']&&n.props.title===lesson.steps[0].safetyNote));assert.ok(!button(tree,'Yes'));
});
test('legacy Maps prototype can enter and leave overview without losing learning position',async()=>{
 const v=viewer();v.render();await tick();let tree=v.render();const before=v.store.get(model.ADAPTIVE_KEY);button(tree,'Review lesson').props.onClick();tree=v.render();assert.equal(tree.filter(n=>n.type==='li').length,model.adaptiveCheckpoints('en').length);button(tree,'Back to lesson').props.onClick();v.render();assert.equal(v.store.get(model.ADAPTIVE_KEY),before);
});

test('authored curated content uses the shared overview and signed isolated Help without progress mutation',async()=>{
 const lesson=JSON.parse(fs.readFileSync('content/explore/google-translate-text.en.v1.json','utf8'));
 const refs=load('lib/explore-sources.ts').savedSourceReferences;
 const ids=new Set(lesson.steps.flatMap(s=>s.sourceIds));lesson.sources=refs.filter(s=>ids.has(s.id)).map(({id,label,url})=>({id,label,url,checkedAt:'2026-11-09T00:00:00.000Z'}));
 const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown',{id:'google-translate-text',version:1,startingPoint:'beginning'});
 const v=viewer(new Map(),'en',{lesson,envelope});v.render();await tick();let tree=v.render();const before=v.store.get(model.ADAPTIVE_KEY);
 button(tree,'Review lesson').props.onClick();tree=v.render();assert.equal(tree.filter(n=>n.type==='li').length,lesson.steps.length);row(tree,lesson.steps[2].heading).props.onClick();tree=v.render();assert.ok(tree.some(n=>n.type==='p'&&n.props.children===lesson.steps[2].checkpoint.noInstruction));button(tree,'Back to overview').props.onClick();tree=v.render();button(tree,'Back to lesson').props.onClick();tree=v.render();assert.equal(v.store.get(model.ADAPTIVE_KEY),before);
 button(tree,'No').props.onClick();tree=v.render();button(tree,'Still need help').props.onClick();tree=v.render();assert.ok(button(tree,'Return to Explore'));
 const e=endpoint();assert.equal((await e.post({checkpoint:'step-0',answer:'no',envelope,messages:[{role:'user',content:'I cannot find the app.'}]})).status,200);const trusted=JSON.parse(e.calls[1].input);assert.equal(trusted.checkpoint.question,lesson.steps[0].heading);assert.equal(trusted.displayedExplanation,lesson.steps[0].checkpoint.noInstruction);
 button(tree,'Return to Explore').props.onClick();v.render();assert.equal(JSON.parse(v.store.get(model.ADAPTIVE_KEY)).index,0);
});

test('admin preview uses the shared interaction without reading/writing learner progress or opening Help',async()=>{
 const lesson=dynamicLesson();const envelope=savedServer.issueSavedGuide(lesson,'owned','en','unknown');const store=new Map([[model.ADAPTIVE_KEY,'learner-state-must-stay']]);
 const v=viewer(store,'en',{lesson,envelope,preview:true});v.render();await tick();let tree=v.render();button(tree,'Yes').props.onClick();tree=v.render();assert.equal(button(tree,'Still need help').props.disabled,true);button(tree,'Still need help').props.onClick();tree=v.render();assert.ok(!button(tree,'Return to Explore'));button(tree,'Okay').props.onClick();tree=v.render();button(tree,'Leave lesson').props.onClick();v.render();assert.equal(store.get(model.ADAPTIVE_KEY),'learner-state-must-stay');assert.equal(v.requests.length,0);
});

test('AI Help uses the administrator persona and rules, and shares the name or home internet only when allowed', async () => {
 const plain=endpoint();await plain.post(input);
 const call=plain.calls.find(c=>c.instructions);const sent=JSON.parse(call.input);
 assert.equal(sent.preferredName,'Parent');assert.equal(sent.homeInternet,undefined);assert.ok(!plain.calls.some(c=>c.table==='home_services'),'no home lookup by default');
 assert.ok(call.instructions.includes('You are Explore Help')&&call.instructions.includes('Do not request passwords, PINs, payment details or one-time codes.'));
 const tuned=endpoint({deps:{'@/lib/app-settings':appSettingsFake({behavior:{help:{persona:'You are Test Helper.',coreRules:'- Rule A.',knowledge:{preferredName:false,homeInternet:true}}}})}});
 await tuned.post(input);
 const call2=tuned.calls.find(c=>c.instructions);const sent2=JSON.parse(call2.input);
 assert.equal(sent2.preferredName,undefined);assert.deepEqual(sent2.homeInternet,{provider:'MyNet',wifiNetworkName:'HomeNet-5G'});
 assert.ok(call2.instructions.startsWith('\nYou are Test Helper. Reply in English.'));assert.ok(call2.instructions.trim().endsWith('- Rule A.'));
});

test('popups render only their own registered illustration; legacy lessons do not copy the question image', async () => {
 for (const legacy of [false, true]) {
  const lesson = dynamicLesson(1); lesson.steps[0].visualId = 'concept-settings-v1';
  if (!legacy) lesson.steps[0].popupVisuals = {
   yes: { action: 'none', application: 'other', visualIntent: 'recognize-wifi', visualId: 'concept-wifi-v1' },
   no: { action: 'none', application: 'other', visualIntent: 'recognize-camera', visualId: 'concept-camera-v1' },
  };
  assert.equal(model.guideCheckpoints(lesson)[0].popupVisuals, undefined, 'Help context does not receive presentation-only popup metadata');
  const envelope = savedServer.issueSavedGuide(lesson, 'owned', 'en', 'unknown');
  const v = viewer(new Map(), 'en', { lesson, envelope }); v.render(); await tick(); let tree = v.render();
  for (const answer of ['Yes', 'No']) {
   button(tree, answer).props.onClick(); tree = v.render();
   const popup = sheet(tree); const images = nodes(popup).filter(n => n.type === 'visual');
   assert.deepEqual(images.map(n => n.props.id), legacy ? [] : [answer === 'Yes' ? 'concept-wifi-v1' : 'concept-camera-v1']);
  }
  assert.equal(v.requests.length, 0);
 }
});
