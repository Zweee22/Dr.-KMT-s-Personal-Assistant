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
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/login/account-form.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>astryxModule(name)??({...uiDeps,'react/jsx-runtime':jsx,react:{useState:()=>{const n=i++;return[states[n],value=>states[n]=value];},useRef:initial=>({current:initial}),useEffect:fn=>effects.push(fn)},'next/navigation':{useRouter:()=>({replace:path=>calls.push(['router',path]),refresh:()=>calls.push(['refresh'])})},'@/lib/supabase/client':{createBrowserSupabaseClient:()=>({auth})},'next/link':{default:'a'},'@/lib/session-draft':{safeNextPath:(value,fallback)=>typeof value==='string'&&value.startsWith('/')&&!value.startsWith('//')?value:fallback}}[name]),decodeURIComponent,URLSearchParams,Error,window:{location:{search,replace:path=>calls.push(['full',path])}}});
 const tree=exports.default({initialMode:mode});effects[0]();
 const nodes=walk;
 if(existing)resolveSession({data:{session}});
 return {states,calls,tree,nodes,submit:()=>nodes(tree).find(n=>n.type==='form').props.onSubmit({preventDefault(){}}),notify:()=>notify('SIGNED_IN',session),restore:()=>resolveSession({data:{session}})};
}
test('successful login uses exactly one full navigation despite auth events and restoration racing',async()=>{
 const f=fixture();await f.submit();f.notify();f.restore();await Promise.resolve();
 assert.deepEqual(f.calls,[['full','/']]);assert.equal(f.states[5],false);
});
test('failed login or missing session retains inline error and does not navigate',async()=>{
 for(const options of [{failure:true},{missing:true}]){const f=fixture(options);await f.submit();assert.equal(f.calls.length,0);assert.ok(f.states[4]);assert.equal(f.states[5],false);}
});
test('already-authenticated restoration redirects only once across repeated auth events',async()=>{
 const f=fixture({existing:true});await Promise.resolve();f.notify();f.notify();
 assert.deepEqual(f.calls,[['router','/']]);
});
test('login mode offers a Forgot password link to the self-service recovery page; signup mode does not',()=>{
 const links=f=>f.nodes(f.tree).filter(n=>n.type==='a'&&n.props.href==='/auth/forgot-password');
 assert.equal(links(fixture()).length,1);
 assert.equal(links(fixture({mode:'signup'})).length,0);
});

test('sign-in returns to a same-site ?next= path only; problems are explained in plain words', async () => {
  const back = fixture({ search: '?next=%2Fadmin%2Fsettings' }); await back.submit();
  assert.deepEqual(back.calls, [['full', '/admin/settings']]);
  for (const path of ['/dashboard?library=1', '/dashboard?view=shared', '/courses?section=shared', '/companion?pair=example']) {
    const deepLink = fixture({ search: `?next=${encodeURIComponent(path)}` });
    await deepLink.submit();
    assert.deepEqual(deepLink.calls, [['full', path]]);
  }
  const malformed = fixture({ search: '?next=%E0%A4%A' });
  await malformed.submit();
  assert.deepEqual(malformed.calls, [['full', '/']]);
  const evil = fixture({ search: '?next=https%3A%2F%2Fevil.example' }); await evil.submit();
  assert.deepEqual(evil.calls, [['full', '/']]);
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

const lineArt = new Proxy({}, { get: (_, key) => key === 'topicSlug' ? (topic => topic) : String(key) });
const portalKit = {
 Brand: 'brand', PublicHeader: 'public-header', Strip: 'strip',
 PortalPage: Object.assign(props => jsx.jsxs('div', { children: [props.header, props.children] }), { __astryxFake: true }),
};

test('the shared learning home offers samples, catalogue, and role-appropriate navigation', async () => {
 for (const role of ['visitor', 'learner', 'pending', 'caregiver', 'administrator']) {
   const exports = {};
   const view = {};
   const headerView = {};
   const redirects = [];
   const drafts = { signInHref: next => `/login?next=${encodeURIComponent(next)}` };
   const user = role === 'visitor' ? null : { id: role, is_anonymous: role === 'learner' };
   const approved = ['caregiver', 'administrator'].includes(role);
   const load = (path, target, extra = {}) => vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
     compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
   }).outputText, { exports: target, require: name => astryxModule(name) ?? {
     ...extra,
     'react/jsx-runtime': jsx,
     'next/navigation': { redirect: path => { redirects.push(path); throw new Error('redirect'); } },
     'lucide-react': { CarFront: 'car', Languages: 'translate', MapPin: 'map' },
     '@/app/companion-logo': { default: 'logo' },
     'next/link': { default: 'a' },
     './ui/portal/kit': portalKit, '@/app/ui/portal/kit': portalKit,
     './ui/portal/line-art': lineArt, '@/app/ui/portal/line-art': lineArt,
     './courses/draft-start': { default: 'draft-start' },
     '@/app/home-account': { default: 'home-account' },
     './ui/caregiver-header': { default: 'caregiver-header' },
     './learn/course-language': { default: 'course-language' },
     './learn/catalogue-query': { catalogueFilters: params => ({ search: params.q ?? '', language: params.language ?? '' }) },
     './learn/public-catalogue': { PublicCatalogue: 'public-catalogue' },
     '../astryx-themes': { themes: { 'care-large': 'large' } },
     '@/lib/caregiver-approval': { isApprovedCaregiver: async () => approved },
     '@/lib/explore-admin': { resolveExploreAdmin: async () => role === 'administrator' ? {} : null },
     '@/lib/session-draft': drafts,
     '@/lib/supabase/server': { createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
   }[name] });
   load('app/ui/caregiver-header.tsx', headerView);
   load('app/learning-home.tsx', view);
   load('app/page.tsx', exports, { './learning-home': view });
   const page = await exports.default({ searchParams: Promise.resolve({ q: 'maps', language: 'my' }) });
   const home = walk(view.default(page.props));
   const link = href => home.find(node => node.type === 'a' && node.props.href === href);
   assert.equal(link('/learn'), undefined, role);
   const header = home.find(node => node.type === 'caregiver-header');
   const nav = walk(headerView.default(header.props));
   const navLink = href => nav.find(node => node.type === 'a' && node.props.href === href);
   const catalogue = home.find(node => node.type === 'public-catalogue');
   assert.equal(catalogue.props.params.language, 'my');
   assert.equal(catalogue.props.params.q, 'maps');
   assert.deepEqual(home.filter(node => node.type === 'h3').map(node => node.props.children),
     ['Using Google Translate', 'Using Google Maps', 'Booking a Grab ride']);
   assert.equal(nav.some(node => node.type === 'home-account'), !!user && !user.is_anonymous);
   assert.equal(!!navLink('/login'), !user || user.is_anonymous);
   assert.equal(navLink('/login?mode=signup')?.props.children, !user || user.is_anonymous ? 'Register' : undefined);
   assert.equal(navLink('/dashboard')?.props.children, approved ? 'My people' : undefined);
   assert.equal(navLink('/courses')?.props.children, approved ? 'My lessons' : undefined);
   assert.equal(navLink('/')?.props['aria-current'], approved ? 'page' : undefined);
   assert.equal(link('/dashboard?library=1')?.props.children, approved ? 'Browse caregiver lesson catalogue' : undefined);
   assert.equal(home.some(node => node.type === 'draft-start'), approved);
   assert.equal(nav.some(node => node.type === 'draft-start'), false);
   assert.equal(navLink('/admin'), undefined);
   assert.equal(nav.find(node => node.type === 'home-account')?.props.administrator, user && !user.is_anonymous ? role === 'administrator' : undefined);
   assert.equal(link('/companion'), undefined);
   assert.deepEqual(redirects, []);
   await assert.rejects(exports.default({ searchParams: Promise.resolve({ next: '/admin' }) }), /redirect/);
   assert.deepEqual(redirects, ['/login?next=%2Fadmin']);
 }
});

test('a public lesson offers household sharing only to an approved caregiver and pins its edition', async () => {
 const source = ts.transpileModule(fs.readFileSync('app/learn/[language]/[lessonId]/page.tsx', 'utf8'), {
   compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
 }).outputText;
 for (const approved of [false, true]) {
   const exports = {};
   vm.runInNewContext(source, { exports, require: name => astryxModule(name) ?? {
     'react/jsx-runtime': jsx,
     'next/navigation': { notFound: () => { throw new Error('not found'); } },
     '@/app/ui/entry-page': { default: 'entry-page' },
     'next/link': { default: 'a' },
     '@/app/ui/portal/kit': portalKit, '@/app/ui/portal/line-art': lineArt,
     '@/app/ui/caregiver-header': { default: 'caregiver-header' },
     './public-lesson-viewer': { default: 'lesson-viewer' },
     './lesson-qr': { default: 'lesson-qr' },
     '@/app/courses/draft-start': { default: 'draft-start' },
     './household-share': { default: 'household-share' },
     '@/lib/caregiver-approval': { resolveCourseLibraryCaregiver: async () => approved ? { id: 'caregiver' } : null },
     '@/lib/supabase/server': { createServerSupabaseClient: async () => ({}) },
     '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({}) },
     '@/lib/explore-public': {
       publicCourseIdentity: () => true,
       publicLesson: async (_db, _language, id) => id === 'maps' ? { version: 2, guide: { title: 'Maps' } }
         : id === 'mine' ? { version: 3, guide: { title: 'Viber' }, author: 'Daw Aye', editionId: 'e1' } : null,
     },
   }[name] });
   const render = lessonId => exports.default({ params: Promise.resolve({ language: 'en', lessonId }) });
   const tree = walk(await render('maps'));
   const share = tree.find(node => node.type === 'household-share');
   assert.equal(!!share, approved);
   assert.equal(tree.some(node => node.type === 'draft-start'), approved);
   if (share) assert.deepEqual({ ...share.props }, { lessonId: 'maps', version: 2, language: 'en' });
   assert.ok(tree.some(node => node.type === 'lesson-viewer'));
   await assert.rejects(render('withdrawn'), /not found/);
   const caregiverLesson = walk(await render('mine'));
   assert.equal(caregiverLesson.some(node => node.type === 'household-share' || node.type === 'draft-start'), false, 'caregiver lessons offer no copy or household share');
   assert.match(JSON.stringify(caregiverLesson.map(node => node.props?.children)), /By Daw Aye/);
 }
});
