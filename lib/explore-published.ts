import { normalizeCmsAlias } from './explore-cms-format';
import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ExploreRequest, ExploreResult } from './explore';
import type { CuratedProvenance } from './explore-saved';
import { materializeCmsLesson, validateCmsLesson } from './explore-cms';
import { selectCuratedLesson } from './explore-curated';
export function approvedPublishedLesson(row: { lesson_id: string; language: string; version: number; content: unknown }, today = new Date().toISOString().slice(0, 10)) {
 const { lesson } = validateCmsLesson(row.content);
 if (!lesson || lesson.id !== row.lesson_id || lesson.language !== row.language || lesson.version !== row.version || lesson.reviewDue < today
   || lesson.guide.steps.some(step => step.media && !step.media.reviewed)) return null;
 return lesson;
}

export async function selectPublishedLesson(input:ExploreRequest,language:'en'|'my',supabase:SupabaseClient) {
 const builtIn=selectCuratedLesson(input,language);
 let fallback: {guide:ExploreResult;provenance:CuratedProvenance}|null=null;
 try {
  const seen=new Set<string>();const deadline=AbortSignal.timeout(3000);
  for(let offset=0;;offset+=100){
  const rows=await supabase.from('explore_lesson_editions').select('lesson_id,language,version,content,published_at').eq('language',language).order('lesson_id',{ascending:true}).order('version',{ascending:false}).range(offset,offset+99).abortSignal(deadline);
  if(rows.error)return null; // Before migration/unavailable CMS, keep existing built-in routing.
  for(const row of rows.data??[]) {
   if(seen.has(row.lesson_id))continue;seen.add(row.lesson_id);
   const lesson=approvedPublishedLesson(row);
   if(!lesson||row.language!==language)continue;
   const exact=lesson.aliases.some(a=>normalizeCmsAlias(a)===normalizeCmsAlias(input.task));
   const sameBuiltIn=builtIn?.provenance.id===lesson.id;
   if(!exact&&!sameBuiltIn)continue;
   const guide=materializeCmsLesson(lesson);
   // Never apply a different built-in lesson's checkpoint-skipping assumptions.
   const startingPoint = sameBuiltIn && builtIn.provenance.startingPoint === 'app-open' && guide.steps[0]?.visualIntent === 'open-app'
     ? 'app-open' : 'beginning';
   if (startingPoint === 'app-open') guide.steps = guide.steps.slice(1);
   if(!guide.steps.length)continue;
   const selected: { guide: ExploreResult; provenance: CuratedProvenance } = { guide, provenance: { id: lesson.id, version: row.version, startingPoint } };
   // Query order makes conflicting exact aliases deterministic: ascending lesson ID,
   // latest edition only. Keep the same-ID override until every page has been searched.
   if(exact)return selected;
   fallback=selected;
  }
  if((rows.data?.length??0)<100)break;
  }
 } catch {return null;}
 return fallback;
}

/** Published editions are platform-wide in Phase 1. Any future audience restriction must apply here and to catalog reads. */
export async function canOpenPublishedMedia(key: string, language: 'en' | 'my', supabase: SupabaseClient) {
  const deadline = AbortSignal.timeout(3000);
  for (let offset = 0;; offset += 100) {
    const { data, error } = await supabase.from('explore_lesson_editions').select('lesson_id,language,version,content')
      .eq('language', language).contains('content', { guide: { steps: [{ media: { key, reviewed: true } }] } })
      .order('lesson_id').order('version').range(offset, offset + 99).abortSignal(deadline);
    if (error) return false;
    if (data?.some(row => row.language === language && approvedPublishedLesson(row)?.guide.steps.some(step => step.media?.key === key))) return true;
    if (!data || data.length < 100) return false;
  }
}
