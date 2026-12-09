import type { CmsLesson } from './explore-cms';
import type { GuideStep } from './explore';
import { cleanPhotoKeywords } from './lesson-photo-match';
export const categoryLabels:Record<CmsLesson['topic'],string>={'google-maps':'Google Maps','google-translate':'Google Translate',grab:'Grab',uber:'Uber','food-ordering':'Food ordering','online-payments':'Online payments','hotel-booking':'Hotel booking',other:'Other'};
/** 1-based numbers of steps that name exact buttons, menu paths or screen positions without a documentation source. */
export const unverifiedControlSteps=(steps:GuideStep[])=>steps.flatMap((step,i)=>!step.sourceIds?.length
  &&/[“"「][^”"」]{1,80}[”"」]|[→›]|\b(?:top|bottom)[ -](?:right|left)\b|\b(?:scroll|swipe)\s+(?:past|until)\b/i.test(`${step.heading} ${step.instruction} ${step.checkpoint?.noInstruction??''}`)?[i+1]:[]);
export const emptyCheckpoint=():GuideStep=>({heading:'',instruction:'',checkpoint:{version:1,noInstruction:'',completion:true},safetyNote:'',sourceIds:[],action:'none',application:'other',visualIntent:'none'});
export function newCmsLesson(id:string):CmsLesson {
 return {id,topic:'google-maps',language:'en',aliases:[],reviewDue:new Date(Date.now()+90*86400000).toISOString().slice(0,10),guide:{kind:'guide',title:'',notice:'',question:'',steps:[emptyCheckpoint()]}};
}
export function cmsEditorErrors(lesson:CmsLesson,publication=false):Record<string,string> {
 const errors:Record<string,string>={};const check=(key:string,value:unknown,max:number,label:string,optional=false)=>{if(typeof value!=='string'||(!optional&&!value.trim())||value.length>max||/(https?:\/\/|www\.|<\/?[a-z])/i.test(value as string))errors[key]=`Enter ${label}${optional?' without links or HTML':` (up to ${max} characters, without links or HTML)`}.`;};
 check('title',lesson.guide.title,180,'a lesson title');
 if(!categoryLabels[lesson.topic])errors.topic='Choose a category.';
 if(!['en','my'].includes(lesson.language))errors.language='Choose English or Burmese.';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(lesson.reviewDue)||!Number.isFinite(Date.parse(lesson.reviewDue))||new Date(lesson.reviewDue).toISOString().slice(0,10)!==lesson.reviewDue)errors.reviewDue='Choose a valid review date.';
 else if(publication&&lesson.reviewDue<new Date().toISOString().slice(0,10))errors.reviewDue='Review this lesson and choose a future review date before publishing.';
 check('notice',lesson.guide.notice,900,'lesson notes',true);
 if(lesson.aliases.length>20||lesson.aliases.some(a=>a.length>180||/(https?:\/\/|www\.|<\/?[a-z])/i.test(a)))errors.aliases='Use up to 20 short questions, one per line, without links or HTML.';
 if(publication&&!lesson.aliases.some(a=>a.trim())&&!['google-maps-directions','google-translate-text'].includes(lesson.id))errors.aliases='Add at least one question that opens this lesson.';
 lesson.guide.steps.forEach((s,i)=>{check(`${i}.heading`,s.heading,180,'a question');check(`${i}.yes`,s.instruction,700,'the explanation for Yes');check(`${i}.no`,s.checkpoint?.noInstruction,700,'the explanation for No');check(`${i}.safetyNote`,s.safetyNote??'',500,'a safety note',true);if(s.media){check(`${i}.alt`,s.media.alt,500,'a description of the image');check(`${i}.attribution`,s.media.attribution,500,'the image source and permission');if(publication&&!s.media.reviewed)errors[`${i}.reviewed`]='Review this image and confirm it is accurate, private and permitted to use.';}if(s.photoKeywords!==undefined&&!cleanPhotoKeywords(s.photoKeywords))errors[`${i}.photoKeywords`]='Use up to 8 photo keywords of at most 40 characters, with letters, numbers, spaces or hyphens only.';});
 return errors;
}
export function insertCmsCheckpoint(steps:GuideStep[],index:number) {
 if(steps.length>=10)return steps;
 const next=[...steps];next.splice(index+1,0,emptyCheckpoint());return next.map((s,i)=>({...s,checkpoint:{version:1 as const,noInstruction:s.checkpoint?.noInstruction??'',completion:i===next.length-1}}));
}
