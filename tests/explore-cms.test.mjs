import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { appSettingsDeps } from './helpers/app-settings-fake.mjs';
const settingsDeps = appSettingsDeps();
function load(file,deps={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:n=>deps[n]??settingsDeps[n],Buffer,structuredClone,TextEncoder,Date,Request,Response,URL,AbortSignal});return exports;}
const visuals=load('lib/explore-visuals.ts');const parse=load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'),'./explore-visuals':visuals});const reliability=load('lib/explore-reliability.ts');const sources=load('lib/explore-sources.ts',{'./explore-reliability':reliability});const matching=load('lib/explore-visual-matching.ts',{'./explore-visuals':visuals});
const cms=load('lib/explore-cms.ts',{'./lesson-photo-match':load('lib/lesson-photo-match.ts'),'./explore':parse,'./explore-sources':sources,'./explore-visuals':visuals,'./explore-visual-matching':matching,'./explore-reliability':reliability});
const format=load('lib/explore-cms-format.ts');
const registry=load('lib/explore-curated.ts',Object.fromEntries(['google-maps-directions','google-translate-text'].map(id=>[`../content/explore/${id}.en.v2.json`,{default:JSON.parse(fs.readFileSync(`content/explore/${id}.en.v2.json`,'utf8'))}])));
const published=load('lib/explore-published.ts',{'./explore-cms':cms,'./explore-curated':registry,'./explore-cms-format':format});
const lesson=()=>({id:'google-translate-text',topic:'google-translate',language:'en',version:2,aliases:['How do I translate a short text?'],reviewDue:'2027-02-09',guide:JSON.parse(fs.readFileSync('content/explore/google-translate-text.en.v2.json','utf8'))});
function database(){const drafts=new Map(),editions=[],calls=[];return {drafts,editions,calls,from(table){assert.ok(['explore_lesson_drafts','explore_lesson_editions'].includes(table));let filters=[],mode='read',values,single=false,limit=100,offset=0;const ordering=[];const q={select(){return q;},eq(k,v){filters.push([k,v]);return q;},order(key,{ascending=true}={}){ordering.push([key,ascending]);return q;},limit(n){limit=n;return q;},range(from,to){offset=from;limit=to-from+1;return q;},abortSignal(){return q;},maybeSingle(){single=true;return q;},insert(v){mode='insert';values=v;return q;},update(v){mode='update';values=v;return q;},delete(){mode='delete';return q;},then(resolve){calls.push([table,mode]);let data=table.endsWith('drafts')?[...drafts.values()]:[...editions].sort((a,b)=>{for(const [key,ascending] of ordering){const order=a[key]<b[key]?-1:a[key]>b[key]?1:0;if(order)return ascending?order:-order;}return 0;});data=data.filter(r=>filters.every(([k,v])=>r[k]===v));let error=null;
 if(mode==='insert'){const key=values.lesson_id+values.language;if(drafts.has(key))error={};else{drafts.set(key,structuredClone(values));data=[values];}}
 if(mode==='update'||mode==='delete'){data.forEach(r=>mode==='delete'?drafts.delete(r.lesson_id+r.language):Object.assign(r,structuredClone(values)));}
 return Promise.resolve(resolve({data:single?data[0]??null:data.slice(offset,offset+limit),error}));}};return q;},async rpc(name,args){calls.push([name,args]);assert.equal(name,'publish_explore_lesson');const d=drafts.get(args.p_id+args.p_language);if(!d||d.revision!==args.p_revision)return {error:{}};const version=Math.max(2,...editions.map(e=>e.version))+1;editions.push({lesson_id:d.lesson_id,language:d.language,version,content:{...structuredClone(d.content),version},published_at:new Date().toISOString()});return {data:version};}};}
function endpoint(admin=true,db=database()){const route=load('app/api/admin/explore/route.ts',{'@/lib/explore-admin':{resolveExploreAdmin:async()=>admin?{supabase:db,user:{id:'admin-auth'}}:null},'@/lib/companion-request-origin':{isSameOriginCompanionRequest:r=>r.headers.get('origin')==='https://example.test'},'@/lib/explore-cms':cms,'@/lib/explore-curated':registry});const request=(body,origin='https://example.test')=>new Request('https://example.test/api/admin/explore',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});return {route,db,request};}
test('administrator authorization comes only from verified non-anonymous Auth and database membership',async()=>{
 for(const [user,role,error,allowed] of [[null,true,null,false],[{is_anonymous:true},true,null,false],[{is_anonymous:false},false,null,false],[{is_anonymous:false},true,{},false],[{id:'5d324683-522f-46ee-904e-47348d41e7ac',is_anonymous:false},true,null,true]]){let calls=0;const auth=load('lib/explore-admin.ts',{'./supabase/server':{createServerSupabaseClient:async()=>({auth:{getUser:async()=>({data:{user},error:null})},rpc:async()=>{calls++;return {data:role,error};}})}});assert.equal(!!await auth.resolveExploreAdmin(),allowed);if(!user||user.is_anonymous)assert.equal(calls,0);}
});
test('all CMS operations deny direct non-admin requests and mutation requires same origin',async()=>{
 const e=endpoint(false);assert.equal((await e.route.GET(new Request('https://example.test/api/admin/explore'))).status,403);
 for(const action of ['validate','save','publish','delete'])assert.equal((await e.route.POST(e.request({action,lesson:lesson(),revision:0,role:'admin'}))).status,403);assert.equal(e.db.calls.length,0);
 const authorized=endpoint();assert.equal((await authorized.route.POST(authorized.request({action:'save',lesson:lesson(),revision:0},'https://evil.test'))).status,403);
});
test('draft creation/editing is optimistic, preview does not save, and explicit publish creates an edition',async()=>{
 const e=endpoint();const l=lesson();let r=await e.route.POST(e.request({action:'validate',lesson:l}));assert.equal(r.status,200);const p=await r.json();assert.equal(p.preview.steps.length,6);assert.equal(e.db.drafts.size,0);assert.equal(e.db.editions.length,0);
 assert.equal((await e.route.POST(e.request({action:'save',lesson:l,revision:0}))).status,200);l.guide.title='Translate a short practice sentence';assert.equal((await e.route.POST(e.request({action:'save',lesson:l,revision:1}))).status,200);
 assert.equal((await e.route.POST(e.request({action:'save',lesson:l,revision:1}))).status,409);
 const changed=structuredClone(l);changed.guide.title='Unsaved changes';assert.equal((await e.route.POST(e.request({action:'publish',lesson:changed,revision:2}))).status,409);
 r=await e.route.POST(e.request({action:'publish',lesson:l,revision:2}));assert.equal(r.status,200);assert.equal((await r.json()).version,3);assert.equal(e.db.editions[0].content.guide.title,l.guide.title);
 l.guide.title='Future draft';await e.route.POST(e.request({action:'save',lesson:l,revision:2}));assert.notEqual(e.db.editions[0].content.guide.title,l.guide.title);
 const old=await e.route.GET(new Request('https://example.test/api/admin/explore?id=google-translate-text&language=en&version=3'));assert.equal((await old.json()).content.guide.title,'Translate a short practice sentence');
});
test('JSON import/export and checkpoint reordering preserve the fixed adaptive template and reject unsafe input',()=>{
 const l=lesson();const imported=format.decodeCmsImport(JSON.stringify(l),l);assert.ok(cms.validateCmsLesson(imported).lesson);assert.equal(imported.version,2);
 const raw=format.decodeCmsImport(JSON.stringify(l.guide),l);assert.equal(raw.id,'imported-lesson');assert.ok(cms.validateCmsLesson(raw).lesson);
 for(const bad of ['{','null','{}',JSON.stringify({...l,guide:{...l.guide,steps:[]}}),'x'.repeat(262145)])assert.throws(()=>format.decodeCmsImport(bad,l));
 const original=JSON.stringify(l.guide.steps);const moved=format.moveCmsCheckpoint(l.guide.steps,0,3);assert.equal(moved[3].heading,l.guide.steps[0].heading);assert.equal(JSON.stringify(l.guide.steps),original);assert.ok(moved.every((s,i)=>s.checkpoint.completion===(i===moved.length-1)));
 for(const change of [{guide:{...l.guide,title:'<script>alert(1)</script>'}},{guide:{...l.guide,steps:l.guide.steps.map(s=>({...s,visualId:'https://untrusted/image.png'}))}},{id:'../path'},{aliases:['https://evil.test']},{language:'xx'},{reviewDue:'2027-02-31'}])assert.ok(cms.validateCmsLesson({...l,...change}).errors.length);
 const visualLesson=lesson();visualLesson.guide.steps[0].visualId='maps-route-overview-v1';const checked=cms.validateCmsLesson(visualLesson);assert.ok(checked.lesson);assert.ok(checked.warnings.length);assert.equal(cms.materializeCmsLesson(checked.lesson).steps[0].visualId,null);
});
test('learner selection ignores drafts, accepts only valid published language/version, and preserves fallback',async()=>{
 const db=database(),input={task:'How do I translate a short text?',device:'unknown',country:'',clarification:''};db.drafts.set('draft',{content:lesson()});assert.equal(await published.selectPublishedLesson(input,'en',db),null);
 db.editions.push({lesson_id:'google-translate-text',language:'en',version:3,content:{...lesson(),version:3},published_at:new Date().toISOString()});let picked=await published.selectPublishedLesson(input,'en',db);assert.equal(picked.provenance.version,3);assert.equal(picked.guide.steps.length,6);
 assert.equal(await published.selectPublishedLesson({...input,task:'How do I share live location in Google Maps?'},'en',db),null);assert.equal(await published.selectPublishedLesson(input,'my',db),null);
 db.editions.push({lesson_id:'unrelated-lesson',language:'en',version:99,content:{...lesson(),version:99,id:'unrelated-lesson',aliases:['How do I use Google Translate?']},published_at:new Date().toISOString()});const exactMatch=await published.selectPublishedLesson({...input,task:'How do I use Google Translate?'},'en',db);assert.equal(exactMatch.provenance.id,'unrelated-lesson');
 assert.ok(db.calls.every(([table])=>table==='explore_lesson_editions'));assert.equal(registry.selectCuratedLesson({...input,task:'How do I use Google Translate?'},'en').provenance.version,2);
});
test('CMS migration grants no role self-assignment or direct edition writes and guards publishing/immutability',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261109180000_explore_lesson_cms.sql','utf8');
 for(const text of ['ENABLE ROW LEVEL SECURITY','SECURITY DEFINER SET search_path = \'\'','IF NOT public.is_explore_admin()','BEFORE UPDATE OR DELETE','Published editions are immutable','pg_advisory_xact_lock','d.revision IS DISTINCT FROM p_revision','GRANT SELECT (lesson_id, language, version, content, title, topic, published_at) ON public.explore_lesson_editions TO authenticated'])assert.ok(sql.includes(text),text);
 assert.ok(!/GRANT (?:ALL|INSERT|UPDATE|DELETE).*ON public.explore_admins/i.test(sql));assert.ok(!/INSERT INTO public.explore_admins/.test(sql));
 // This static review is not a substitute for executing the migration/RLS tests.
});

test('CMS hardening closes null-revision and JSON-null gates, stamps revisions and checks latest alias owners',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261109180000_explore_lesson_cms.sql','utf8');
 for(const rule of ['p_revision IS NULL','d.revision IS DISTINCT FROM p_revision','public.explore_lesson_structure_valid(d.content,p_id,p_language)','CREATE SEQUENCE public.explore_draft_revision_seq','NEW.revision := pg_catalog.nextval','Draft identity is immutable','NEW.updated_by := auth.uid()','SELECT DISTINCT ON (lesson_id, language)','cp->\'completion\' IS DISTINCT FROM to_jsonb(i=n)',"(content->>'id') IS NOT DISTINCT FROM lesson_id",'FROM PUBLIC, anon, authenticated, service_role','IF current_user IN']) assert.ok(sql.includes(rule),rule);
 assert.ok(sql.includes("THEN 2 ELSE 0 END)+1"));
 // Assertions describe the prepared SQL; real acceptance is a separate executable test.
});
test('save returns the database-stamped revision rather than assuming a per-draft increment',async()=>{
 const e=endpoint();const from=e.db.from.bind(e.db);e.db.from=table=>{
  const q=from(table);const original=q.then.bind(q);q.then=resolve=>original(result=>{if(result.data?.[0]?.revision)result.data[0].revision=47;return resolve(result);});return q;
 };
 const response=await e.route.POST(e.request({action:'save',lesson:lesson(),revision:0}));assert.equal((await response.json()).revision,47);
});

test('alias keys use database-compatible case folding and edge whitespace',()=>{assert.equal(format.normalizeCmsAlias('\uFEFF  GOOGLE Maps\t'),'google maps');assert.equal(format.normalizeCmsAlias(' မြန်မာ '),'မြန်မာ');assert.equal(format.normalizeCmsAlias('İ'),'İ');});

test('published selection reaches lessons beyond the first hundred editions',async()=>{
 const db=database(),input={task:'A uniquely requested lesson',device:'unknown',country:'',clarification:''};
 for(let i=0;i<105;i++)db.editions.push({lesson_id:`other-${i}`,language:'en',version:2,content:{...lesson(),id:`other-${i}`,aliases:[`Other request ${i}`]}});
 db.editions.push({lesson_id:'target-lesson',language:'en',version:1,content:{...lesson(),version:1,id:'target-lesson',aliases:[input.task]}});
 const found=await published.selectPublishedLesson(input,'en',db);assert.equal(found.provenance.id,'target-lesson');assert.ok(db.calls.length>=2);
});
test('library pagination returns bounded draft and edition pages with continuation',async()=>{
 const e=endpoint();for(let i=0;i<22;i++)e.db.drafts.set(String(i),{lesson_id:`draft-${i}`,language:'en',content:lesson()});
 const first=await (await e.route.GET(new Request('https://example.test/api/admin/explore?draftPage=0'))).json();assert.equal(first.drafts.length,20);assert.equal(first.draftHasMore,true);
 const second=await (await e.route.GET(new Request('https://example.test/api/admin/explore?draftPage=1'))).json();assert.equal(second.drafts.length,2);assert.equal(second.draftHasMore,false);
});
test('edition to draft preserves existing draft until explicit confirmed revision save',async()=>{
 const e=endpoint(),l=lesson();await e.route.POST(e.request({action:'save',lesson:l,revision:0}));await e.route.POST(e.request({action:'publish',lesson:l,revision:1}));
 const edition=await (await e.route.GET(new Request('https://example.test/api/admin/explore?id=google-translate-text&language=en&version=3'))).json();assert.equal(edition.revision,0);
 const current=await (await e.route.GET(new Request('https://example.test/api/admin/explore?id=google-translate-text&language=en'))).json();assert.equal(current.revision,1);
 assert.equal((await e.route.POST(e.request({action:'save',lesson:edition.content,revision:0}))).status,409);
 const updated={...edition.content,guide:{...edition.content.guide,title:'Reviewed next draft'}};assert.equal((await e.route.POST(e.request({action:'save',lesson:updated,revision:current.revision}))).status,200);assert.notEqual(e.db.editions[0].content.guide.title,updated.guide.title);
 const ui=fs.readFileSync('app/admin/explore/lesson-cms.tsx','utf8');assert.ok(ui.includes('Create draft from edition'));assert.ok(ui.includes('A draft already exists.'));assert.ok(ui.includes('setAsk('));assert.ok(!ui.includes('window.confirm'));assert.ok(fs.readFileSync('app/ui/lesson-editor/fields.tsx','utf8').includes('disabled={busy||readOnly}'));
});
test('media publication requires explicit review and existing private objects; preview retains references',async()=>{
 const media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Search field example',attribution:'Original project artwork',reviewed:false};const e=endpoint(),l=lesson();l.guide.steps[0].media=media;
 let exists=true;e.db.storage={from:()=>({list:async()=>({data:exists?[{name:media.key}]:[],error:null})})};
 let response=await e.route.POST(e.request({action:'validate',lesson:l}));assert.equal(response.status,200);assert.equal((await response.json()).preview.steps[0].media.key,media.key);
 assert.equal((await e.route.POST(e.request({action:'save',lesson:l,revision:0}))).status,200);
 assert.equal((await e.route.POST(e.request({action:'publish',lesson:l,revision:1}))).status,400);
 l.guide.steps[0].media={...media,reviewed:true};await e.route.POST(e.request({action:'save',lesson:l,revision:1}));assert.equal((await e.route.POST(e.request({action:'publish',lesson:l,revision:2}))).status,200);
 exists=false;assert.equal((await e.route.POST(e.request({action:'validate',lesson:l}))).status,400);
});
test('published pagination exposes older editions and unreviewed images never reach learner selection',async()=>{
 const e=endpoint();for(let i=0;i<22;i++)e.db.editions.push({lesson_id:'google-translate-text',language:'en',version:i+1,content:lesson()});
 const page=await (await e.route.GET(new Request('https://example.test/api/admin/explore?editionPage=1'))).json();assert.equal(page.editions.length,2);assert.equal(page.editionHasMore,false);
 const old=await (await e.route.GET(new Request('https://example.test/api/admin/explore?id=google-translate-text&language=en&version=1'))).json();assert.equal(old.content.version,2);
 const bad=lesson();bad.guide.steps[0].media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Example',attribution:'Original',reviewed:false};
 const db=database();db.editions.push({lesson_id:bad.id,language:'en',version:3,content:bad});assert.equal(await published.selectPublishedLesson({task:'How do I translate a short text?',device:'unknown',country:'',clarification:''},'en',db),null);
});

test('draft-only library requests never depend on published edition query availability',async()=>{
 const e=endpoint();e.db.drafts.set('existing',{lesson_id:'existing',language:'en',title:'Saved draft',revision:11,updated_at:'2026-11-10T00:00:00Z'});const from=e.db.from.bind(e.db);e.db.from=table=>{assert.equal(table,'explore_lesson_drafts');return from(table);};
 const response=await e.route.GET(new Request('https://example.test/api/admin/explore?library=drafts&draftPage=0'));assert.equal(response.status,200);const data=await response.json();assert.equal(data.drafts[0].title,'Saved draft');assert.equal(data.drafts[0].revision,11);assert.equal(data.editions.length,0);
});

test('optional photo keywords: old JSON unchanged, valid keywords kept through validation and publishing, invalid ones explained', () => {
  const old = cms.validateCmsLesson(lesson());
  assert.equal(old.errors.length, 0, old.errors.join("; ")); assert.ok(old.lesson.guide.steps.every(s => !('photoKeywords' in s)), 'lessons without the field stay as they were');
  const withKeywords = lesson(); withKeywords.guide.steps[0].photoKeywords = ['phone', 'ဖုန်း'];
  const ok = cms.validateCmsLesson(withKeywords);
  assert.equal(ok.errors.length, 0, ok.errors.join("; "));
  assert.deepEqual(JSON.parse(JSON.stringify(ok.lesson.guide.steps[0].photoKeywords)), ['phone', 'ဖုန်း']);
  assert.deepEqual(JSON.parse(JSON.stringify(cms.materializeCmsLesson(ok.lesson).steps[0].photoKeywords)), ['phone', 'ဖုန်း'], 'published lessons carry the keywords');
  for (const bad of [['<b>'], 'router', Array(9).fill('tv'), ['x'.repeat(41)], []]) {
    const value = lesson(); value.guide.steps[1].photoKeywords = bad;
    assert.ok(cms.validateCmsLesson(value).errors.some(e => e.startsWith('Checkpoint 2: use up to 8 photo keywords')), JSON.stringify(bad).slice(0, 40));
  }
});

const selectionInput = task => ({ task, device: 'unknown', country: '', clarification: '' });
function publishedEdition(id, aliases, { topic = 'google-maps', language = 'en', version = 3 } = {}) {
 const content = { ...lesson(), id, topic, language, version, aliases,
  guide: { ...JSON.parse(fs.readFileSync(`content/explore/${topic === 'google-maps' ? 'google-maps-directions' : 'google-translate-text'}.en.v2.json`, 'utf8')), title: `CMS ${id}` } };
 return { lesson_id: id, language, version, content, published_at: new Date().toISOString() };
}
test('all three reported Maps aliases select the exact CMS lesson even when a built-in matches', async () => {
 const db = database();
 const aliases = ['How do I use Google Maps?', "What's a Google Maps?", 'How do I get to somewhere?'];
 db.editions.push(publishedEdition('custom-maps', aliases));
 const before = JSON.stringify(db.editions);
 for (const task of aliases) {
  const selected = await published.selectPublishedLesson(selectionInput(task), 'en', db);
  assert.equal(selected?.provenance.id, 'custom-maps', task);
  assert.equal(selected.provenance.version, 3); assert.equal(selected.provenance.startingPoint, 'beginning');
  assert.equal(selected.guide.title, 'CMS custom-maps');
 }
 assert.equal(JSON.stringify(db.editions), before, 'selection never edits published content');
});

test('Translate exact aliases outrank a same-ID CMS override and built-in routing', async () => {
 const db = database(), task = 'How do I use Google Translate?';
 db.editions.push(publishedEdition('google-translate-text', ['Another translation request'], { topic: 'google-translate', version: 9 }));
 db.editions.push(publishedEdition('z-custom-translate', [task], { topic: 'google-translate', version: 4 }));
 const selected = await published.selectPublishedLesson(selectionInput(`  HOW DO I USE GOOGLE TRANSLATE?\t`), 'en', db);
 assert.equal(selected.provenance.id, 'z-custom-translate'); assert.equal(selected.provenance.version, 4);
 assert.equal(selected.guide.title, 'CMS z-custom-translate');
});

test('a later-page exact CMS alias wins over an earlier same-ID override', async () => {
 const db = database(), task = 'How do I use Google Maps?';
 db.editions.push(publishedEdition('google-maps-directions', ['A different request']));
 for (let i = 0; i < 105; i++) db.editions.push(publishedEdition(`middle-${i}`, [`Unrelated ${i}`]));
 db.editions.push(publishedEdition('z-exact-maps', [task]));
 const selected = await published.selectPublishedLesson(selectionInput(task), 'en', db);
 assert.equal(selected.provenance.id, 'z-exact-maps'); assert.equal(db.calls.length, 2);
});

test('conflicting exact aliases choose ascending lesson ID, then only the latest edition, regardless of insertion order', async () => {
 const task = 'How do I use Google Maps?';
 const editions = [publishedEdition('z-maps', [task], { version: 99 }), publishedEdition('a-maps', [task], { version: 2 }), publishedEdition('a-maps', [task], { version: 3 })];
 for (const rows of [editions, [...editions].reverse()]) {
  const db = database(); db.editions.push(...structuredClone(rows));
  const selected = await published.selectPublishedLesson(selectionInput(task), 'en', db);
  assert.equal(selected.provenance.id, 'a-maps'); assert.equal(selected.provenance.version, 3);
 }
});

test('latest editions cannot revive removed historical aliases or fall back to an older invalidated edition', async () => {
 const task = 'How do I use Google Maps?';
 for (const change of [{ aliases: ['A replacement alias'] }, { reviewDue: '2026-01-01' }, { guide: { kind: 'guide', steps: [] } }]) {
  const db = database(), old = publishedEdition('custom-maps', [task], { version: 1 });
  const latest = publishedEdition('custom-maps', [task], { version: 2 }); Object.assign(latest.content, change);
  db.editions.push(old, latest);
  assert.equal(await published.selectPublishedLesson(selectionInput(task), 'en', db), null);
  assert.equal(registry.selectCuratedLesson(selectionInput(task), 'en').provenance.id, 'google-maps-directions');
 }
});

test('exact aliases retain language, review, structural validity, identity and media-review gates', async () => {
 const task = 'How do I use Google Maps?';
 const unreviewed = { key: '12345678-1234-1234-1234-123456789abc.webp', width: 640, height: 480, alt: 'Example', attribution: 'Original', reviewed: false };
 for (const invalid of [
  row => { row.content.language = 'my'; }, row => { row.content.id = 'different-id'; },
  row => { row.content.reviewDue = '2026-01-01'; }, row => { row.content.guide.steps[0].media = unreviewed; },
  row => { row.content.guide.steps[0].instruction = '<script>unsafe</script>'; },
 ]) {
  const db = database(), row = publishedEdition('custom-maps', [task]); invalid(row); db.editions.push(row);
  assert.equal(await published.selectPublishedLesson(selectionInput(task), 'en', db), null);
 }
 const db = database(); db.editions.push(publishedEdition('custom-maps', [task]));
 assert.equal(await published.selectPublishedLesson(selectionInput(task), 'my', db), null);
 db.editions.push(publishedEdition('custom-maps-my', [task], { language: 'my' }));
 assert.equal((await published.selectPublishedLesson(selectionInput(task), 'my', db)).provenance.id, 'custom-maps-my');
});

test('nonmatching requests keep same-ID CMS overrides, built-in fallbacks and the AI boundary', async () => {
 for (const [task, topic, builtInId] of [['How do I use Google Maps?', 'google-maps', 'google-maps-directions'], ['How do I use Google Translate?', 'google-translate', 'google-translate-text']]) {
  const input = selectionInput(task), db = database();
  db.editions.push(publishedEdition('unrelated-custom', ['An unrelated request'], { topic }));
  assert.equal(await published.selectPublishedLesson(input, 'en', db), null);
  assert.equal(registry.selectCuratedLesson(input, 'en').provenance.id, builtInId);
  db.editions.push(publishedEdition(builtInId, ['Another nonmatching alias'], { topic, version: 8 }));
  const override = await published.selectPublishedLesson(input, 'en', db);
  assert.equal(override.provenance.id, builtInId); assert.equal(override.provenance.version, 8);
 }
 const db = database(); db.editions.push(publishedEdition('custom-maps', ['How do I use Google Maps?']));
 for (const task of ['How do I change Google Maps settings?', 'Help me use my phone', 'How do I use Google Maps? Extra context']) {
  assert.equal(await published.selectPublishedLesson(selectionInput(task), 'en', db), null);
  assert.equal(registry.selectCuratedLesson(selectionInput(task), 'en'), null);
 }
 const offline = { from() { throw new Error('CMS unavailable'); } };
 assert.equal(await published.selectPublishedLesson(selectionInput('How do I use Google Maps?'), 'en', offline), null);
});

test('checkpoint skipping is retained only for the corresponding built-in lesson identity', async () => {
 const task = 'Find directions in Google Maps; I already have Google Maps open';
 const input = selectionInput(task), db = database();
 assert.equal(registry.selectCuratedLesson(input, 'en').provenance.startingPoint, 'app-open');
 db.editions.push(publishedEdition('google-maps-directions', ['Other request']));
 const same = await published.selectPublishedLesson(input, 'en', db);
 assert.equal(same.provenance.startingPoint, 'app-open'); assert.equal(same.guide.steps.length, 8);
 db.editions.push(publishedEdition('custom-maps', [task]));
 const custom = await published.selectPublishedLesson(input, 'en', db);
 assert.equal(custom.provenance.startingPoint, 'beginning'); assert.equal(custom.guide.steps.length, 9);
});
test('an order lesson that says "try again" names the checkpoints to reword',()=>{
 const l=lesson();l.topic='other';l.guide.title='Order food from Uber Eats';
 l.guide.steps[1].checkpoint.noInstruction='Please contact your caregiver or try again from step one.';
 l.guide.steps[3].checkpoint.noInstruction='Retry by going back to the home page.';
 const {lesson:ok,errors}=cms.validateCmsLesson(l);assert.equal(ok,undefined);
 assert.equal(errors.length,1);assert.match(errors[0],/^Checkpoints 2, 4: /);assert.match(errors[0],/try again/);assert.match(errors[0],/ask your caregiver/i);
 l.guide.steps[1].checkpoint.noInstruction='Go back to checkpoint 1, or ask your caregiver for help.';
 l.guide.steps[3].checkpoint.noInstruction='Go back to the home page and look again.';
 assert.ok(cms.validateCmsLesson(l).lesson);
});
