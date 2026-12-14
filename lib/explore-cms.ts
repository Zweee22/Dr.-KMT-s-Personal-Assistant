import 'server-only';
import { parseGuide, type GuideContent, type ExploreResult } from './explore';
import { savedSourceReferences } from './explore-sources';
import { cleanPhotoKeywords } from './lesson-photo-match';
import { exploreVisuals, visualActions, visualApplications, visualIntents } from './explore-visuals';
import { eligibleExploreVisual, matchGeneratedExploreVisual, validExploreVisualId } from './explore-visual-matching';
import { consequentialKind, applyExploreReliability, unsafeCancellationRetry, unsafeConsequentialRetry } from './explore-reliability';
export const CMS_BYTES = 262144;
export const cmsTopics = ['google-maps','google-translate','grab','uber','food-ordering','online-payments','hotel-booking','other'] as const;
export type CmsLesson = { version?: number; id: string; topic: typeof cmsTopics[number]; language: 'en'|'my'; aliases: string[]; reviewDue: string; guide: GuideContent };
const safetyTask = (topic: string, title: string) => ({'online-payments':'Make an online payment','hotel-booking':'Book a hotel room','food-ordering':'Order food online',grab:'Book a Grab taxi',uber:'Book an Uber ride'}[topic] ?? title);
const text = (v: unknown, n: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= n && !/(https?:\/\/|www\.|<\/?[a-z])/i.test(v);
export function validateCmsLesson(value: unknown): { lesson?: CmsLesson; errors: string[]; warnings: string[] } {
 const errors: string[] = [], warnings: string[] = [];
 if (!value || typeof value !== 'object' || Buffer.byteLength(JSON.stringify(value)) > CMS_BYTES) return { errors:['Lesson must be an object no larger than 256 KiB.'], warnings };
 const v = value as CmsLesson;
 if (typeof v.id !== 'string' || !/^[a-z][a-z0-9-]{0,79}$/.test(v.id)) errors.push('Use a stable lowercase lesson ID with letters, digits and hyphens.');
 if (v.version!==undefined&&(!Number.isSafeInteger(v.version)||v.version<1)) errors.push('Invalid content version.');
 if (!cmsTopics.includes(v.topic)) errors.push('Select a supported topic.');
 if (!['en','my'].includes(v.language)) errors.push('Select English or Burmese.');
 if (typeof v.reviewDue !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.reviewDue) || (!Number.isFinite(Date.parse(v.reviewDue)) || new Date(v.reviewDue).toISOString().slice(0,10)!==v.reviewDue)) errors.push('Set a valid review-by date.');
 if (!Array.isArray(v.aliases) || v.aliases.length > 20 || !v.aliases.every(a=>typeof a==='string' && (!a.trim() || text(a,180)))) errors.push('Provide at most 20 plain-text exact matching requests.');
 const rawSteps = Array.isArray(v.guide?.steps) ? v.guide.steps : [];
 rawSteps.forEach((step,i)=>{ if (step && step.photoKeywords !== undefined && !cleanPhotoKeywords(step.photoKeywords)) errors.push(`Checkpoint ${i+1}: use up to 8 photo keywords of at most 40 characters, with letters, numbers, spaces or hyphens only.`); });
 const guide = parseGuide(v.guide, savedSourceReferences.map(s=>s.id));
 if (!guide || guide.kind !== 'guide' || !guide.steps.every(s=>s.checkpoint?.version === 1)) errors.push('Use 1–10 complete adaptive checkpoints with only the final checkpoint marked complete. No URLs, HTML or unknown documentation IDs.');
 if (guide) {
  if (new Set(guide.steps.flatMap(s=>s.sourceIds)).size>4) errors.push('Use at most four documentation references per lesson.');
  guide.steps.forEach((step,i)=> {
   const original = v.guide.steps[i];
   if (!visualActions.includes(original.action!) || !visualApplications.includes(original.application!) || !visualIntents.includes(original.visualIntent!)) errors.push(`Checkpoint ${i+1}: invalid visual metadata.`);
   if (original.visualId !== undefined && original.visualId !== null) {
    if (typeof original.visualId !== 'string' || !/^[a-z][a-z0-9-]{0,99}$/.test(original.visualId)) errors.push(`Checkpoint ${i+1}: choose a registered visual, never a path or URL.`);
    else if (!validExploreVisualId(original.visualId,step.action!,{application:step.application!,device:'unknown',visualIntent:step.visualIntent})) warnings.push(`Checkpoint ${i+1}: visual unavailable or incompatible; text fallback will be used.`);
   }
   step.visualId = original.visualId;
  });
  if (consequentialKind(safetyTask(v.topic,guide.title)) && !consequentialKind(guide.title)) errors.push('For a payment, booking or order lesson, give the title an explicit action such as Pay, Book or Order so contextual Help retains the same safeguards.');
  const safety = applyExploreReliability(guide,{task:safetyTask(v.topic,guide.title),device:'unknown',country:'',clarification:''},v.language === 'my'?'my':'en');
  // Name the checkpoints for the commonest cause; other safeguards keep the general message.
  const retries = consequentialKind(safetyTask(v.topic,guide.title)) ? guide.steps.flatMap((s,i)=>[s.instruction,s.checkpoint?.noInstruction??'',s.safetyNote??''].some(t=>unsafeCancellationRetry(t)||unsafeConsequentialRetry(t))?[i+1]:[]) : [];
  if (safety.kind !== 'guide') errors.push(retries.length
   ? `Checkpoint${retries.length>1?'s':''} ${retries.join(', ')}: in an order, booking or payment lesson, don’t tell the learner to “try again”, “retry” or “order again” — they could pay twice. Say “Go back to checkpoint 1” or “Ask your caregiver for help” instead.`
   : 'Lesson failed existing instructional or consequential-action safeguards.');
 }
 return { ...(errors.length || !guide ? {} : {lesson:{...(v.version===undefined?{}:{version:v.version}),id:v.id,topic:v.topic,language:v.language,aliases:[...new Set(v.aliases.map(a=>a.trim()).filter(Boolean))],reviewDue:v.reviewDue,guide}}), errors, warnings };
}
export function materializeCmsLesson(lesson: CmsLesson): ExploreResult {
 const guide = applyExploreReliability(lesson.guide,{task:safetyTask(lesson.topic,lesson.guide.title),device:'unknown',country:'',clarification:''},lesson.language);
 if (guide.kind !== 'guide') throw new Error('Invalid published lesson');
 const ids = new Set(guide.steps.flatMap(s=>s.sourceIds));
 return {...guide,sources:savedSourceReferences.filter(s=>ids.has(s.id)).map(({id,label,url})=>({id,label,url,checkedAt:'2026-11-09T00:00:00.000Z'})),steps:guide.steps.map(s=>({...s,visualId:s.visualId === null ? null : s.visualId === undefined ? matchGeneratedExploreVisual(s.action!,{application:s.application!,device:'unknown',visualIntent:s.visualIntent}) : validExploreVisualId(s.visualId,s.action!,{application:s.application!,device:'unknown',visualIntent:s.visualIntent})}))};
}
export function cmsVisualOptions() {
 return exploreVisuals.filter(asset=>visualApplications.some(application=>visualActions.some(action=>visualIntents.some(visualIntent=>eligibleExploreVisual(asset,action,{application,device:'unknown',visualIntent}))))).map(a=>({id:a.id,label:`${a.application} · ${a.category} · ${a.description.en}`,application:a.application,action:a.compatibleActions?.[0] ?? a.action,intent:a.visualIntent ?? ('none' as const)}));
}
export async function readCmsBody(request: Request) {
 if (!request.headers.get('content-type')?.includes('application/json') || !request.body) return null;
 const reader=request.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>CMS_BYTES){await reader.cancel();return null;}chunks.push(value);}return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch{return null;} finally{reader.releaseLock();}
}
