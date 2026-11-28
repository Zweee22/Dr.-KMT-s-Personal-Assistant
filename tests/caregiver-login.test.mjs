import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { uiDeps } from './helpers/ui-fakes.mjs';
import { astryxModule, nodes as walk } from './helpers/astryx-fakes.mjs';
function fixture({failure=false,missing=false,existing=false,anonymous=false,mode='login',search='',errorMessage='Invalid credentials',password='fixture'}={}) {
 const states=[mode,'fixture',password,'','',false],effects=[],calls=[];let i=0,notify,resolveSession;
 const session={access_token:'fixture-token',user:{id:'fixture',is_anonymous:anonymous}};
 const auth={getSession:()=>new Promise(resolve=>{resolveSession=resolve;}),onAuthStateChange:fn=>{notify=fn;return {data:{subscription:{unsubscribe(){}}}};},signInWithPassword:async()=>{notify('SIGNED_IN',session);return {data:{session:missing?null:session},error:failure?new Error(errorMessage):null};},signUp:async()=>{calls.push(['signUp']);return {data:{session:null},error:null};}};
 const exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/login/account-form.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>astryxModule(name)??({...uiDeps,'react/jsx-runtime':jsx,react:{useState:()=>{const n=i++;return[states[n],value=>states[n]=value];},useRef:initial=>({current:initial}),useEffect:fn=>effects.push(fn)},'next/navigation':{useRouter:()=>({replace:path=>calls.push(['router',path]),refresh:()=>calls.push(['refresh'])})},'@/lib/supabase/client':{createBrowserSupabaseClient:()=>({auth})},'next/link':{default:'a'},'@/lib/session-draft':{safeNextPath:value=>typeof value==='string'&&value.startsWith('/')&&!value.startsWith('//')?value:'/dashboard'}}[name]),decodeURIComponent,URLSearchParams,Error,window:{location:{search,replace:path=>calls.push(['full',path])}}});
 const tree=exports.default({initialMode:mode});effects[0]();
 const nodes=walk;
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

test('sign-in returns to a same-site ?next= path only; problems are explained in plain words', async () => {
  const back = fixture({ search: '?next=%2Fadmin%2Fsettings' }); await back.submit();
  assert.deepEqual(back.calls, [['full', '/admin/settings']]);
  const evil = fixture({ search: '?next=https%3A%2F%2Fevil.example' }); await evil.submit();
  assert.deepEqual(evil.calls, [['full', '/dashboard']]);
  const wrong = fixture({ failure: true, errorMessage: 'Invalid login credentials' }); await wrong.submit();
  assert.match(wrong.states[4], /don't match/);
  const unconfirmed = fixture({ failure: true, errorMessage: 'Email not confirmed' }); await unconfirmed.submit();
  assert.match(unconfirmed.states[4], /confirm your email first/);
  const raw = fixture({ failure: true, errorMessage: 'duplicate key value violates constraint' }); await raw.submit();
  assert.ok(!raw.states[4].includes('duplicate key'), 'never shows raw server text');
});

test('sign-up checks the password length inline before contacting the server', async () => {
  const short = fixture({ mode: 'signup', password: 'abc' }); await short.submit();
  assert.equal(short.states[4], 'Use a password of at least 8 characters.');
  assert.ok(!short.calls.some(call => call[0] === 'signUp'), 'no request for an invalid password');
  const ok = fixture({ mode: 'signup', password: 'long enough pass' }); await ok.submit();
  assert.ok(ok.calls.some(call => call[0] === 'signUp'));
  assert.match(ok.states[3], /confirmation email/);
});

test('a paired learner can open caregiver login without a redirect loop or changing the pairing', async () => {
 const f = fixture({ existing: true, anonymous: true });
 await Promise.resolve();
 f.notify();
 assert.deepEqual(f.calls, []);
});

test('the public homepage offers lessons and account entry without a session, while preserving legacy return links', async () => {
 const exports = {};
 const redirects = [];
 const drafts = { signInHref: next => `/login?next=${encodeURIComponent(next)}` };
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/page.tsx', 'utf8'), {
   compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
 }).outputText, { exports, require: name => astryxModule(name) ?? {
   'react/jsx-runtime': jsx,
   'next/navigation': { redirect: path => { redirects.push(path); throw new Error('redirect'); } },
   '@/app/ui/entry-page': { default: 'entry-page' },
   '@/lib/session-draft': drafts,
 }[name] });
 const home = walk(await exports.default({ searchParams: Promise.resolve({}) }));
 for (const href of ['/learn', '/login', '/login?mode=signup', '/companion']) {
   assert.ok(home.some(node => node.props.href === href), href);
 }
 assert.deepEqual(redirects, []);
 await assert.rejects(exports.default({ searchParams: Promise.resolve({ next: '/admin' }) }), /redirect/);
 assert.deepEqual(redirects, ['/login?next=%2Fadmin']);
});
