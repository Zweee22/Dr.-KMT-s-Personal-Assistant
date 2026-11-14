import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
function fixture({failure=false,missing=false,existing=false,mode='login'}={}) {
 const states=[mode,'fixture','fixture','','',false],effects=[],calls=[];let i=0,notify,resolveSession;
 const session={access_token:'fixture-token',user:{id:'fixture'}};
 const auth={getSession:()=>new Promise(resolve=>{resolveSession=resolve;}),onAuthStateChange:fn=>{notify=fn;return {data:{subscription:{unsubscribe(){}}}};},signInWithPassword:async()=>{notify('SIGNED_IN',session);return {data:{session:missing?null:session},error:failure?new Error('Invalid credentials'):null};}};
 const exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/page.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>({'react/jsx-runtime':jsx,react:{useState:()=>{const n=i++;return[states[n],value=>states[n]=value];},useRef:initial=>({current:initial}),useEffect:fn=>effects.push(fn)},'next/navigation':{useRouter:()=>({replace:path=>calls.push(['router',path]),refresh:()=>calls.push(['refresh'])})},'@/lib/supabase/client':{createBrowserSupabaseClient:()=>({auth})},'next/link':{default:'a'}}[name]),Error,window:{location:{replace:path=>calls.push(['full',path])}}});
 const tree=exports.default();effects[0]();
 const nodes=node=>node&&typeof node==='object'?[node,...[node.props?.children].flat(Infinity).flatMap(nodes)]:[];
 if(existing)resolveSession({data:{session}});
 return {states,calls,tree,nodes,submit:()=>nodes(tree).find(n=>n.type==='form').props.onSubmit({preventDefault(){}}),notify:()=>notify('SIGNED_IN',session),restore:()=>resolveSession({data:{session}})};
}
test('successful login uses exactly one full navigation despite auth events and restoration racing',async()=>{
 const f=fixture();await f.submit();f.notify();f.restore();await Promise.resolve();
 assert.deepEqual(f.calls,[['full','/dashboard']]);assert.equal(f.states[5],false);
});
test('failed login or missing session retains inline error and does not navigate',async()=>{
 for(const options of [{failure:true},{missing:true}]){const f=fixture(options);await f.submit();assert.equal(f.calls.length,0);assert.ok(f.states[4]);assert.equal(f.states[5],false);}
});
test('already-authenticated restoration redirects only once across repeated auth events',async()=>{
 const f=fixture({existing:true});await Promise.resolve();f.notify();f.notify();
 assert.deepEqual(f.calls,[['router','/dashboard']]);
});
test('login mode offers a Forgot password link to the self-service recovery page; signup mode does not',()=>{
 const links=f=>f.nodes(f.tree).filter(n=>n.type==='a'&&n.props.href==='/auth/forgot-password');
 assert.equal(links(fixture()).length,1);
 assert.equal(links(fixture({mode:'signup'})).length,0);
});
