import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes as walkNodes, textOf } from './helpers/astryx-fakes.mjs';
import { uiDeps } from './helpers/ui-fakes.mjs';
function load(file,deps={},extra={}) { const exports={}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>deps[name]??uiDeps[name]??astryxModule(name),Response,Request,URL,Date,Intl,Object,Number,Set,Map,AbortController,setTimeout,clearTimeout,...extra});return exports; }
const model=load('lib/medication-occurrences.ts');
const uuid='11111111-1111-4111-8111-111111111111';
test('strict report/date/review validation rejects malformed and inherited inputs',()=>{
 for(const date of ['2026-02-30','2026-13-01','12/10/2026','2026-10-12T00:00Z',''])assert.throws(()=>model.medicationDate(date));
 assert.equal(model.medicationDate('2026-10-12'),'2026-10-12');assert.equal(model.medicationDate(null),null);
 for(const status of ['taken','not_yet','not_sure'])assert.equal(model.validateMedicationReport({requestId:uuid,expectedRevision:0,status}).status,status);
 for(const patch of [{requestId:'bad'},{expectedRevision:-1},{expectedRevision:100},{expectedRevision:1.5},{status:'confirmed'},{status:'toString'}])assert.throws(()=>model.validateMedicationReport({requestId:uuid,expectedRevision:0,status:'taken',...patch}));
 assert.equal(model.validateTimeReview({occurrenceId:uuid,requestId:uuid,decision:'skip'}).time,null);
 assert.throws(()=>model.validateTimeReview({occurrenceId:uuid,requestId:uuid,decision:'time',time:'24:00'}));
});
function fixture({mode='end-user',ok=true,origin=true,error=null}={}){
 const calls=[];
 const api=load('lib/medication-api.ts',{'server-only':{},'@/lib/medication-occurrences':model,'@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>origin},'@/lib/companion-authorization':{resolveCompanionAccess:async ()=>ok?{ok:true,mode,user:{id:'verified-actor'},profile:{id:'verified-profile'}}:{ok:false,status:403}},'@/lib/supabase/admin':{createPrivilegedSupabaseClient:()=>({rpc:async(name,args)=>{calls.push([name,args]);return {error,data:{occurrences:[],revision:1}};}})}});
 const req=(body)=>new Request('https://app.example/api',{method:'POST',body:JSON.stringify(body)});
 return {calls,api,req};
}
test('parent APIs use verified mapping and identity; caregiver, unsigned, and cross-origin writes denied',async()=>{
 const f=fixture();assert.equal((await f.api.readMedicationDay(new Request('https://app.example/api?date=2026-10-12'))).status,200);assert.equal(f.calls[0][1].p_profile_id,'verified-profile');
 assert.equal((await f.api.submitMedicationReport(f.req({requestId:uuid,expectedRevision:0,status:'taken',actor:'spoof'}),uuid)).status,200);assert.equal(f.calls[1][1].p_actor,'verified-actor');
 for(const options of [{mode:'caregiver'},{ok:false},{origin:false}]){const x=fixture(options);assert.equal((await x.api.submitMedicationReport(x.req({requestId:uuid,expectedRevision:0,status:'taken'}),uuid)).status,403);assert.equal(x.calls.length,0);}
 assert.equal((await fixture().api.readMedicationDay(new Request('https://app.example/api?date=2026-02-30'))).status,400);
});
test('caregiver history and time review never authorize intake reports; failures map safely',async()=>{
 const f=fixture({mode:'caregiver'});assert.equal((await f.api.readMedicationDay(new Request('https://app.example/api'),'requested')).status,200);
 assert.equal((await f.api.submitMedicationTimeReview(f.req({occurrenceId:uuid,requestId:uuid,decision:'skip'}),'requested')).status,200);assert.equal(f.calls[1][1].p_profile_id,'verified-profile');
 const parent=fixture();assert.equal((await parent.api.submitMedicationTimeReview(parent.req({occurrenceId:uuid,requestId:uuid,decision:'skip'}),'requested')).status,403);
 for(const [code,status] of [['40001',409],['42501',403],['22023',400],['54000',422],['XX000',503]]){const x=fixture({error:{code}});const response=await x.api.submitMedicationReport(x.req({requestId:uuid,expectedRevision:0,status:'taken'}),uuid);assert.equal(response.status,status);assert.equal(response.headers.get('cache-control'),'no-store');}
});
function uiFixture(mode='parent',failure=null){
 const states=[],refs=[],effects=[],calls=[];let stateIndex=0,refIndex=0;
 const occurrence={id:uuid,localDate:'2026-10-12',localTime:'08:00:00',timezone:'Asia/Yangon',name:'Example',instructions:'Instructions',scheduledAt:'2026-10-12T01:30Z',requiresReview:false,resolution:null,revision:0,status:null,reportedAt:null,reports:[]};
 const day={date:'2026-10-12',today:'2026-10-12',minDate:'2026-07-15',timezone:'Asia/Yangon',ambiguousCount:0,occurrences:[occurrence]};
 const react={useState:initial=>{const i=stateIndex++;if(!(i in states))states[i]=initial;return [states[i],value=>{states[i]=value;}];},useRef:initial=>{const i=refIndex++;refs[i]??={current:initial};return refs[i];},useEffect:fn=>effects.push(fn)};
 const ui=load('app/medication-history.tsx',{'react/jsx-runtime':jsx,react,'@/lib/medication-occurrences':model},{crypto:{randomUUID:()=>uuid},fetch:async(url,options={})=>{calls.push([url,options]);if(options.method==='POST'&&failure) return failure();return Response.json(day);}});
 function render(){stateIndex=0;refIndex=0;return ui.default({mode,profileId:'profile'});}
 const nodes=walkNodes;
 return {states,refs,effects,calls,render,nodes,day,occurrence};
}
test('parent daily UI shows Not confirmed, all three large buttons, reports and caregiver read-only mode',()=>{
 const f=uiFixture();f.states[0]=f.day;f.states[1]=f.day.date;f.states[2]=false;
 const nodes=f.nodes(f.render());assert.ok(nodes.some(n=>textOf(n)==='Not confirmed'),'an unreported dose says Not confirmed in words');
 for(const label of ['Taken','Not yet',"I'm not sure"]){const button=nodes.find(n=>n.type==='button'&&n.props.children===label);assert.ok(button);const big=nodes.find(n=>n.type?.__astryxFake==='Button'&&n.props.label===label);assert.equal(big.props.size,'lg','parent report buttons are the large 56px size');}
 const c=uiFixture('caregiver');c.states[0]=c.day;c.states[1]=c.day.date;c.states[2]=false;assert.ok(!c.nodes(c.render()).some(n=>n.type==='button'&&n.props.children==='Taken'));
});
test('uncertain writes block another report until refresh and never automatically resend',async()=>{
 const f=uiFixture('parent',()=>{throw new TypeError('network');});f.states[0]=f.day;f.states[1]=f.day.date;f.states[2]=false;
 f.nodes(f.render()).find(n=>n.type==='button'&&n.props.children==='Taken').props.onClick();
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(f.calls.filter(([,o])=>o.method==='POST').length,1);assert.ok(f.states[4].includes('Refresh medications'));
 f.nodes(f.render()).find(n=>n.type==='button'&&n.props.children==='Not yet').props.onClick();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(f.calls.filter(([,o])=>o.method==='POST').length,1);
 f.nodes(f.render()).find(n=>n.type==='button'&&n.props.children==='Refresh medications').props.onClick();await new Promise(resolve=>setTimeout(resolve,10));assert.ok(f.calls.some(([,o])=>o.method!=='POST'));
});
test('parent medication page discloses no records to unsigned or caregiver sessions',async()=>{
 for(const access of [{ok:false,status:401},{ok:true,mode:'caregiver',profile:{name:'Private name'}}]){
  const page=load('app/companion/medications/page.tsx',{'react/jsx-runtime':jsx,'next/link':()=>null,'@/lib/companion-authorization':{resolveCompanionAccess:async()=>access},'@/app/companion-logo':()=>null,'@/app/assistant/companion-logout':()=>null,'@/app/medication-history':()=>null});
  const tree=await page.default();assert.ok(!JSON.stringify(tree).includes('Private name'));assert.ok(JSON.stringify(tree).includes('pairing link'));
 }
});
test('two simultaneous button activations create only one report request',async()=>{
 const f=uiFixture();f.states[0]=f.day;f.states[1]=f.day.date;f.states[2]=false;
 const buttons=f.nodes(f.render()).filter(n=>n.type==='button');
 buttons.find(n=>n.props.children==='Taken').props.onClick();buttons.find(n=>n.props.children==='Not yet').props.onClick();
 await new Promise(resolve=>setTimeout(resolve,10));assert.equal(f.calls.filter(([,o])=>o.method==='POST').length,1);
});
