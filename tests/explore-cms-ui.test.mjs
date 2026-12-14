import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import * as jsx from 'react/jsx-runtime';import {renderToStaticMarkup} from 'react-dom/server';
import {uiDeps} from './helpers/ui-fakes.mjs';import {astryxModule,nodes as walk,textOf} from './helpers/astryx-fakes.mjs';
function load(file,deps={},extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:n=>deps[n]??uiDeps[n]??astryxModule(n),Buffer,Date,TextEncoder,Response,Request,URL,AbortController,...extra});return exports;}
const format=load('lib/explore-cms-format.ts'),editor=load('lib/explore-cms-editor.ts',{'./lesson-photo-match':load('lib/lesson-photo-match.ts')});
const sharedFields=load('app/ui/lesson-editor/fields.tsx',{'react/jsx-runtime':jsx,'@/lib/explore-cms-format':format,'@/lib/explore-cms-editor':editor,'@/app/admin/explore/photo-keywords-field':{default:'photo-keywords-field'}}).default;
const fields = Object.assign(sharedFields,{__astryxFake:'LessonEditorFields'});
const example=()=>({id:'sample-lesson',topic:'google-translate',language:'en',aliases:['My original question'],reviewDue:'2027-02-09',guide:JSON.parse(fs.readFileSync('content/explore/google-translate-text.en.v2.json','utf8'))});
const nodes=walk;
const isFake=(n,name)=>n.type?.__astryxFake===name;
const dialogOf=tree=>tree.find(n=>isFake(n,'AlertDialog')&&n.props.isOpen);
const checkpointCards=tree=>tree.filter(n=>isFake(n,'Card')&&/^Checkpoint \d+/.test(textOf(n)));
const button=(tree,label)=>tree.find(n=>n.type==='button'&&n.props.children===label);
const field=(tree,label)=>nodes(tree.find(n=>n.type==='label'&&[n.props.children].flat()[0]===label)).find(n=>['input','textarea','select'].includes(n.type));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function screen(mode='create',options={}){
 const values=[],effects=[],pending=[],timers=new Map(),calls=[];let cursor=0,sequence=0;
 const react={useState(initial){const i=cursor++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return [values[i],next=>{values[i]=typeof next==='function'?next(values[i]):next;}];},useRef(initial){const i=cursor++;return values[i]??={current:initial};},useEffect(fn,deps){const i=cursor++;if(!effects[i]||deps.some((v,j)=>!Object.is(v,effects[i].deps[j]))){effects[i]?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=fn();});}}};
 const fetch=async(url,init)=>{calls.push({url,init,body:init?.body&&typeof init.body==='string'?JSON.parse(init.body):null});if(options.fetch)return options.fetch(url,init);
 if(init?.method==='POST'){const body=JSON.parse(init.body);return Response.json(body.action==='validate'?{lesson:body.lesson,preview:{...body.lesson.guide,sources:[]}}:body.action==='save'?{revision:8}:{version:4});}
 if(String(url).includes('?id='))return Response.json({content:example(),revision:String(url).includes('&version=')?0:7});
 return Response.json({drafts:options.drafts??[],editions:options.editions??[],visuals:[],draftHasMore:false,editionHasMore:false});};
 const Component=load('app/admin/explore/lesson-cms.tsx',{'./public-edition-control':{default:'public-edition-control'},react,'react/jsx-runtime':jsx,'next/link':{default:'a'},'@/lib/explore-cms-format':format,'@/lib/explore-cms-editor':editor,'@/app/assistant/explore-adaptive':{default:'lesson-preview'},'@/app/ui/lesson-editor/fields':{default:fields}},{fetch,crypto:{randomUUID:()=>`00000000-0000-0000-0000-${String(++sequence).padStart(12,'0')}`},window:{addEventListener(){},removeEventListener(){}},setTimeout:fn=>{const id=++sequence;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),structuredClone}).default;
 return {calls,render(){cursor=0;const tree=nodes(Component({mode}));pending.splice(0).forEach(f=>f());return tree;},async settle(){await tick();return this.render();},async import(lesson=example()){const tree=this.render();await tree.find(n=>n.type==='input'&&n.props.hidden).props.onChange({target:{files:[{name:'lesson.json',size:100,text:async()=>JSON.stringify(lesson)}],value:''}});await tick();return this.render();},async automaticValidation(){for(const f of timers.values())f();timers.clear();await tick();return this.render();}};
}
test('Explore administration lists its CMS actions and Course Library under the protected layout',async()=>{
 const Home=load('app/admin/explore/page.tsx',{'react/jsx-runtime':jsx,'next/link':{default:'a'},'./caregiver-public-list':{default:'caregiver-public-list'}}).default;const tree=nodes(Home());assert.deepEqual(tree.filter(n=>n.type==='a'&&String(n.props.href).startsWith('/admin/explore/')).map(n=>n.props.children),['Create Lessons','Edit Lessons','Review Drafts','Course Library']);assert.equal(tree.some(n=>n.type==='form'||n.type==='input'),false);
 for(const allowed of [false,true]){const Layout=load('app/admin/layout.tsx',{'react/jsx-runtime':jsx,'next/link':{default:'a'},'@/lib/explore-admin':{resolveExploreAdmin:async()=>allowed?{}:null},'./admin-nav':{default:()=>null}}).default;const html=renderToStaticMarkup(await Layout({children:'PRIVATE EDITOR'}));assert.equal(html.includes('PRIVATE EDITOR'),allowed);}
 for(const route of ['create','edit','drafts'])assert.ok(fs.existsSync(`app/admin/explore/${route}/page.tsx`));
});
test('Create starts with only Manual Setup and Import; manual IDs stay hidden and stable through edits and saves',async()=>{
 const v=screen();let tree=v.render();assert.deepEqual(tree.filter(n=>n.type==='button').map(n=>n.props.children),['Manual Setup','Import Lesson (JSON)']);assert.equal(tree.some(n=>n.type==='form'),false);
 button(tree,'Manual Setup').props.onClick();tree=v.render();field(tree,'Lesson Title').props.onChange({target:{value:'Practise using an app'}});tree=v.render();field(tree,'Question').props.onChange({target:{value:'Can you see the practice question?'}});tree=v.render();field(tree,'If Yes').props.onChange({target:{value:'Read the explanation, then choose Okay.'}});tree=v.render();field(tree,'If No').props.onChange({target:{value:'Look above the answer buttons for the question.'}});tree=v.render();
 tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});tree=await v.settle();const saved=v.calls.find(c=>c.body?.action==='save').body;assert.ok(saved.lesson.id.startsWith('lesson-'));assert.equal(saved.lesson.aliases[0],'Practise using an app');assert.equal(tree.some(n=>n.type==='input'&&n.props.value===saved.lesson.id),false);
 field(tree,'Lesson Title').props.onChange({target:{value:'An improved title'}});tree=v.render();tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await v.settle();const savedAgain=v.calls.filter(c=>c.body?.action==='save').at(-1).body;assert.equal(savedAgain.lesson.id,saved.lesson.id);assert.equal(savedAgain.lesson.aliases[0],'Practise using an app');
});
test('JSON import populates supported fields, preserves matching metadata and exposes only three editor primary actions',async()=>{
 const v=screen(),lesson=example();lesson.guide.notice='Keep this note';lesson.guide.steps[0].media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Practice image',attribution:'Original project artwork',reviewed:true};let tree=await v.import(lesson);
 assert.equal(field(tree,'Lesson Title').props.value,lesson.guide.title);assert.equal(field(tree,'Questions that open this lesson').props.value,lesson.aliases[0]);assert.equal(field(tree,'Describe the image').props.value,'Practice image');assert.equal(field(tree,'Category').props.value,lesson.topic);assert.equal(tree.find(n=>isFake(n,'Collapsible')&&n.props.isOpen!==undefined).props.isOpen,false,'Advanced starts closed');
 for(const label of ['Save Draft','Preview','Publish'])assert.ok(button(tree,label),label+' is offered');assert.ok(button(tree,'Publish').props.disabled);
 tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await v.settle();const saved=v.calls.find(c=>c.body?.action==='save').body.lesson;assert.equal(saved.id,lesson.id);assert.deepEqual(saved.guide.steps[0].sourceIds,lesson.guide.steps[0].sourceIds);assert.equal(saved.guide.steps[0].media.key,lesson.guide.steps[0].media.key);
});
test('checkpoint cards insert immediately after the selected card and keep completion and ordering coherent',async()=>{
 const v=screen();let tree=await v.import();const cards=checkpointCards(tree);const first=nodes(cards[0]);assert.deepEqual(first.filter(n=>n.type==='button').slice(-2).map(n=>n.props.children),['Add Checkpoint','Remove Checkpoint']);button(first,'Add Checkpoint').props.onClick();tree=v.render();const next=checkpointCards(tree);assert.equal(next.length,7);assert.equal(field(nodes(next[1]),'Question').props.value,'');assert.equal(field(nodes(next[2]),'Question').props.value,example().guide.steps[1].heading);
 const original=example().guide.steps;const inserted=editor.insertCmsCheckpoint(original,0);assert.equal(inserted[1].heading,'');assert.equal(original.length,6);assert.ok(inserted.every((s,i)=>s.checkpoint.completion===(i===inserted.length-1)));
});
test('validation runs automatically and missing answers have accessible inline errors',async()=>{
 const v=screen();let tree=await v.import();tree=await v.automaticValidation();assert.ok(v.calls.filter(c=>c.body?.action==='validate').length>=2);
 field(tree,'If No').props.onChange({target:{value:''}});tree=v.render();tree.find(n=>n.type==='form').props.onBlur();tree=v.render();assert.equal(field(tree,'If No').props['aria-invalid'],true);const shown=tree.find(n=>isFake(n,'TextArea')&&n.props.label==='If No').props.status;assert.equal(shown.type,'error');assert.ok(String(shown.message).includes('No'),'the error names the missing answer');
 tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await v.settle();assert.equal(v.calls.some(c=>c.body?.action==='save'),false);
});
test('publishing does not bypass image review and preview continues to use the isolated viewer',async()=>{
 const lesson=example();lesson.guide.steps[0].media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Image description',attribution:'Original artwork',reviewed:false};const v=screen();let tree=await v.import(lesson);tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});tree=await v.settle();button(tree,'Publish').props.onClick();tree=await v.settle();assert.equal(v.calls.some(c=>c.body?.action==='publish'),false);assert.ok(tree.some(n=>isFake(n,'CheckboxInput')&&n.props.status?.type==='error'),'the review checkbox shows an error');
 button(tree,'Preview').props.onClick();tree=await v.settle();const viewer=tree.find(n=>n.type==='lesson-preview');assert.equal(viewer.props.preview,true);assert.equal(viewer.props.scope,'admin-preview');assert.equal(viewer.props.lesson.steps[0].media.key,lesson.guide.steps[0].media.key);
});
test('edition review is read-only and replacement cancellation preserves the existing draft',async()=>{
 const row={lesson_id:'sample-lesson',language:'en',title:'Existing lesson',topic:'google-translate',version:3};const v=screen('edit',{editions:[row]});v.render();let tree=await v.settle();button(tree,'Review edition').props.onClick();tree=await v.settle();assert.ok(tree.find(n=>n.type==='fieldset').props.disabled);await button(tree,'Create draft from edition').props.onClick();tree=await v.settle();assert.ok(dialogOf(tree),'replacing an existing draft asks first');assert.ok(tree.find(n=>n.type==='fieldset').props.disabled);assert.equal(v.calls.some(c=>c.body?.action==='save'),false);dialogOf(tree).props.onOpenChange(false);tree=await v.settle();assert.ok(tree.find(n=>n.type==='fieldset').props.disabled);
 await button(tree,'Create draft from edition').props.onClick();tree=await v.settle();dialogOf(tree).props.onAction();tree=await v.settle();assert.equal(tree.find(n=>n.type==='fieldset').props.disabled,false);tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await v.settle();assert.equal(v.calls.find(c=>c.body?.action==='save').body.revision,7);
});
test('draft list separates editing, preview and confirmed revision-bound deletion',async()=>{
 const row={lesson_id:'sample-lesson',language:'en',title:'Saved lesson',topic:'google-translate',revision:7};const v=screen('drafts',{drafts:[row]});v.render();let tree=await v.settle();assert.ok(button(tree,'Continue Editing'));assert.ok(button(tree,'Preview'));await button(tree,'Delete Draft').props.onClick();tree=await v.settle();assert.ok(dialogOf(tree),'deleting asks first');assert.equal(v.calls.some(c=>c.body?.action==='delete'),false);dialogOf(tree).props.onOpenChange(false);tree=await v.settle();assert.equal(v.calls.some(c=>c.body?.action==='delete'),false);await button(tree,'Delete Draft').props.onClick();tree=await v.settle();dialogOf(tree).props.onAction();await v.settle();assert.equal(v.calls.find(c=>c.body?.action==='delete').body.revision,7);
});
test('search finds published editions beyond the current page using existing paginated API',async()=>{
 const v=screen('edit',{fetch:async(url)=>{const page=Number(new URL(url,'https://test').searchParams.get('editionPage'));return Response.json({editions:[{lesson_id:`lesson-${page}`,language:'en',title:page===1?'Hidden target':'Another lesson',topic:'google-translate',version:1}],drafts:[],visuals:[],editionHasMore:page===0,draftHasMore:false});}});v.render();let tree=await v.settle();field(tree,'Search lessons').props.onChange({target:{value:'Hidden target'}});v.render();tree=await v.settle();assert.ok(tree.some(n=>n.type==='h2'&&n.props.children==='Hidden target'));assert.ok(v.calls.some(c=>c.url.includes('editionPage=1')));
});

test('existing drafts render with last-modified dates, and failed loading has a working retry',async()=>{
 const row={lesson_id:'sample-lesson',language:'en',title:'An existing saved draft',topic:'google-translate',revision:7,updated_at:'2026-11-10T10:30:00Z'};let failed=true;
 const v=screen('drafts',{fetch:async url=>{assert.ok(url.includes('library=drafts'));return failed?Response.json({error:'Please try again.'},{status:503}):Response.json({drafts:[row],editions:[],visuals:[],draftHasMore:false,editionHasMore:false});}});
 v.render();let tree=await v.settle();assert.ok(button(tree,'Retry loading lessons'));assert.equal(button(tree,'Continue Editing'),undefined);failed=false;button(tree,'Retry loading lessons').props.onClick();v.render();tree=await v.settle();assert.ok(tree.some(n=>n.type==='h2'&&n.props.children===row.title));assert.ok(tree.some(n=>n.type==='p'&&[n.props.children].flat().join('').includes('Nov 10, 2026')));assert.ok(button(tree,'Continue Editing'));assert.ok(button(tree,'Preview'));assert.ok(button(tree,'Delete Draft'));
});
test('Review Drafts navigation resolves to the actual App Router draft page',async()=>{
 const Home=load('app/admin/explore/page.tsx',{'react/jsx-runtime':jsx,'next/link':{default:'a'},'./caregiver-public-list':{default:'caregiver-public-list'}}).default;const link=nodes(Home()).find(n=>n.type==='a'&&n.props.children==='Review Drafts');assert.equal(link.props.href,'/admin/explore/drafts');const file=`app${link.props.href}/page.tsx`;assert.ok(fs.existsSync(file),`Missing route for ${link.props.href}`);const Page=load(file,{'react/jsx-runtime':jsx,'../lesson-cms':{default:'lesson-editor'},'@/lib/app-settings':{getAppSettings:async()=>({voice:{enabled:false}})}}).default;const route=await Page();assert.equal(route.type,'lesson-editor');assert.equal(route.props.mode,'drafts');assert.equal(route.props.voiceEnabled,false,'the preview follows settings.voice.enabled');
});
test('all admin routes share the Astryx admin frame and content column; every CMS route exists',async()=>{
 // The old CSS-contract tests (container width, padding, 48px controls, three-column grid) were replaced by
 // the Astryx AppShell/Layout: its widths and 44px controls come from the theme and are checked in the browser audit.
 const frame=fs.readFileSync('app/admin/admin-page.tsx','utf8');assert.ok(frame.includes('contentWidth={1100}'));
 for(const route of ['create','edit','drafts'])assert.ok(fs.existsSync(`app/admin/explore/${route}/page.tsx`));assert.ok(fs.existsSync('app/admin/users/page.tsx'));assert.ok(fs.existsSync('app/admin/settings/page.tsx'));
 assert.equal(fs.existsSync('app/admin/admin.css'),false);assert.equal(fs.existsSync('app/admin/explore/lesson-cms.css'),false);
});
test('admin layout wraps short and long content in one Astryx shell, and shows nothing private when access is denied',async()=>{
 for(const allowed of [false,true])for(const content of ['Short page','Long form '.repeat(300)]){
  const Layout=load('app/admin/layout.tsx',{'react/jsx-runtime':jsx,'@/lib/explore-admin':{resolveExploreAdmin:async()=>allowed?{user:{email:'admin@example.invalid'}}:null},'./admin-nav':{default:()=>'ADMIN NAVIGATION'}}).default;
  const markup=renderToStaticMarkup(await Layout({children:content}));
  assert.equal(markup.includes(content),allowed);assert.equal(markup.includes('ADMIN NAVIGATION'),allowed);
  assert.equal(markup.includes('Administrator access required'),!allowed);if(!allowed){assert.ok(markup.includes('/dashboard'));assert.ok(markup.includes('/login?next=%2Fadmin'));}
 }
});
test('caregiver dashboard and administration share one explicit light, Astryx-themed surface without changing parent routes',()=>{
 const css=fs.readFileSync('app/globals.css','utf8');
 // Light-only design: a dark system setting must not darken the page behind white cards (unreadable text).
 assert.doesNotMatch(css,/prefers-color-scheme:\s*dark/);assert.match(css.match(/:root\s*\{([^}]+)\}/)[1],/color-scheme:\s*light/);
 assert.doesNotMatch(css,/light-app-shell/,'the legacy wrapper is gone');
 const Layout=load('app/dashboard/layout.tsx',{'react/jsx-runtime':jsx}).default;for(const child of ['Short dashboard','Long caregiver form '.repeat(200)])assert.equal(renderToStaticMarkup(Layout({children:child})),child);
 const visit=directory=>fs.readdirSync(directory,{withFileTypes:true}).forEach(entry=>{const file=`${directory}/${entry.name}`;if(entry.isDirectory())visit(file);else if(/\.tsx$/.test(file))assert.equal(fs.readFileSync(file,'utf8').includes('light-app-shell'),false,file);});visit('app');
 // The Astryx theme supplies the page colours and the provider sits at the app root.
 const root=fs.readFileSync('app/layout.tsx','utf8');assert.ok(root.includes('Providers'));assert.ok(fs.readFileSync('app/providers.tsx','utf8').includes('mode={themeModes[defaultThemeSlug]'));
});

test('AI steps naming exact controls without a help page are flagged for caregiver review, not rejected', () => {
 const step=(text,sourceIds=[])=>({...editor.emptyCheckpoint(),heading:'Is it open?',instruction:text,checkpoint:{version:1,noInstruction:'Ask for help.',completion:false},sourceIds});
 assert.deepEqual(JSON.parse(JSON.stringify(editor.unverifiedControlSteps([step('Open the app.'),step('Tap “Camera”.'),step('Tap “Camera”.',['google-help']),step('Settings › Privacy')]))),[2,4]);
});
