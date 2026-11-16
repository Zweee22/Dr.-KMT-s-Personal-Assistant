'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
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
 function leave(){if(dirty&&!window.confirm('Leave without saving your changes?'))return;setLesson(null);setPreview(null);setDirty(false);setMessage('');setRefresh(n=>n+1);}
 async function loadRow(row:Row){
  const response=await fetch(`/api/admin/explore?id=${encodeURIComponent(row.lesson_id)}&language=${row.language}${row.version?`&version=${row.version}`:''}`,{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error('This lesson could not be opened. Refresh the list and try again.');return data;
 }
 async function openRow(row:Row,asPreview=false){setBusy(true);setMessage('');try{const data=await loadRow(row);open(data.content,data.revision,!!row.version||asPreview,row.version??null);if(asPreview){const result=await request({action:'validate',lesson:data.content});showPreview(result,data.content);}}catch(e){setMessage(e instanceof Error?e.message:'Unable to open lesson.');}finally{setBusy(false);}}
 function showPreview(data:Validation,current:CmsLesson){if(data.preview)setPreview({guide:data.preview,envelope:{snapshot:{version:1,id:crypto.randomUUID(),language:current.language,generatedAt:new Date().toISOString(),device:'unknown',guide:data.preview},signature:'preview-only'}});}
 async function operation(action:'save'|'validate'|'publish'){
  if(!lesson)return;const found=cmsEditorErrors(lesson,action==='publish');setShowErrors(true);setPublishErrors(found);
  if(Object.keys(found).length){if(found.aliases||found.reviewDue||found.notice)setAdvanced(true);setMessage('Please check the highlighted fields.');return;}
  if(action==='publish'&&(dirty||!revision)){setMessage('Save your draft before publishing.');return;}
  if(action==='publish'&&!window.confirm('Publish this lesson? Readers will see this edition. Previously saved lessons will stay unchanged.'))return;
  setBusy(true);setMessage('');setServerError('');try{
   const checked=await request({action:'validate',lesson});setWarnings(checked.warnings??[]);
   if(action==='validate'){showPreview(checked,lesson);setMessage('Preview ready. Nothing has been saved or published.');}
   else{const data=await request({action,lesson,revision});if(action==='save'){setRevision(data.revision!);setDirty(false);setAutoQuestions(false);setMessage('Draft saved. You can return to it in Review Drafts.');}else setMessage('Lesson published. Previously saved lessons are unchanged.');setRefresh(n=>n+1);}
   setValidation('valid');
  }catch(e){setServerError(e instanceof Error?e.message:'Unable to check the lesson.');setValidation('invalid');}finally{setBusy(false);}
 }
 async function draftFromEdition(){if(!lesson)return;setBusy(true);try{
  const response=await fetch(`/api/admin/explore?id=${encodeURIComponent(lesson.id)}&language=${lesson.language}`,{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error('Unable to open the current draft.');
  if(data.revision>0&&!window.confirm('A draft already exists. Replace its contents with this edition? It stays unchanged until you choose Save Draft.'))return;
  open(structuredClone(lesson),data.revision??0);setDirty(true);setMessage('Your editable copy is ready. Choose Save Draft to keep it.');
 }catch(e){setMessage(e instanceof Error?e.message:'Unable to create a draft.');}finally{setBusy(false);}}
 async function deleteDraft(row:Row){if(!window.confirm(`Delete the draft “${row.title}”? Published lessons and images will stay unchanged.`))return;setBusy(true);try{const data=await loadRow(row);if(data.revision!==row.revision)throw Error('This draft has changed. Refresh the list before deleting.');await request({action:'delete',lesson:data.content,revision:row.revision});setMessage('Draft deleted. Published lessons and images are unchanged.');setRefresh(n=>n+1);}catch(e){setMessage(e instanceof Error?e.message:'Unable to delete draft.');}finally{setBusy(false);}}
 async function importFile(file:File){setBusy(true);setMessage('');try{
  if(file.size>262144||!file.name.toLowerCase().endsWith('.json'))throw Error('Choose a complete JSON lesson file up to 256 KiB.');
  const next=decodeCmsImport(await file.text(),newCmsLesson(newId()));if(next.id==='imported-lesson'||!next.id){next.id=newId();if(!next.aliases.length)next.aliases=[next.guide.title];}
  const result=await request({action:'validate',lesson:next});open(result.lesson!);setDirty(true);setMessage('Lesson imported. Check its contents, then save your draft.');
 }catch(e){setMessage(e instanceof Error&&e.message.startsWith('Choose ')?e.message:'The lesson could not be imported. Use a complete lesson JSON file with a title, questions, both explanations and valid image references.');}finally{setBusy(false);}}
 async function uploadImage(index:number,file:File){if(!lesson)return;setBusy(true);try{
  if(file.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose PNG, JPEG or WebP up to 5 MiB.');
  const response=await fetch('/api/admin/explore/media',{method:'POST',headers:{'Content-Type':file.type},body:file});const data=await response.json();if(!response.ok)throw Error('This image could not be uploaded. Check its format and size, then try again.');steps(lesson.guide.steps.map((s,i)=>i===index?{...s,media:data.media}:s));setMessage('Image added. Describe it and review it before publishing.');
 }catch(e){const text=e instanceof Error?e.message:'Unable to add image.';setMessage('Please check the image on this checkpoint.');setPublishErrors(previous=>({...previous,[`${index}.upload`]:text}));}finally{setBusy(false);}}
 const error=(key:string)=>errors[key]?<p className="cms-field-error" id={`error-${key}`}>{errors[key]}</p>:null;
 const invalid=(key:string)=>({'aria-invalid':!!errors[key],'aria-describedby':errors[key]?`error-${key}`:undefined});
 const notifications=<><p className="cms-status" role="status">{message}</p>{serverError&&<p role="alert" className="cms-field-error">{serverError}</p>}</>;
 if(!lesson)return <>
  <Link href="/admin/explore" className="cms-back">← Explore lessons</Link><h1>{headings[mode]}</h1>
  {mode==='create'?<><div className="cms-choices"><button disabled={busy} onClick={()=>{open(newCmsLesson(newId()));setAutoQuestions(true);}}>Manual Setup</button><button disabled={busy} onClick={()=>importInput.current?.click()}>Import Lesson (JSON)</button></div><input ref={importInput} hidden type="file" accept=".json,application/json" aria-label="Choose a lesson JSON file" onChange={e=>{const file=e.target.files?.[0];if(file)void importFile(file);e.target.value='';}}/></>:<>
   <label className="cms-search">Search lessons<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} placeholder="Search by title, category or language"/></label>
   {loading?<p role="status">Loading lessons…</p>:listError?<button disabled={busy} onClick={()=>{setMessage('');setRefresh(n=>n+1);}}>Retry loading lessons</button>:<><ul className="cms-library">{rows.map(row=><li key={`${row.lesson_id}-${row.language}-${row.version??'draft'}`}><div><h2>{row.title}</h2><p>{categoryLabels[row.topic]} · {row.language==='en'?'English':'Burmese'}{row.version?` · Edition ${row.version}`:''}</p>{mode==='drafts'&&<p>Last modified: {row.updated_at&&Number.isFinite(Date.parse(row.updated_at))?new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(row.updated_at)):'Not available'}</p>}</div><div className="cms-row-actions">{mode==='drafts'?<><button disabled={busy} onClick={()=>void openRow(row)}>Continue Editing</button><button disabled={busy} onClick={()=>void openRow(row,true)}>Preview</button><button className="cms-delete" disabled={busy} onClick={()=>void deleteDraft(row)}>Delete Draft</button></>:<button disabled={busy} onClick={()=>void openRow(row)}>Review edition</button>}</div></li>)}</ul>{!rows.length&&<p>{search?'No matching lessons.':'No lessons here yet.'}</p>}<nav className="cms-pagination" aria-label="Lesson pages"><button disabled={page===0||busy} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page+1}</span><button disabled={!more||busy} onClick={()=>setPage(n=>n+1)}>Next</button></nav></>}
  </>}{notifications}</>;
 return <>
  <button className="cms-back" disabled={busy} onClick={leave}>← {headings[mode]}</button>
  <h1 tabIndex={-1} ref={editorHeading}>{readOnly?'Review lesson':'Lesson editor'}</h1>
  {readOnly&&<div className="cms-review-banner"><p>{edition?`You are reviewing published edition ${edition}. Its contents cannot be changed.`:'Previewing your saved draft.'}</p>{edition?<button disabled={busy} onClick={()=>void draftFromEdition()}>Create draft from edition</button>:<button disabled={busy} onClick={()=>{setReadOnly(false);setPreview(null);}}>Continue Editing</button>}<button disabled={busy} onClick={()=>void operation('validate')}>Preview</button></div>}
  <form noValidate onSubmit={e=>{e.preventDefault();void operation('save');}} onBlur={()=>setShowErrors(true)}>
   <fieldset disabled={busy||readOnly} className="cms-editor-fields"><legend className="cms-sr-only">Lesson content</legend>
    <section className="cms-card"><h2>About this lesson</h2>
     <label>Lesson Title<input autoComplete="off" maxLength={180} value={lesson.guide.title} {...invalid('title')} onChange={e=>change({...lesson,aliases:autoQuestions?[e.target.value]:lesson.aliases,guide:{...lesson.guide,title:e.target.value}})}/></label>{error('title')}
     <div className="cms-columns"><div><label>Category<select value={lesson.topic} {...invalid('topic')} onChange={e=>change({...lesson,topic:e.target.value as CmsLesson['topic']})}>{Object.entries(categoryLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>{error('topic')}</div>
     <div><label>Language<select value={lesson.language} disabled={busy||readOnly||revision>0} {...invalid('language')} onChange={e=>change({...lesson,language:e.target.value as 'en'|'my'})}><option value="en">English</option><option value="my">Burmese</option></select></label>{error('language')}</div></div>
     <details open={advanced} onToggle={e=>setAdvanced(e.currentTarget.open)}><summary>Advanced</summary>
      <label>Questions that open this lesson<textarea value={lesson.aliases.join('\n')} {...invalid('aliases')} onChange={e=>{setAutoQuestions(false);change({...lesson,aliases:e.target.value.split('\n')});}}/></label><p className="cms-hint">Use one question per line. New lessons use their title by default. Existing matching questions are kept.</p>{error('aliases')}
      <label>Review this lesson by<input type="date" value={lesson.reviewDue} {...invalid('reviewDue')} onChange={e=>change({...lesson,reviewDue:e.target.value})}/></label>{error('reviewDue')}
      <label>Additional lesson notes<textarea maxLength={900} value={lesson.guide.notice} {...invalid('notice')} onChange={e=>change({...lesson,guide:{...lesson.guide,notice:e.target.value}})}/></label>{error('notice')}
     </details>
    </section>
    {lesson.guide.steps.map((s,i)=><section className="cms-card cms-checkpoint" key={i} aria-label={`Checkpoint ${i+1}`}>
     <div className="cms-card-heading"><h2>Checkpoint {i+1}</h2><div><button type="button" aria-label={`Move checkpoint ${i+1} up`} disabled={i===0} onClick={()=>steps(moveCmsCheckpoint(lesson.guide.steps,i,i-1))}>Move up</button><button type="button" aria-label={`Move checkpoint ${i+1} down`} disabled={i===lesson.guide.steps.length-1} onClick={()=>steps(moveCmsCheckpoint(lesson.guide.steps,i,i+1))}>Move down</button></div></div>
     <label>Question<input maxLength={180} value={s.heading} {...invalid(`${i}.heading`)} onChange={e=>editStep(i,'heading',e.target.value)}/></label>{error(`${i}.heading`)}
     <label>If Yes<textarea maxLength={700} value={s.instruction} {...invalid(`${i}.yes`)} onChange={e=>editStep(i,'instruction',e.target.value)}/></label>{error(`${i}.yes`)}
     <label>If No<textarea maxLength={700} value={s.checkpoint?.noInstruction??''} {...invalid(`${i}.no`)} onChange={e=>editStep(i,'noInstruction',e.target.value)}/></label>{error(`${i}.no`)}
     <label>Instructional image (optional)<input type="file" accept="image/png,image/jpeg,image/webp" {...invalid(`${i}.upload`)} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadImage(i,file);e.target.value='';}}/></label>{error(`${i}.upload`)}
     {s.media&&<div className="cms-image-details">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/companion/explore/media/${s.media.key}`} alt={s.media.alt} width={s.media.width} height={s.media.height}/>
      <label>Describe the image<textarea maxLength={500} value={s.media.alt} {...invalid(`${i}.alt`)} onChange={e=>editMedia(i,{alt:e.target.value,reviewed:false})}/></label><p className="cms-hint">Help someone understand the image without seeing it. Use the lesson’s language.</p>{error(`${i}.alt`)}
      <label>Image source and permission<textarea maxLength={500} value={s.media.attribution} {...invalid(`${i}.attribution`)} onChange={e=>editMedia(i,{attribution:e.target.value,reviewed:false})}/></label>{error(`${i}.attribution`)}
      <label className="cms-checkbox"><input type="checkbox" checked={s.media.reviewed} {...invalid(`${i}.reviewed`)} onChange={e=>editMedia(i,{reviewed:e.target.checked})}/>I checked this image for accuracy, privacy and permission to use it.</label>{error(`${i}.reviewed`)}
      <button type="button" onClick={()=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const next={...x};delete next.media;return next;}))}>Remove image from checkpoint</button>
     </div>}
     {warnings.some(w=>w.startsWith(`Checkpoint ${i+1}:`))&&<p className="cms-hint">The existing illustration may not be available for this question. Check Preview; the instructions remain usable without it.</p>}
     <details open={!!errors[`${i}.safetyNote`]}><summary>More checkpoint options</summary><label>Safety advice (optional)<textarea maxLength={500} value={s.safetyNote??''} {...invalid(`${i}.safetyNote`)} onChange={e=>editStep(i,'safetyNote',e.target.value)}/></label>{error(`${i}.safetyNote`)}
      <label>Existing illustration<select value={s.visualId===null?'text':s.visualId??'auto'} onChange={e=>{const v=visuals.find(v=>v.id===e.target.value);steps(lesson.guide.steps.map((x,j)=>j!==i?x:v?{...x,visualId:v.id,action:v.action,application:v.application==='any'?x.application:v.application,visualIntent:v.intent}:{...x,visualId:e.target.value==='text'?null:undefined}));}}><option value="auto">Choose automatically when relevant</option><option value="text">No illustration</option>{s.visualId&&!visuals.some(v=>v.id===s.visualId)&&<option value={s.visualId}>Previously selected illustration — currently unavailable</option>}{visuals.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label><p className="cms-hint">Uploaded images take priority. Removing an image here keeps the stored file and earlier lessons.</p>
      <PhotoKeywordsField key={`${lesson.id}:${i}`} value={s.photoKeywords} disabled={readOnly} onChange={next=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const copy={...x};if(next)copy.photoKeywords=next;else delete copy.photoKeywords;return copy;}))}/>{error(`${i}.photoKeywords`)}
     </details>
     <div className="cms-checkpoint-actions"><button type="button" disabled={lesson.guide.steps.length>=10} onClick={()=>steps(insertCmsCheckpoint(lesson.guide.steps,i))}>Add Checkpoint</button><button type="button" className="cms-delete" disabled={lesson.guide.steps.length===1} onClick={()=>steps(lesson.guide.steps.filter((_,j)=>j!==i))}>Remove Checkpoint</button></div>
    </section>)}
   </fieldset>
   {!readOnly&&<><div className="cms-primary-actions"><button disabled={busy} type="submit">Save Draft</button><button disabled={busy} type="button" onClick={()=>void operation('validate')}>Preview</button><button disabled={busy||!revision||dirty} type="button" onClick={()=>void operation('publish')}>Publish</button></div><p className="cms-hint">{dirty||!revision?'Save your draft before publishing.':validation==='checking'?'Checking your lesson…':validation==='valid'?'Lesson checked. Images still need your review before publishing.':'Your draft is saved. Preview it before publishing.'}</p></>}
  </form>{notifications}
  {preview&&<section className="cms-preview" data-parent-chat="true" aria-label="Lesson preview"><h2 tabIndex={-1} ref={previewHeading}>Preview</h2><p>Practice without changing learner progress.</p><AdaptiveExplore key={preview.envelope.snapshot.id} preview scope="admin-preview" active lesson={preview.guide} envelope={preview.envelope} language={preview.envelope.snapshot.language} onExit={()=>setPreview(null)}/></section>}
 </>;
}
