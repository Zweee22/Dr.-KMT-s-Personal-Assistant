'use client';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { categoryLabels, insertCmsCheckpoint } from '@/lib/explore-cms-editor';
import { moveCmsCheckpoint } from '@/lib/explore-cms-format';
import type { CmsLesson } from '@/lib/explore-cms';
import type { GuideStep, LessonMedia } from '@/lib/explore';
import type { VisualAction, VisualApplication, VisualIntent } from '@/lib/explore-visuals';
import PhotoKeywordsField from '@/app/admin/explore/photo-keywords-field';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { DateInput } from '@astryxdesign/core/DateInput';
import { FileInput } from '@astryxdesign/core/FileInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import { VStack } from '@astryxdesign/core/VStack';

export type EditorVisual = { id: string; label: string; application: VisualApplication | 'any'; action: VisualAction; intent: VisualIntent };

export default function LessonEditorFields({ lesson, change, steps, uploadImage, visuals, errors = {}, warnings = [],
 caregiver = false, mediaBase = '/api/companion/explore/media', missingImages = [], onImageError, busy = false, readOnly = false,
 revision = 0, autoQuestions = false, setAutoQuestions, advanced, setAdvanced }: {
 lesson: CmsLesson;
 change: (lesson: CmsLesson) => void;
 steps: (steps: GuideStep[]) => void;
 uploadImage: (index: number, file: File) => Promise<void>;
 visuals: EditorVisual[];
 errors?: Record<string, string>;
 warnings?: string[];
 caregiver?: boolean;
 mediaBase?: string;
 missingImages?: string[];
 onImageError?: (key: string) => void;
 busy?: boolean;
 readOnly?: boolean;
 revision?: number;
 autoQuestions?: boolean;
 setAutoQuestions?: (value: boolean) => void;
 advanced?: boolean;
 setAdvanced?: (value: boolean) => void;
}) {
 const stepCount = lesson.guide.steps.length;
 const status = (key: string) => errors[key] ? { type: 'error' as const, message: errors[key] } : undefined;
 function editStep(index: number, key: 'heading'|'instruction'|'safetyNote'|'noInstruction', value: string) {
  steps(lesson.guide.steps.map((step, i) => i !== index ? step : key === 'noInstruction'
   ? { ...step, checkpoint: { ...step.checkpoint!, noInstruction: value } } : { ...step, [key]: value }));
 }
 function editMedia(index: number, patch: Partial<LessonMedia>) {
  steps(lesson.guide.steps.map((step, i) => i === index && step.media ? { ...step, media: { ...step.media, ...patch } } : step));
 }
 return (
   <fieldset disabled={busy||readOnly}><VisuallyHidden><legend>Lesson content</legend></VisuallyHidden>
    <VStack gap={5}>
    <Card padding={6}><VStack gap={5} maxWidth={720}>
     <Heading level={3} accessibilityLevel={2}>About this lesson</Heading>
     <FormLayout>
      <TextInput label="Lesson Title" value={lesson.guide.title} status={status('title')} onChange={text=>{const value=text.slice(0,180);change({...lesson,aliases:autoQuestions?[value]:lesson.aliases,guide:{...lesson.guide,title:value}});}}/>
      <Selector label="Category" value={lesson.topic} status={status('topic')} options={Object.entries(categoryLabels).map(([value,label])=>({value,label}))} onChange={value=>change({...lesson,topic:(value??lesson.topic) as CmsLesson['topic']})}/>
      <Selector label="Language" value={lesson.language} isDisabled={busy||readOnly||(!caregiver&&revision>0)} status={status('language')} options={[{value:'en',label:'English'},{value:'my',label:'Burmese'}]} onChange={value=>change({...lesson,language:(value??'en') as 'en'|'my'})}/>
     </FormLayout>
     {caregiver ? <TextArea label="Introductory guidance" isOptional maxLength={900} value={lesson.guide.notice} status={status('notice')} onChange={value=>change({...lesson,guide:{...lesson.guide,notice:value}})}/> : <Collapsible trigger={<Text weight="semibold">Advanced</Text>} isOpen={advanced} onOpenChange={setAdvanced}>
      <VStack gap={4} paddingBlockStart={3}>
       <TextArea label="Questions that open this lesson" description="Use one question per line. New lessons use their title by default. Existing matching questions are kept." value={lesson.aliases.join('\n')} status={status('aliases')} onChange={value=>{setAutoQuestions?.(false);change({...lesson,aliases:value.split('\n')});}}/>
       <DateInput label="Review this lesson by" value={(lesson.reviewDue||undefined) as ISODateString|undefined} status={status('reviewDue')} onChange={value=>change({...lesson,reviewDue:value??''})}/>
       <TextArea label="Additional lesson notes" maxLength={900} value={lesson.guide.notice} status={status('notice')} onChange={value=>change({...lesson,guide:{...lesson.guide,notice:value}})}/>
      </VStack>
     </Collapsible>}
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
      {!missingImages.includes(s.media.key) ? <AspectRatio ratio={s.media.width/s.media.height} fit="contain">
       {/* eslint-disable-next-line @next/next/no-img-element */}
       <img src={`${mediaBase}/${s.media.key}`} alt={s.media.alt} width={s.media.width} height={s.media.height} onError={onImageError ? () => onImageError(s.media!.key) : undefined}/>
      </AspectRatio> : <Text role="status">This illustration is unavailable. Choose a replacement.</Text>}
      <FormLayout>
       <TextArea label="Describe the image" description="Help someone understand the image without seeing it. Use the lesson’s language." maxLength={500} value={s.media.alt} status={status(`${i}.alt`)} onChange={value=>editMedia(i,{alt:value,reviewed:false})}/>
       <TextArea label="Image source and permission" maxLength={500} value={s.media.attribution} status={status(`${i}.attribution`)} onChange={value=>editMedia(i,{attribution:value,reviewed:false})}/>
       {!caregiver && <CheckboxInput label="I checked this image for accuracy, privacy and permission to use it." value={s.media.reviewed} status={status(`${i}.reviewed`)} onChange={checked=>editMedia(i,{reviewed:checked})}/>}
      </FormLayout>
      <HStack><Button onClick={()=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const next={...x};delete next.media;return next;}))} label="Remove image from checkpoint"/></HStack>
     </VStack>}
     {warnings.some(w=>w.startsWith(`Checkpoint ${i+1}:`))&&<Text type="supporting" color="secondary">The existing illustration may not be available for this question. Check Preview; the instructions remain usable without it.</Text>}
     <Collapsible trigger={<Text weight="semibold">More checkpoint options</Text>} defaultIsOpen={!!errors[`${i}.safetyNote`]}>
      <VStack gap={4} paddingBlockStart={3}>
       <TextArea label="Safety advice" isOptional maxLength={500} value={s.safetyNote??''} status={status(`${i}.safetyNote`)} onChange={value=>editStep(i,'safetyNote',value)}/>
       <Selector label="Existing illustration" description={caregiver ? "Uploaded images take priority." : "Uploaded images take priority. Removing an image here keeps the stored file and earlier lessons."} value={s.visualId===null?'text':s.visualId??'auto'} options={[{value:'auto',label:'Choose automatically when relevant'},{value:'text',label:'No illustration'},...(s.visualId&&!visuals.some(v=>v.id===s.visualId)?[{value:s.visualId,label:'Previously selected illustration — currently unavailable'}]:[]),...visuals.map(v=>({value:v.id,label:v.label}))]} onChange={value=>{const v=visuals.find(v=>v.id===value);steps(lesson.guide.steps.map((x,j)=>j!==i?x:v?{...x,visualId:v.id,action:v.action,application:v.application==='any'?x.application:v.application,visualIntent:v.intent}:{...x,visualId:value==='text'?null:undefined}));}}/>
       {!caregiver && <PhotoKeywordsField key={`${lesson.id}:${i}`} value={s.photoKeywords} disabled={readOnly} onChange={next=>steps(lesson.guide.steps.map((x,j)=>{if(j!==i)return x;const copy={...x};if(next)copy.photoKeywords=next;else delete copy.photoKeywords;return copy;}))}/>}
       {!caregiver&&errors[`${i}.photoKeywords`]&&<Banner status="error" title={errors[`${i}.photoKeywords`]} collapsible={false}/>}
      </VStack>
     </Collapsible>
     <HStack gap={2} wrap="wrap"><Button isDisabled={stepCount>=10} onClick={()=>steps(insertCmsCheckpoint(lesson.guide.steps,i))} label="Add Checkpoint"/><Button variant="destructive" isDisabled={stepCount===1} onClick={()=>steps(lesson.guide.steps.filter((_,j)=>j!==i))} label="Remove Checkpoint"/></HStack>
    </VStack></Card>)}
    </VStack>
   </fieldset>
 );
}
