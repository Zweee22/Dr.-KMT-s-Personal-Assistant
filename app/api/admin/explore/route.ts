import { resolveExploreAdmin } from '@/lib/explore-admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { validateCmsLesson, materializeCmsLesson, cmsVisualOptions, readCmsBody } from '@/lib/explore-cms';
import { curatedLessons } from '@/lib/explore-curated';
export const runtime='nodejs';
const json=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request) {
 const access=await resolveExploreAdmin();if(!access)return json({error:'Administrator access required.'},403);
 const p=new URL(request.url).searchParams;const id=p.get('id'),language=p.get('language');
 if(id){
  if(!/^[a-z][a-z0-9-]{0,79}$/.test(id)||!['en','my'].includes(language??''))return json({error:'Invalid lesson.'},400);
  const version=p.get('version');
  if(version){
   if(!/^[1-9][0-9]{0,8}$/.test(version))return json({error:'Invalid version.'},400);
   const edition=await access.supabase.from('explore_lesson_editions').select('content').eq('lesson_id',id).eq('language',language!).eq('version',Number(version)).maybeSingle();
   return edition.error?json({error:'Edition unavailable.'},503):edition.data?json({...edition.data,revision:0}):json({error:'Edition not found.'},404);
  }
  const row=await access.supabase.from('explore_lesson_drafts').select('content,revision').eq('lesson_id',id).eq('language',language!).maybeSingle();
  if(row.error)return json({error:'Draft unavailable. Is the CMS migration installed?'},503);
  if(row.data)return json(row.data);
  const edition=await access.supabase.from('explore_lesson_editions').select('content').eq('lesson_id',id).eq('language',language!).order('version',{ascending:false}).limit(1).maybeSingle();
  if(edition.error)return json({error:'Edition unavailable.'},503);
  return edition.data?json({...edition.data,revision:0}):json({error:'Lesson not found.'},404);
 }
 const page=(key:string)=>{const raw=p.get(key)??'0';return /^\d{1,6}$/.test(raw)?Number(raw):0;};
 const draftPage=page('draftPage'),editionPage=page('editionPage'),pageSize=20;
 const library=p.get('library');
 const drafts=library==='editions'?{data:[],error:null}:await access.supabase.from('explore_lesson_drafts').select('lesson_id,language,title,topic,revision,updated_at').order('updated_at',{ascending:false}).order('lesson_id',{ascending:true}).order('language',{ascending:true}).range(draftPage*pageSize,draftPage*pageSize+pageSize);
 const editions=library==='drafts'?{data:[],error:null}:await access.supabase.from('explore_lesson_editions').select('lesson_id,language,title,topic,version,published_at').order('published_at',{ascending:false}).order('lesson_id',{ascending:true}).order('language',{ascending:true}).order('version',{ascending:false}).range(editionPage*pageSize,editionPage*pageSize+pageSize);
 if(drafts.error||editions.error)return json({error:'CMS unavailable. Install the migration and grant an administrator first.'},503);
 return json({drafts:drafts.data?.slice(0,pageSize),editions:editions.data?.slice(0,pageSize),draftHasMore:(drafts.data?.length??0)>pageSize,editionHasMore:(editions.data?.length??0)>pageSize,visuals:cmsVisualOptions(),references:curatedLessons.map(l=>({id:l.id,version:l.version,topic:l.id==='google-maps-directions'?'google-maps':'google-translate',language:l.language,aliases:[],reviewDue:l.reviewDue,guide:l.guide}))});
}
export async function POST(request:Request) {
 if(!isSameOriginCompanionRequest(request))return json({error:'Invalid origin.'},403);
 const access=await resolveExploreAdmin();if(!access)return json({error:'Administrator access required.'},403);
 try {
  const body=await readCmsBody(request);if(!body||!['validate','save','publish','delete'].includes(body.action))return json({error:'Invalid or oversized request.'},400);
  const checked=validateCmsLesson(body.lesson);if(!checked.lesson)return json({errors:checked.errors,warnings:checked.warnings},400);
  const lesson=checked.lesson;
  for(const step of lesson.guide.steps){if(!step.media)continue;
   if(body.action==='publish'&&!step.media.reviewed)return json({error:'Review each uploaded image before publishing.'},400);
   const objects=await access.supabase.storage.from('explore-lesson-media').list('',{search:step.media.key,limit:2});
   if(objects.error||!objects.data?.some(o=>o.name===step.media!.key))return json({error:'Uploaded image is unavailable. Upload through this CMS first.'},400);
  }
  if(body.action==='validate')return json({lesson,preview:materializeCmsLesson(lesson),warnings:checked.warnings});
  const revision=body.revision;if(!Number.isSafeInteger(revision)||revision<0)return json({error:'Load the latest draft first.'},400);
  if(body.action==='publish'){
   if(!lesson.aliases.length&&!curatedLessons.some(l=>l.id===lesson.id))return json({error:'New lessons need at least one exact request alias.'},400);
   if(lesson.reviewDue<new Date().toISOString().slice(0,10))return json({error:'Review date expired.'},400);
   // Never publish unsaved browser content: compare it with the stored revision.
   const row=await access.supabase.from('explore_lesson_drafts').select('content,revision').eq('lesson_id',lesson.id).eq('language',lesson.language).maybeSingle();
   if(row.error||!row.data||row.data.revision!==revision||JSON.stringify(validateCmsLesson(row.data.content).lesson)!==JSON.stringify(lesson))return json({error:'Save this draft and reload before publishing.'},409);
   const result=await access.supabase.rpc('publish_explore_lesson',{p_id:lesson.id,p_language:lesson.language,p_revision:revision});
   return result.error?json({error:'Publish failed: draft changed, content already published, or alias conflict.'},409):json({version:result.data,warnings:checked.warnings});
  }
  if(body.action==='delete'){
   const r=await access.supabase.from('explore_lesson_drafts').delete().eq('lesson_id',lesson.id).eq('language',lesson.language).eq('revision',revision).select('lesson_id');
   return r.error||!r.data?.length?json({error:'Draft changed or could not be deleted.'},409):json({ok:true});
  }
  const values={content:lesson,revision:revision+1,updated_at:new Date().toISOString(),updated_by:access.user.id};
  const r=revision===0?await access.supabase.from('explore_lesson_drafts').insert({...values,lesson_id:lesson.id,language:lesson.language}).select('revision'):await access.supabase.from('explore_lesson_drafts').update(values).eq('lesson_id',lesson.id).eq('language',lesson.language).eq('revision',revision).select('revision');
  return r.error||!r.data?.length?json({error:'Draft changed or already exists. Reload before saving.'},409):json({revision:r.data[0].revision,warnings:checked.warnings});
 } catch{return json({error:'CMS operation unavailable.'},503);}
}
