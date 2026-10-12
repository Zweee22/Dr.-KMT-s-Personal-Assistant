import {test} from 'node:test';import assert from 'node:assert/strict';import {createECDH} from 'node:crypto';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import {pushTestConfig,validatePushSubscription,exportPushTest,verifyPushTest} from '../lib/web-push-test.mjs';
const ec=createECDH('prime256v1');ec.generateKeys();
const env={WEB_PUSH_TEST_ENABLED:'true',NEXT_PUBLIC_VAPID_PUBLIC_KEY:ec.getPublicKey().toString('base64url'),VAPID_PRIVATE_KEY:ec.getPrivateKey().toString('base64url'),VAPID_SUBJECT:'mailto:test@example.invalid'};
const config=pushTestConfig(env),subscription={endpoint:'https://web.push.apple.com/synthetic-test',keys:{p256dh:ec.getPublicKey().toString('base64url'),auth:Buffer.alloc(16).toString('base64url')}};
test('test configuration validates keys without accepting missing, mismatched or disabled configuration',()=>{for(const change of [{WEB_PUSH_TEST_ENABLED:'false'},{VAPID_SUBJECT:'bare@example.invalid'},{VAPID_PRIVATE_KEY:'bad'}])assert.throws(()=>pushTestConfig({...env,...change}));});
test('private export signature rejects tampering, expiry and other push destinations',()=>{
 const now=1000000,receipt=exportPushTest(subscription,config,now);assert.deepEqual(verifyPushTest(receipt,config,now+1),subscription);
 assert.throws(()=>verifyPushTest({...receipt,expiresAt:receipt.expiresAt+1},config,now));assert.throws(()=>verifyPushTest(receipt,config,now+600000));
 for(const endpoint of ['http://web.push.apple.com/x','https://web.push.apple.com.evil.test/x','https://127.0.0.1/x','https://web.push.apple.com:8443/x','https://user@web.push.apple.com/x'])assert.throws(()=>validatePushSubscription({...subscription,endpoint}));
 assert.ok(!JSON.stringify(receipt).includes(env.VAPID_PRIVATE_KEY));
});
function routeFixture({mode='end-user',active=true,enabled=true,origin=true}={}){
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/companion/push-test/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Response,process:{env:{...env,WEB_PUSH_TEST_ENABLED:enabled?'true':'false'}},require:name=>({'@/lib/web-push-test.mjs':{pushTestConfig,exportPushTest},'@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>origin},'@/lib/companion-authorization':{resolveCompanionAccess:async()=>({ok:true,mode,profile:{id:'verified'}})},'@/lib/supabase/admin':{createPrivilegedSupabaseClient:()=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:active?{profile_id:'verified'}:null,error:null})})})})})}}[name])});return exports;
}
test('export requires enabled test, active parent and same origin; public response excludes secrets',async()=>{
 for(const [options,status]of [[{mode:'caregiver'},403],[{active:false},403],[{enabled:false},404],[{origin:false},403]]){assert.equal((await routeFixture(options).POST(new Request('https://app.test/api',{method:'POST',body:JSON.stringify(subscription)}))).status,status);}
 const r=routeFixture();const publicResponse=await r.GET();const text=await publicResponse.text();assert.ok(!text.includes(config.privateKey));assert.ok(!text.includes(config.subject));
 const result=await r.POST(new Request('https://app.test/api',{method:'POST',body:JSON.stringify(subscription)}));assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'no-store');assert.deepEqual(verifyPushTest(await result.json(),config),subscription);
});
test('worker contains no caching/fetch behavior, ignores private payload, and uses fixed navigation',async()=>{
 const listeners={},shown=[];let opened;
 const self={location:{origin:'https://app.test'},registration:{showNotification:async(...args)=>shown.push(args)},clients:{claim:async()=>{},matchAll:async()=>[],openWindow:async url=>{opened=url;}},skipWaiting:()=>{},addEventListener:(name,fn)=>{listeners[name]=fn;}};
 vm.runInNewContext(fs.readFileSync('public/companion/sw.js','utf8'),{self,URL});assert.equal(listeners.fetch,undefined);
 let pending;listeners.push({data:{json:()=>{throw new Error('Must not read payload');}},waitUntil:value=>{pending=value;}});await pending;assert.equal(shown[0][0],'Care Companion');
 listeners.notificationclick({notification:{close(){}},waitUntil:value=>{pending=value;}});await pending;assert.equal(opened,'https://app.test/companion/medications');
});
test('permission is requested only by Enable reminders, never during initial configuration',async()=>{
 const jsx=await import('react/jsx-runtime');const states=[],refs=[],effects=[];let index=0,refIndex=0,requests=0;
 const react={useState:initial=>{const i=index++;if(!(i in states))states[i]=initial;return[states[i],value=>{states[i]=value;}];},useRef:initial=>{const i=refIndex++;refs[i]??={current:initial};return refs[i];},useEffect:fn=>effects.push(fn)};
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/companion/push-test-control.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>name==='react'?react:jsx,AbortController,setTimeout,clearTimeout,fetch:async()=>Response.json({publicKey:config.publicKey}),window:{isSecureContext:true,PushManager:{},Notification:{},matchMedia:()=>({matches:true})},navigator:{serviceWorker:{}},Notification:{requestPermission:async()=>{requests++;return 'denied';}}});
 exports.default();effects[0]();await new Promise(resolve=>setTimeout(resolve,5));assert.equal(requests,0);
 index=0;refIndex=0;const tree=exports.default();const nodes=node=>node&&typeof node==='object'?[node,...[node.props?.children].flat(Infinity).flatMap(nodes)]:[];
 const enable=nodes(tree).find(n=>n.type==='button'&&n.props.children==='Enable reminders');assert.ok(enable);assert.ok(enable.props.className.includes('min-h-12'));await enable.props.onClick();await new Promise(resolve=>setTimeout(resolve,5));assert.equal(requests,1);
});
