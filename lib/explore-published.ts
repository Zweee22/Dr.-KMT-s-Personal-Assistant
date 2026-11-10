import { normalizeCmsAlias } from './explore-cms-format';
import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ExploreRequest } from './explore';
import { materializeCmsLesson, validateCmsLesson } from './explore-cms';
import { selectCuratedLesson } from './explore-curated';
export async function selectPublishedLesson(input:ExploreRequest,language:'en'|'my',supabase:SupabaseClient) {
 const builtIn=selectCuratedLesson(input,language);
 try {
  const seen=new Set<string>();const deadline=AbortSignal.timeout(3000);
  for(let offset=0;;offset+=100){
  const rows=await supabase.from('explore_lesson_editions').select('lesson_id,language,version,content,published_at').eq('language',language).order('lesson_id',{ascending:true}).order('version',{ascending:false}).range(offset,offset+99).abortSignal(deadline);
  if(rows.error)return null; // Before migration/unavailable CMS, keep existing JSON/AI routing.
  for(const row of rows.data??[]) {
   if(seen.has(row.lesson_id))continue;seen.add(row.lesson_id);
   const checked=validateCmsLesson(row.content);const lesson=checked.lesson;
   if(!lesson||lesson.guide.steps.some(s=>s.media&&!s.media.reviewed)||lesson.id!==row.lesson_id||lesson.language!==language||lesson.reviewDue<new Date().toISOString().slice(0,10))continue;
   const exact=lesson.aliases.some(a=>normalizeCmsAlias(a)===normalizeCmsAlias(input.task));
   if(builtIn ? builtIn.provenance.id!==lesson.id : !exact)continue;
   const guide=materializeCmsLesson(lesson);
   const startingPoint=builtIn?.provenance.startingPoint??'beginning';
   if(startingPoint==='app-open'&&guide.steps[0].visualIntent==='open-app')guide.steps=guide.steps.slice(1);
   if(!guide.steps.length)continue;
   return {guide,provenance:{id:lesson.id,version:row.version,startingPoint}};
  }
  if((rows.data?.length??0)<100)break;
  }
 } catch {return null;}
 return null;
}
