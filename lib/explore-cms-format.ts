import type { GuideStep } from './explore';
import type { CmsLesson } from './explore-cms';
export function normalizeCmsSteps(steps: GuideStep[]): GuideStep[] {
 return steps.map((step,index)=>({...step,checkpoint:{version:1,noInstruction:step.checkpoint?.noInstruction??'',completion:index===steps.length-1}}));
}
export function moveCmsCheckpoint(steps:GuideStep[],from:number,to:number):GuideStep[] {
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=steps.length||to>=steps.length)return normalizeCmsSteps(steps);
 const next=[...steps];const [step]=next.splice(from,1);next.splice(to,0,step);return normalizeCmsSteps(next);
}
export function decodeCmsImport(text:string,defaults:CmsLesson):CmsLesson {
 if(new TextEncoder().encode(text).length>262144)throw Error('JSON exceeds 256 KiB.');
 const value=JSON.parse(text);const guide=value?.guide??value;
 if(!guide||guide.kind!=='guide'||typeof guide.title!=='string'||typeof guide.notice!=='string'||typeof guide.question!=='string'||!Array.isArray(guide.steps)||guide.steps.length<1||guide.steps.length>10||!guide.steps.every((s:GuideStep)=>s&&typeof s.heading==='string'&&typeof s.instruction==='string'&&typeof s.checkpoint?.noInstruction==='string'&&Array.isArray(s.sourceIds)))throw Error('Unsupported lesson JSON.');
 return value.guide?value:{...defaults,id:'imported-lesson',guide};
}

// Deliberately ASCII case folding: exact parity with the database alias key.
export const normalizeCmsAlias = (text: string) => text.trim().replace(/[A-Z]/g, letter => letter.toLowerCase());
