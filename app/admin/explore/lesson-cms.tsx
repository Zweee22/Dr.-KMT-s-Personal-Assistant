'use client';
import PublicEditionControl from "./public-edition-control";
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft } from 'lucide-react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { DateInput } from '@astryxdesign/core/DateInput';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { Pagination } from '@astryxdesign/core/Pagination';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import { VStack } from '@astryxdesign/core/VStack';
import AdminPage from '../admin-page';
// The lesson preview hosts the parent-facing AdaptiveExplore, which still uses its own stylesheet (until M6).
import '@/app/assistant/parent-chat.css';
import { normalizeCmsSteps, moveCmsCheckpoint, decodeCmsImport } from '@/lib/explore-cms-format';
import { categoryLabels, cmsEditorErrors, insertCmsCheckpoint, newCmsLesson } from '@/lib/explore-cms-editor';
import AdaptiveExplore from '@/app/assistant/explore-adaptive';
import PhotoKeywordsField from './photo-keywords-field';
import type { CmsLesson } from '@/lib/explore-cms';
import type { GuideStep, LessonMedia, ExploreResult } from '@/lib/explore';
import type { SaveEnvelope } from '@/lib/explore-saved';
import type { VisualAction, VisualApplication, VisualIntent } from '@/lib/explore-visuals';

type Mode='create'|'edit'|'drafts';
type Row={lesson_id:string;language:'en'|'my';title:string;topic:CmsLesson['topic'];revision?:number;version?:number;updated_at?:string};
type Visual={id:string;label:string;application:VisualApplication|'any';action:VisualAction;intent:VisualIntent};
type Preview={guide:ExploreResult;envelope:SaveEnvelope};
type Validation={errors?:string[];error?:string;warnings?:string[];lesson?:CmsLesson;preview?:ExploreResult;revision?:number};
const newId=()=>`lesson-${crypto.randomUUID()}`;
const headings={create:'Create Lessons',edit:'Edit Lessons',drafts:'Review Drafts'};
function readableError(data:Validation){
 const text=[...(data.errors??[]),data.error??''].join(' ');
 if(/draft changed|already exists|save this draft|reload|latest draft/i.test(text))return 'This lesson has changed. Return to the list and reopen it before saving or publishing.';
 if(/review each uploaded image/i.test(text))return 'Review each image before publishing.';
 if(/image.*unavailable|storage/i.test(text))return 'An image could not be opened. Check the image on each checkpoint or upload it again.';
 if(/alias conflict|publish failed/i.test(text))return 'Could not publish. Check that your lesson questions do not already open another lesson, then reopen the latest draft.';
 if(/instructional|safeguards|safety/i.test(text))return 'Check the teaching sequence and safety guidance before continuing. For payments or bookings, separate review, authorization and checking the result.';
 if(/administrator|origin/i.test(text))return 'Your access could not be confirmed. Sign in again with an approved administrator account.';
 return 'Check the title, questions, both explanations and image details. The lesson could not be validated.';
}
async function request(body:object):Promise<Validation>{
 const response=await fetch('/api/admin/explore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json();if(!response.ok)throw Error(readableError(data));return data;
}
export default function LessonCms({mode}:{mode:Mode}) {
 const [lesson,setLesson]=useState<CmsLesson|null>(null),[revision,setRevision]=useState(0);
 const [readOnly,setReadOnly]=useState(false),[edition,setEdition]=useState<number|null>(null),[dirty,setDirty]=useState(false),[autoQuestions,setAutoQuestions]=useState(false);
 const [rows,setRows]=useState<Row[]>([]),[visuals,setVisuals]=useState<Visual[]>([]),[page,setPage]=useState(0),[search,setSearch]=useState(''),[more,setMore]=useState(false),[refresh,setRefresh]=useState(0);
 const [listError,setListError]=useState(false);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[serverError,setServerError]=useState(''),[showErrors,setShowErrors]=useState(false),[advanced,setAdvanced]=useState(false);
 const [warnings,setWarnings]=useState<string[]>([]);
 const [validation,setValidation]=useState<'idle'|'checking'|'valid'|'invalid'>('idle');
 const [preview,setPreview]=useState<Preview|null>(null),[publishErrors,setPublishErrors]=useState<Record<string,string>>({});
 const [ask,setAsk]=useState<{title:string;description:string;actionLabel:string;run:()=>void}|null>(null),[device,setDevice]=useState<'phone'|'tablet'>('phone');
 const importInput=useRef<HTMLInputElement>(null),editorHeading=useRef<HTMLHeadingElement>(null),previewHeading=useRef<HTMLHeadingElement>(null);
 const localErrors=lesson?cmsEditorErrors(lesson):{};
 const errors={...(showErrors?localErrors:{}),...publishErrors};
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  async function load(){setLoading(true);setListError(false);try{
   const collected:Row[]=[];let hasMore=false;
   for(let cursor=search?0:page;;cursor++){
    const response=await fetch(`/api/admin/explore?library=${mode==='drafts'?'drafts':'editions'}&${mode==='drafts'?'draftPage':'editionPage'}=${cursor}`,{cache:'no-store',signal:controller.signal});
    const data=await response.json();if(!response.ok)throw Error('The lesson list could not be loaded. Please try again.');
    if(active)setVisuals(data.visuals);if(mode==='create')break;
    collected.push(...(mode==='drafts'?data.drafts:data.editions));hasMore=mode==='drafts'?data.draftHasMore:data.editionHasMore;
    if(!search||!hasMore)break;
   }
   const matching=search?collected.filter(r=>`${r.title} ${categoryLabels[r.topic]} ${r.language==='en'?'English':'Burmese'}`.toLowerCase().includes(search.toLowerCase().trim())):collected;
   if(active){setRows(search?matching.slice(page*20,page*20+20):matching);setMore(search?matching.length>(page+1)*20:hasMore);}
  }catch(e){if(active){setListError(true);setMessage(e instanceof Error?e.message:'Unable to load lessons.');}}finally{if(active)setLoading(false);}}
  void load();return()=>{active=false;controller.abort();};
 },[mode,page,search,refresh]);
 useEffect(()=>{
  if(!lesson||readOnly||Object.keys(cmsEditorErrors(lesson)).length)return;
  const controller=new AbortController();let active=true;
  const timer=setTimeout(()=>{setValidation('checking');void fetch('/api/admin/explore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'validate',lesson}),signal:controller.signal}).then(async response=>{const data=await response.json();if(active){setValidation(response.ok?'valid':'invalid');setServerError(response.ok?'':readableError(data));setWarnings(data.warnings??[]);}}).catch(()=>{if(active){setValidation('invalid');setServerError('Unable to check the lesson. Please try Preview again.');}});},650);
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[lesson,readOnly]);
 useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const editingId=lesson?.id;
 useEffect(()=>{if(editingId)editorHeading.current?.focus();},[editingId,readOnly]);
 useEffect(()=>{if(preview)previewHeading.current?.focus();},[preview]);
 function open(next:CmsLesson,rev=0,review=false,version:number|null=null){setLesson(next);setRevision(rev);setReadOnly(review);setEdition(version);setDirty(false);setAutoQuestions(false);setPreview(null);setShowErrors(false);setPublishErrors({});setMessage('');setServerError('');setWarnings([]);setValidation('idle');setAdvanced(false);}
 function change(next:CmsLesson){setLesson(next);setDirty(true);setPreview(null);setValidation('idle');setServerError('');setWarnings([]);setPublishErrors({});}
 function steps(next:GuideStep[]){if(lesson)change({...lesson,guide:{...lesson.guide,steps:normalizeCmsSteps(next)}});}
 function editStep(index:number,key:'heading'|'instruction'|'safetyNote'|'noInstruction',value:string){if(lesson)steps(lesson.guide.steps.map((s,i)=>i!==index?s:key==='noInstruction'?{...s,checkpoint:{...s.checkpoint!,noInstruction:value}}:{...s,[key]:value}));}
 function editMedia(index:number,patch:Partial<LessonMedia>){if(lesson)steps(lesson.guide.steps.map((s,i)=>i===index&&s.media?{...s,media:{...s.media,...patch}}:s));}
 function leave(confirmed=false){if(dirty&&!confirmed){setAsk({title:'Leave without saving?',description:'Leave without saving your changes?',actionLabel:'Leave',run:()=>leave(true)});return;}setLesson(null);setPreview(null);setDirty(false);setMessage('');setRefresh(n=>n+1);}
 async function loadRow(row:Row){
  const response=await fetch(`/api/admin/explore?id=${encodeURIComponent(row.lesson_id)}&language=${row.language}${row.version?`&version=${row.version}`:''}`,{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error('This lesson could not be opened. Refresh the list and try again.');return data;
 }
 async function openRow(row:Row,asPreview=false){setBusy(true);setMessage('');try{const data=await loadRow(row);open(data.content,data.revision,!!row.version||asPreview,row.version??null);if(asPreview){const result=await request({action:'validate',lesson:data.content});showPreview(result,data.content);}}catch(e){setMessage(e instanceof Error?e.message:'Unable to open lesson.');}finally{setBusy(false);}}
 function showPreview(data:Validation,current:CmsLesson){if(data.preview)setPreview({guide:data.preview,envelope:{snapshot:{version:1,id:crypto.randomUUID(),language:current.language,generatedAt:new Date().toISOString(),device:'unknown',guide:data.preview},signature:'preview-only'}});}
 async function operation(action:'save'|'validate'|'publish',confirmed=false){
  if(!lesson)return;const found=cmsEditorErrors(lesson,action==='publish');setShowErrors(true);setPublishErrors(found);
  if(Object.keys(found).length){if(found.aliases||found.reviewDue||found.notice)setAdvanced(true);setMessage('Please check the highlighted fields.');return;}
  if(action==='publish'&&(dirty||!revision)){setMessage('Save your draft before publishing.');return;}
  if(action==='publish'&&!confirmed){setAsk({title:'Publish this lesson?',description:'Publish this lesson? Readers will see this edition. Previously saved lessons will stay unchanged.',actionLabel:'Publish',run:()=>void operation('publish',true)});return;}
  setBusy(true);setMessage('');setServerError('');try{
   const checked=await request({action:'validate',lesson});setWarnings(checked.warnings??[]);
   if(action==='validate'){showPreview(checked,lesson);setMessage('Preview ready. Nothing has been saved or published.');}
   else{const data=await request({action,lesson,revision});if(action==='save'){setRevision(data.revision!);setDirty(false);setAutoQuestions(false);setMessage('Draft saved. You can return to it in Review Drafts.');}else setMessage('Lesson published. Previously saved lessons are unchanged.');setRefresh(n=>n+1);}
   setValidation('valid');
  }catch(e){setServerError(e instanceof Error?e.message:'Unable to check the lesson.');setValidation('invalid');}finally{setBusy(false);}
 }
 async function draftFromEdition(confirmed=false){if(!lesson)return;setBusy(true);try{
  const response=await fetch(`/api/admin/explore?id=${encodeURIComponent(lesson.id)}&language=${lesson.language}`,{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error('Unable to open the current draft.');
  if(data.revision>0&&!confirmed){setAsk({title:'Replace the existing draft?',description:'A draft already exists. Replace its contents with this edition? It stays unchanged until you choose Save Draft.',actionLabel:'Replace draft',run:()=>void draftFromEdition(true)});return;}
  open(structuredClone(lesson),data.revision??0);setDirty(true);setMessage('Your editable copy is ready. Choose Save Draft to keep it.');
 }catch(e){setMessage(e instanceof Error?e.message:'Unable to create a draft.');}finally{setBusy(false);}}
 async function deleteDraft(row:Row,confirmed=false){if(!confirmed){setAsk({title:'Delete this draft?',description:`Delete the draft “${row.title}”? Published lessons and images will stay unchanged.`,actionLabel:'Delete draft',run:()=>void deleteDraft(row,true)});return;}setBusy(true);try{const data=await loadRow(row);if(data.revision!==row.revision)throw Error('This draft has changed. Refresh the list before deleting.');await request({action:'delete',lesson:data.content,revision:row.revision});setMessage('Draft deleted. Published lessons and images are unchanged.');setRefresh(n=>n+1);}catch(e){setMessage(e instanceof Error?e.message:'Unable to delete draft.');}finally{setBusy(false);}}
 async function importFile(file:File){setBusy(true);setMessage('');try{
  if(file.size>262144||!file.name.toLowerCase().endsWith('.json'))throw Error('Choose a complete JSON lesson file up to 256 KiB.');
  const next=decodeCmsImport(await file.text(),newCmsLesson(newId()));if(next.id==='imported-lesson'||!next.id){next.id=newId();if(!next.aliases.length)next.aliases=[next.guide.title];}
  const result=await request({action:'validate',lesson:next});open(result.lesson!);setDirty(true);setMessage('Lesson imported. Check its contents, then save your draft.');
 }catch(e){setMessage(e instanceof Error&&e.message.startsWith('Choose ')?e.message:'The lesson could not be imported. Use a complete lesson JSON file with a title, questions, both explanations and valid image references.');}finally{setBusy(false);}}
 async function uploadImage(index:number,file:File){if(!lesson)return;setBusy(true);try{
  if(file.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose PNG, JPEG or WebP up to 5 MiB.');
  const response=await fetch('/api/admin/explore/media',{method:'POST',headers:{'Content-Type':file.type},body:file});const data=await response.json();if(!response.ok)throw Error('This image could not be uploaded. Check its format and size, then try again.');steps(lesson.guide.steps.map((s,i)=>i===index?{...s,media:data.media}:s));setMessage('Image added. Describe it and review it before publishing.');
 }catch(e){const text=e instanceof Error?e.message:'Unable to add image.';setMessage('Please check the image on this checkpoint.');setPublishErrors(previous=>({...previous,[`${index}.upload`]:text}));}finally{setBusy(false);}}
const status=(key:string)=>errors[key]?{type:'error' as const,message:errors[key]}:undefined;
 const dialog=<AlertDialog isOpen={ask!==null} onOpenChange={open=>{if(!open)setAsk(null);}} title={ask?.title??''} description={ask?.description??''} actionLabel={ask?.actionLabel??'Confirm'} actionVariant={ask?.actionLabel==='Publish'?'primary':'destructive'} onAction={()=>{const next=ask;setAsk(null);next?.run();}}/>;
 const notifications=<VStack gap={2}>{message&&<Text role="status" color="secondary">{message}</Text>}{serverError&&<Banner role="alert" status="error" title={serverError} collapsible={false}/>}</VStack>;
 const back=(label:string,onClick?:()=>void,href?:string)=><HStack><Button variant="ghost" icon={<Icon icon={ChevronLeft}/>} label={label} {...(href?{href}:{onClick,isDisabled:busy})}/></HStack>;
 if(!lesson)return <AdminPage><VStack gap={5}>
  {back('Explore lessons',undefined,'/admin/explore')}<Heading level={1}>{headings[mode]}</Heading>
  {mode==='create'?<><HStack gap={3} wrap="wrap"><Button size="lg" isDisabled={busy} onClick={()=>{open(newCmsLesson(newId()));setAutoQuestions(true);}} label="Manual Setup"/><Button size="lg" isDisabled={busy} onClick={()=>importInput.current?.click()} label="Import Lesson (JSON)"/></HStack>{/* Opened by Import Lesson (JSON). */}<input ref={importInput} hidden type="file" accept=".json,application/json" aria-label="Choose a lesson JSON file" onChange={e=>{const file=e.target.files?.[0];if(file)void importFile(file);e.target.value='';}}/></>:<>
   <TextInput label="Search lessons" type="search" startIcon="search" placeholder="Search by title, category or language" value={search} onChange={value=>{setSearch(value);setPage(0);}}/>
   {loading?<VStack gap={2}><Text role="status" color="secondary">Loading lessons…</Text><Skeleton height={120}/></VStack>:listError?<HStack><Button isDisabled={busy} onClick={()=>{setMessage('');setRefresh(n=>n+1);}} label="Retry loading lessons"/></HStack>:<>
   {rows.length>0&&<List hasDividers edge="flush">{rows.map(row=><ListItem key={`${row.lesson_id}-${row.language}-${row.version??'draft'}`} align="start" label={<Heading level={4} accessibilityLevel={2}>{row.title}</Heading>} description={<VStack gap={2}>
    <Text color="secondary">{categoryLabels[row.topic]} · {row.language==='en'?'English':'Burmese'}{row.version?` · Edition ${row.version}`:''}</Text>
    {mode==='drafts'&&<Text as="p" type="supporting" color="secondary">Last modified: {row.updated_at&&Number.isFinite(Date.parse(row.updated_at))?new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(row.updated_at)):'Not available'}</Text>}
    <HStack gap={2} wrap="wrap">{mode==='drafts'?<><Button isDisabled={busy} onClick={()=>void openRow(row)} label="Continue Editing"/><Button isDisabled={busy} onClick={()=>void openRow(row,true)} label="Preview"/><Button variant="destructive" isDisabled={busy} onClick={()=>void deleteDraft(row)} label="Delete Draft"/></>:<Button isDisabled={busy} onClick={()=>void openRow(row)} label="Review edition"/>}</HStack>
   </VStack>}/>)}</List>}
   {!rows.length&&<EmptyState title={search?'No matching lessons.':'No lessons here yet.'} isCompact/>}
   <Pagination label="Lesson pages" variant="compact" page={page+1} hasMore={more} isDisabled={busy} onChange={next=>setPage(next-1)}/></>}
  </>}{notifications}{dialog}</VStack></AdminPage>;
 const stepCount=lesson.guide.steps.length;
 return <AdminPage><VStack gap={5}>
  {back(headings[mode],()=>leave())}
  <Heading level={1} tabIndex={-1} ref={editorHeading}>{readOnly?'Review lesson':'Lesson editor'}</Heading>
  {readOnly&&<Banner status="info" collapsible={false} title={edition?`You are reviewing published edition ${edition}. Its contents cannot be changed.`:'Previewing your saved draft.'} endContent={<HStack gap={2} wrap="wrap">{edition?<Button isDisabled={busy} onClick={()=>void draftFromEdition()} label="Create draft from edition"/>:<Button isDisabled={busy} onClick={()=>{setReadOnly(false);setPreview(null);}} label="Continue Editing"/>}<Button isDisabled={busy} onClick={()=>void operation('validate')} label="Preview"/></HStack>}/>}
  {readOnly && edition && <PublicEditionControl key={`${lesson.id}:${lesson.language}:${edition}`} lessonId={lesson.id} language={lesson.language} version={edition} reviewDue={lesson.reviewDue} />}
  <form noValidate onSubmit={e=>{e.preventDefault();void operation('save');}} onBlur={()=>setShowErrors(true)}>
   <VStack gap={5}>
   <fieldset disabled={busy||readOnly}><VisuallyHidden><legend>Lesson content</legend></VisuallyHidden>
    <VStack gap={5}>
    <Card padding={6}><VStack gap={5} maxWidth={720}>
     <Heading level={3} accessibilityLevel={2}>About this lesson</Heading>
     <FormLayout>
      <TextInput label="Lesson Title" value={lesson.guide.title} status={status('title')} onChange={text=>{const value=text.slice(0,180);change({...lesson,aliases:autoQuestions?[value]:lesson.aliases,guide:{...lesson.guide,title:value}});}}/>
      <Selector label="Category" value={lesson.topic} status={status('topic')} options={Object.entries(categoryLabels).map(([value,label])=>({value,label}))} onChange={value=>change({...lesson,topic:(value??lesson.topic) as CmsLesson['topic']})}/>
      <Selector label="Language" value={lesson.language} isDisabled={busy||readOnly||revision>0} status={status('language')} options={[{value:'en',label:'English'},{value:'my',label:'Burmese'}]} onChange={value=>change({...lesson,language:(value??'en') as 'en'|'my'})}/>
     </FormLayout>
     <Collapsible trigger={<Text weight="semibold">Advanced</Text>} isOpen={advanced} onOpenChange={setAdvanced}>
      <VStack gap={4} paddingBlockStart={3}>
       <TextArea label="Questions that open this lesson" description="Use one question per line. New lessons use their title by default. Existing matching questions are kept." value={lesson.aliases.join('\n')} status={status('aliases')} onChange={value=>{setAutoQuestions(false);change({...lesson,aliases:value.split('\n')});}}/>
       <DateInput label="Review this lesson by" value={(lesson.reviewDue||undefined) as ISODateString|undefined} status={status('reviewDue')} onChange={value=>change({...lesson,reviewDue:value??''})}/>
       <TextArea label="Additional lesson notes" maxLength={900} value={lesson.guide.notice} status={status('notice')} onChange={value=>change({...lesson,guide:{...lesson.guide,notice:value}})}/>
      </VStack>
     </Collapsible>
    </VStack></Card>
    {lesson.guide.steps.map((s,i)=><Card padding={6} key={i}><VStack gap={5} maxWidth={720}>
     <HStack gap={3} vAlign="center" wrap="wrap" justify="between"><Heading level={3} accessibilityLevel={2}>Checkpoint {i+1}</Heading><HStack gap={1}><Button variant="ghost" isIconOnly icon={<Icon icon={ArrowUp}/>} label={`Move checkpoint ${i+1} up`} isDisabled={i===0} onClick={()=>steps(moveCmsCheckpoint(lesson.guide.steps,i,i-1))}/><Button variant="ghost" isIconOnly icon={<Icon icon={ArrowDown}/>} label={`Move checkpoint ${i+1} down`} isDisabled={i===stepCount-1} onClick={()=>steps(moveCmsCheckpoint(lesson.guide.steps,i,i+1))}/></HStack></HStack>
     <FormLayout>
      <TextInput label="Question" value={s.heading} status={status(`${i}.heading`)} onChange={value=>editStep(i,'heading',value.slice(0,180))}/>
      <TextArea label="If Yes" maxLength={700} value={s.instruction} status={status(`${i}.yes`)} onChange={value=>editStep(i,'instruction',value)}/>
      <TextArea label="If No" maxLength={700} value={s.checkpoint?.noInstruction??''} status={status(`${i}.no`)} onChange={value=>editStep(i,'noInstruction',value)}/>
      <FileInput label="Instructional image" isOptional accept="image/png,image/jpeg,image/webp" value={null} status={status(`${i}.upload`)} onChange={picked=>{const file=Array.isArray(picked)?picked[0]:picked;if(file)void uploadImage(i,file);}}/>
     </FormLayout>
     {s.media&&<VStack gap={4}>
      <AspectRatio ratio={s.media.width/s.media.height} fit="contain">
       {/* eslint-disable-next-line @next/next/no-img-element */}
       <img src={`/api/companion/explore/media/${s.media.key}`} alt={s.media.alt} width={s.media.width} height={s.media.height}/>
      </AspectRatio>
      <FormLayout>
       <TextArea label="Describe the image" description="Help someone understand the image without seeing it. Use the lesson’s language." maxLength={500} value={s.media.alt} status={status(`${i}.alt`)} onChange={value=>editMedia(i,{alt:value,reviewed:false})}/>
       <TextArea label="Image source and permission" maxLength={500} value={s.media.attribution} status={status(`${i}.attribution`)} onChange={value=>editMedia(i,{attribution:value,reviewed:false})}/>
       <CheckboxInput label="I checked this image for accuracy, privacy and permission to use it." value={s.media.reviewed} status={status(`${i}.reviewed`)} onChange={checked=>editMedia(i,{reviewed:checked})}/>
      </FormLayout>
      <HStack><Button onClick={()=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const next={...x};delete next.media;return next;}))} label="Remove image from checkpoint"/></HStack>
     </VStack>}
     {warnings.some(w=>w.startsWith(`Checkpoint ${i+1}:`))&&<Text type="supporting" color="secondary">The existing illustration may not be available for this question. Check Preview; the instructions remain usable without it.</Text>}
     <Collapsible trigger={<Text weight="semibold">More checkpoint options</Text>} defaultIsOpen={!!errors[`${i}.safetyNote`]}>
      <VStack gap={4} paddingBlockStart={3}>
       <TextArea label="Safety advice" isOptional maxLength={500} value={s.safetyNote??''} status={status(`${i}.safetyNote`)} onChange={value=>editStep(i,'safetyNote',value)}/>
       <Selector label="Existing illustration" description="Uploaded images take priority. Removing an image here keeps the stored file and earlier lessons." value={s.visualId===null?'text':s.visualId??'auto'} options={[{value:'auto',label:'Choose automatically when relevant'},{value:'text',label:'No illustration'},...(s.visualId&&!visuals.some(v=>v.id===s.visualId)?[{value:s.visualId,label:'Previously selected illustration — currently unavailable'}]:[]),...visuals.map(v=>({value:v.id,label:v.label}))]} onChange={value=>{const v=visuals.find(v=>v.id===value);steps(lesson.guide.steps.map((x,j)=>j!==i?x:v?{...x,visualId:v.id,action:v.action,application:v.application==='any'?x.application:v.application,visualIntent:v.intent}:{...x,visualId:value==='text'?null:undefined}));}}/>
       <PhotoKeywordsField key={`${lesson.id}:${i}`} value={s.photoKeywords} disabled={readOnly} onChange={next=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const copy={...x};if(next)copy.photoKeywords=next;else delete copy.photoKeywords;return copy;}))}/>
       {errors[`${i}.photoKeywords`]&&<Banner status="error" title={errors[`${i}.photoKeywords`]} collapsible={false}/>}
      </VStack>
     </Collapsible>
     <HStack gap={2} wrap="wrap"><Button isDisabled={stepCount>=10} onClick={()=>steps(insertCmsCheckpoint(lesson.guide.steps,i))} label="Add Checkpoint"/><Button variant="destructive" isDisabled={stepCount===1} onClick={()=>steps(lesson.guide.steps.filter((_,j)=>j!==i))} label="Remove Checkpoint"/></HStack>
    </VStack></Card>)}
    </VStack>
   </fieldset>
   {!readOnly&&<VStack gap={2}><HStack gap={2} wrap="wrap"><Button type="submit" variant="primary" isDisabled={busy} label="Save Draft"/><Button isDisabled={busy} onClick={()=>void operation('validate')} label="Preview"/><Button isDisabled={busy||!revision||dirty} onClick={()=>void operation('publish')} label="Publish"/></HStack><Text type="supporting" color="secondary">{dirty||!revision?'Save your draft before publishing.':validation==='checking'?'Checking your lesson…':validation==='valid'?'Lesson checked. Images still need your review before publishing.':'Your draft is saved. Preview it before publishing.'}</Text></VStack>}
   </VStack>
  </form>{notifications}
  {preview&&<VStack gap={3}>
   <HStack gap={3} vAlign="center" wrap="wrap" justify="between"><VStack gap={1}><Heading level={3} accessibilityLevel={2} tabIndex={-1} ref={previewHeading}>Preview</Heading><Text color="secondary">Practice without changing learner progress. Shown at phone or tablet width, as a parent sees it.</Text></VStack>
    <SegmentedControl label="Preview size" size="lg" value={device} onChange={value=>setDevice(value==='tablet'?'tablet':'phone')}><SegmentedControlItem value="phone" label="Phone"/><SegmentedControlItem value="tablet" label="Tablet"/></SegmentedControl></HStack>
   <Card padding={0} width="100%" maxWidth={device==='phone'?390:820}>
    <section data-parent-chat="true" data-preview-frame aria-label="Lesson preview"><AdaptiveExplore key={preview.envelope.snapshot.id} preview scope="admin-preview" active lesson={preview.guide} envelope={preview.envelope} language={preview.envelope.snapshot.language} onExit={()=>setPreview(null)}/></section>
   </Card>
  </VStack>}
  {dialog}
 </VStack></AdminPage>;
}
