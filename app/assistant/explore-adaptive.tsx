'use client';
import AskCaregiver from './ask-caregiver';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Banner } from '@astryxdesign/core/Banner';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button } from '@astryxdesign/core/Button';
import { ChatMessage, ChatMessageBubble } from '@astryxdesign/core/Chat';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import CompanionBack from './companion-back';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { VStack } from '@astryxdesign/core/VStack';
import { ADAPTIVE_KEY, adaptiveAdvance, readAdaptiveState, guideCheckpoints, type AdaptiveState, type AdaptiveCheckpoint } from '@/lib/explore-adaptive';
import ExploreVisual from './explore-visual';
import CaregiverStepPhoto from './caregiver-step-photo';
import StepListen from './step-listen';
import { getLearnerCopy } from '@/lib/learner-copy';
import { getExploreCopy } from '@/lib/explore-copy';
import type { ExploreResult } from '@/lib/explore';
import type { SaveEnvelope } from '@/lib/explore-saved';
import type { ReactNode } from 'react';

type Config = { title?: string; scope: string; language: string; checkpoints: (AdaptiveCheckpoint & { visualId: string | null })[] };
export default function AdaptiveExplore({ scope, active, onExit, language, lesson, envelope, initialIndex = 0, initialFinished = false, onProgress, controls, preview = false, caregiverHelp = false, lessonPhotos = false }: {
 scope: string; active: boolean; onExit: () => void; language?: string | null; lesson?: ExploreResult; envelope?: SaveEnvelope;
 initialIndex?: number; initialFinished?: boolean; onProgress?: (index: number, finished: boolean) => void; controls?: ReactNode; preview?: boolean;
 /** Stage 2: show "Ask my caregiver" (admin switch features.caregiverHelp). */ caregiverHelp?: boolean;
 /** Stage 3: the parent's own matching photo above the lesson image (features.lessonPhotos). */ lessonPhotos?: boolean;
}) {
 // Review navigation is deliberately separate from persisted learning progress.
 const [review, setReview] = useState<'overview' | number | null>(null);
 const [config, setConfig] = useState<Config | null>(null);
 const [state, setState] = useState<AdaptiveState | null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [text, setText] = useState('');
 const controller = useRef<AbortController | null>(null); const heading = useRef<HTMLHeadingElement>(null); const answerButton = useRef<HTMLButtonElement>(null);
 const noAnswerButton = useRef<HTMLButtonElement>(null);
 const conversation = useRef<HTMLDivElement>(null);
 const followMessages = useRef(true);
 const initial = useRef({ index: initialIndex, finished: initialFinished });
 const c = getExploreCopy(language);
 const my = getLearnerCopy(config?.language ?? language).lang === 'my'; const t = (en: string, bur: string) => my ? bur : en;
 useEffect(() => {
 const abort = new AbortController();
 if (lesson && envelope) {
   const checkpoints = guideCheckpoints(lesson, true);
   const stored = preview ? null : readAdaptiveState(scope);
   const restored = stored?.lessonId === envelope.snapshot.id && checkpoints && stored.index < checkpoints.length && (!stored.complete || stored.index === checkpoints.length - 1) ? stored : null;
   if (checkpoints) queueMicrotask(() => { if (!abort.signal.aborted) {
     setConfig({ title: lesson.title, scope, language: envelope.snapshot.language, checkpoints: checkpoints.map(c => ({ ...c, visualId: c.visualId ?? null })) });
     setState(restored || { scope, lessonId: envelope.snapshot.id, index: initial.current.index, complete: initial.current.finished, answer: initial.current.finished ? 'yes' : null, popup: false, help: false, messages: [], updatedAt: Date.now() });
   } });
   else queueMicrotask(() => { if (!abort.signal.aborted) setError('load'); });
   return () => { abort.abort(); controller.current?.abort(); };
 }
 fetch('/api/companion/explore/adaptive', { cache: 'no-store', signal: abort.signal }).then(async response => {
 if (!response.ok) throw new Error(); const data: Config = await response.json(); if (data.scope !== scope) throw new Error();
 const stored = preview ? null : readAdaptiveState(scope);
 if (!abort.signal.aborted) { setConfig(data); setState((stored && !stored.lessonId ? stored : null) || { scope, index: 0, answer: null, popup: false, help: false, complete: false, messages: [], updatedAt: Date.now() }); }
 }).catch(() => { if (!abort.signal.aborted) setError('load'); });
 return () => { abort.abort(); controller.current?.abort(); };
 }, [scope, lesson, envelope, preview]);
 useEffect(() => { if (state && !preview) { try { sessionStorage.setItem(ADAPTIVE_KEY, JSON.stringify({ ...state, updatedAt: Date.now() })); } catch { /* In-memory navigation still works. */ } } }, [state, preview]);
 useEffect(() => { if (state && !preview) onProgress?.(state.index, state.complete); }, [state, onProgress, preview]);
 useEffect(() => { if (!active) controller.current?.abort(); }, [active]);
 useEffect(() => {
 if (!(state?.popup && !state.help && active)) { if (state?.help || !state?.answer) heading.current?.focus(); else (state.answer === 'no' ? noAnswerButton : answerButton).current?.focus(); }
 }, [state?.popup, state?.help, state?.index, state?.answer, active]);
 useEffect(() => { heading.current?.focus(); }, [review]);
 useEffect(() => {
 const back = (event: PopStateEvent) => { if (event.state?.careCompanionView === 'explore') setState(current => current ? { ...current, help: !!event.state?.careCompanionAdaptiveHelp && !!current.answer, popup: !!current.answer } : current); };
 window.addEventListener('popstate', back);
 return () => window.removeEventListener('popstate', back);
 }, []);
 useEffect(() => {
 if (state?.help && followMessages.current) conversation.current?.scrollTo({ top: conversation.current.scrollHeight });
 }, [state?.help, state?.messages, busy]);
 function openHelp() { if (preview) return; window.history.pushState({ ...window.history.state, careCompanionView: 'explore', careCompanionAdaptiveHelp: true }, ''); followMessages.current = true; update({ help: true }); }
 function returnToExplore() { controller.current?.abort(); update({ help: false }); if (window.history.state?.careCompanionAdaptiveHelp) window.history.back(); }
 function update(change: Partial<AdaptiveState>) { if (change.index !== undefined || (change.answer && change.answer !== state?.answer)) setText(''); setState(s => s ? { ...s, ...change } : s); setError(''); }
 function exit(clear: boolean) { controller.current?.abort(); if (clear && !preview) { try { sessionStorage.removeItem(ADAPTIVE_KEY); } catch {} } onExit(); }
 async function send() {
 if (preview || !state || !text.trim() || controller.current) return;
 const messages = [...state.messages, { role: 'user' as const, content: text.trim() }];
 if (messages.length > 15) { setError(t('This help session is full. Return to Explore and try again, or start fresh.', 'အကူအညီစကားဝိုင်း ပြည့်နေပါပြီ။ Explore သို့ ပြန်သွားပါ သို့မဟုတ် အသစ်စပါ။')); return; }
 const abort = new AbortController(); controller.current = abort; followMessages.current = true; setBusy(true); setError('');
 try {
 const response = await fetch('/api/companion/explore/adaptive', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkpoint: config!.checkpoints[state.index].id, answer: state.answer, messages, ...(envelope ? { envelope } : {}) }), signal: AbortSignal.any([abort.signal, AbortSignal.timeout(55000)]) });
 const data = await response.json(); if (!response.ok) throw new Error(data.code === 'daily_ai_limit' ? 'limit' : 'request');
 if (!abort.signal.aborted) { update({ messages: [...messages, { role: 'assistant', content: data.reply }] }); setText(''); }
 } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error && e.message === 'limit' ? t('Today’s AI limit has been reached. You can still return to the lesson.', 'ယနေ့ AI အသုံးပြုမှု ပြည့်နေပါပြီ။ သင်ခန်းစာသို့ ပြန်နိုင်ပါသည်။') : t('Help is unavailable. Please try again.', 'အကူအညီ မရသေးပါ။ ပြန်စမ်းပါ။')); }
 finally { if (controller.current === abort) { controller.current = null; setBusy(false); } }
 }
 const lessonTitle = config?.title || t('Google Maps · Find directions','Google Maps · လမ်းကြောင်းရှာရန်');
 // In the companion shell, leaving the lesson is the shell's back arrow (titled with the lesson). The admin preview
 // (no shell) keeps its own button.
 const leave = preview ? <Button size="lg" label={t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')} onClick={() => exit(true)} /> : null;
 const leaveArrow = active && !preview ? <CompanionBack title={lessonTitle} label={t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')} onClick={() => exit(true)} /> : null;
 if (!config || !state || state.scope !== scope || config.scope !== scope) return <section data-adaptive-explore lang={my ? 'my' : 'en'}><VStack gap={4}>
 {error ? <Banner role="alert" status="error" title={t('Unable to open this lesson.','သင်ခန်းစာကို ဖွင့်မရပါ။')} description={t('This may be a connection problem. Your place in the lesson is saved.','အင်တာနက် ပြဿနာ ဖြစ်နိုင်ပါသည်။ သင်ခန်းစာ၏ နေရာကို သိမ်းထားပါသည်။')} collapsible={false} /> : <><Text as="p" role="status">{t('Loading…','ဖွင့်နေသည်…')}</Text><Skeleton height={160} /></>}
 <HStack gap={3} wrap="wrap">{error && <Button variant="primary" size="lg" label={t('Try again','ပြန်ကြိုးစားမယ်')} onClick={() => window.location.reload()} />}<Button size="lg" label="Explore" onClick={() => exit(false)} /></HStack>
 </VStack></section>;
 const checkpoint = config.checkpoints[state.index];
 const explanation = state.answer ? checkpoint[state.answer] : ''
 const askProps = { language: (my ? 'my' : 'en') as 'en' | 'my', envelope, checkpointId: checkpoint.id, answer: state.answer, lessonTitle, step: state.index + 1, stepCount: config.checkpoints.length, question: checkpoint.question };
 if (review !== null) {
 const selected = typeof review === 'number' ? config.checkpoints[review] : null;
 return <section data-adaptive-explore lang={config.language}><VStack gap={4}>
 {leaveArrow}
 <Text as="p" data-adaptive-lesson-title className={preview ? undefined : "sr-only"}>{lessonTitle}</Text>
 <Heading level={2} accessibilityLevel={2} tabIndex={-1} ref={heading}>{selected ? selected.question : t('Lesson overview','သင်ခန်းစာ အကျဉ်းချုပ်')}</Heading>
 {selected ? <>
 {lessonPhotos && !preview && <CaregiverStepPhoto envelope={envelope} step={review as number} language={my ? 'my' : 'en'} />}
 <ExploreVisual media={selected.media} id={selected.visualId} language={config.language} />
 {lesson && lesson.sources.length > 0 && !lesson.steps[review as number].sourceIds.length && <Text as="p" color="secondary" data-explore-note>{c.briefUnchecked}</Text>}
 <Heading level={3} accessibilityLevel={3}>{t('If Yes','ဟုတ်ပါက')}</Heading><Text as="p">{selected.yes}</Text>
 <Heading level={3} accessibilityLevel={3}>{t('If No','မဟုတ်ပါက')}</Heading><Text as="p">{selected.no}</Text>
 {selected.safetyNote && <Banner status="warning" role="note" title={selected.safetyNote} collapsible={false} data-explore-safety />}
 <StepListen iconOnly title={selected.question} instruction={`${t('If Yes','ဟုတ်ပါက')}: ${selected.yes} ${t('If No','မဟုတ်ပါက')}: ${selected.no}`} safetyNote={selected.safetyNote} language={config.language} active={active} />
 <Button size="lg" label={t('Back to overview','အကျဉ်းချုပ်သို့ ပြန်ရန်')} onClick={() => setReview('overview')} />
 </> : <List listStyle="none" data-adaptive-overview>{config.checkpoints.map((item, index) => <ListItem key={item.id} label={item.question} onClick={() => setReview(index)} />)}</List>}
 {!lesson?.sources.length && lesson && <Text as="p" color="secondary" data-explore-note>{c.briefUnchecked}</Text>}
 <HStack as="nav" gap={3} wrap="wrap" aria-label={t('Review navigation','ပြန်ကြည့်ရန် လမ်းညွှန်')}>
 <Button size="lg" label={t('Back to lesson','သင်ခန်းစာသို့ ပြန်ရန်')} onClick={() => setReview(null)} />
 {leave}
 </HStack></VStack></section>;
 }

 const popupOpen = !!(state.popup && !state.help && active);
 return <section data-adaptive-explore data-adaptive-help={state.help ? 'true' : undefined} lang={config.language}><VStack gap={4}>
 {leaveArrow}
 {state.help ? <>
 <VStack as="header" gap={3} hAlign="start">
   <Button variant="primary" size="lg" icon={<Icon icon={ArrowLeft} />} label={t('Return to Explore','Explore သို့ ပြန်ရန်')} onClick={returnToExplore} />
   <Heading level={2} accessibilityLevel={2} tabIndex={-1} ref={heading}>{t('Step','အဆင့်')} {state.index+1}: {checkpoint.question}</Heading>
 </VStack>
 <VStack as="div" gap={3} role="log" aria-label={t('Help conversation','အကူအညီစကားဝိုင်း')} aria-live="polite" aria-relevant="additions text" ref={conversation} tabIndex={0} data-adaptive-conversation className="max-h-96 overflow-y-auto" onScroll={event => { const node = event.currentTarget; followMessages.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }}>
   <ChatMessage sender="assistant" name={t('Explore Help','Explore အကူအညီ')} data-adaptive-bubble="assistant"><ChatMessageBubble>{t('Let’s work on this together. What do you see on your screen right now?','အတူလုပ်ကြည့်ကြပါစို့။ ယခု မျက်နှာပြင်တွင် ဘာကိုတွေ့ပါသလဲ။')}</ChatMessageBubble></ChatMessage>
   {state.messages.map((m,i) => <ChatMessage sender={m.role} name={m.role === 'user' ? t('You','သင်') : t('Explore Help','Explore အကူအညီ')} data-adaptive-bubble={m.role} key={i}><ChatMessageBubble>{m.content}</ChatMessageBubble></ChatMessage>)}
   {busy && <><ChatMessage sender="user" name={t('You','သင်')} data-adaptive-bubble="user"><ChatMessageBubble>{text.trim()}</ChatMessageBubble></ChatMessage><Text as="p" role="status" color="secondary">{t('Thinking…','စဉ်းစားနေသည်…')}</Text></>}
 </VStack>
 <VStack as="form" gap={3} onSubmit={(e: FormEvent) => { e.preventDefault(); void send(); }} data-adaptive-composer>
   <TextArea label={t('Your message','သင့်စာ')} id="adaptive-help-input" rows={2} value={text} isDisabled={busy} isRequired onChange={value => setText(value.slice(0, 2000))} />
   <Button type="submit" variant="primary" size="lg" aria-label={t('Send message','စာပို့ရန်')} label={t('Send','ပို့ရန်')} isDisabled={busy || !text.trim()} />
 </VStack>
 <Text as="p" color="secondary" data-adaptive-privacy>{t('Do not send passwords, PINs or one-time codes.','စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။')}</Text>
 {caregiverHelp && !preview && <AskCaregiver {...askProps} />}
 {state.messages.length > 0 && <Button size="lg" isDisabled={busy} label={t('Start fresh help','အကူအညီစကားဝိုင်း အသစ်စရန်')} onClick={() => update({ messages: [] })} />}
 </> : <>
 <Text as="p" data-adaptive-lesson-title className={preview ? undefined : "sr-only"}>{lessonTitle}</Text>
 {controls}
 {lesson && !lesson.sources.length && <Text as="p" color="secondary" data-explore-note>{c.briefUnchecked}</Text>}
 {state.complete ? <><Heading level={2} accessibilityLevel={2} tabIndex={-1} ref={heading}>{t('Lesson complete','သင်ခန်းစာပြီးပါပြီ')}</Heading><Text as="p" role="status">{lesson ? c.endNote : t('You confirmed you checked a suitable route.','သင့်လျော်သောလမ်းကြောင်းကို စစ်ပြီးကြောင်း အတည်ပြုထားပါသည်။')}</Text><Button size="lg" label={t('Review','ပြန်ကြည့်ရန်')} onClick={() => setReview('overview')} /></> : <>
 <VStack gap={2}><Text as="p" aria-live="polite">{t('Step','အဆင့်')} {state.index+1} {t('of','/')} {config.checkpoints.length}</Text><ProgressBar value={state.index+1} max={config.checkpoints.length} label={t('Lesson progress','သင်ခန်းစာ တိုးတက်မှု')} isLabelHidden /></VStack>
 <Heading level={2} accessibilityLevel={2} id="howto-title" tabIndex={-1} ref={heading} data-adaptive-question>{checkpoint.question}</Heading>
 {lessonPhotos && !preview && <CaregiverStepPhoto envelope={envelope} step={state.index} language={my ? 'my' : 'en'} />}
 <ExploreVisual key={checkpoint.id} media={checkpoint.media} id={checkpoint.visualId} language={config.language} />
 {checkpoint.safetyNote && <Banner status="warning" role="note" title={checkpoint.safetyNote} collapsible={false} data-explore-safety />}
 {lesson && lesson.sources.length > 0 && !lesson.steps[state.index].sourceIds.length && <Text as="p" color="secondary" data-explore-note>{lesson.steps[state.index].visualIntent === 'open-app' && lesson.steps[state.index].application !== 'other' ? c.briefLimit : c.briefUnchecked}</Text>}
 <StepListen iconOnly safetyNote={checkpoint.safetyNote} title={checkpoint.question} instruction="" language={config.language} active={active && !state.popup} />
 <HStack gap={3} wrap="wrap" data-adaptive-answers><Button ref={answerButton} variant="primary" size="lg" label={t('Yes','ဟုတ်ပါသည်')} onClick={() => update({ answer: 'yes', popup: true, messages: state.answer === 'yes' ? state.messages : [] })} /><Button ref={noAnswerButton} size="lg" label={t('No','မဟုတ်ပါ')} onClick={() => update({ answer: 'no', popup: true, messages: state.answer === 'no' ? state.messages : [] })} /></HStack>
 </>}
 <HStack as="nav" gap={3} wrap="wrap" aria-label={t('Lesson navigation','သင်ခန်းစာ လမ်းညွှန်')}>
 {!state.complete && <Button size="lg" label={t('Review lesson','သင်ခန်းစာ ပြန်ကြည့်ရန်')} onClick={() => setReview('overview')} />}
 {!state.complete && <Button size="lg" isDisabled={state.index === 0} label={t('Back','နောက်သို့')} onClick={() => update({ index: state.index-1, answer: null, popup: false, messages: [] })} />}
 {leave}
 </HStack>
 </>}
 {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
 <BottomSheet isOpen={popupOpen} onOpenChange={next => { if (!next) update({ popup: false }); }} label={t('Try this','ဤသို့ လုပ်ကြည့်ပါ')} purpose="required" padding={5}>
 <VStack gap={4} data-adaptive-explanation>
 <Heading level={3} accessibilityLevel={3} id="adaptive-explanation-title">{t('Try this','ဤသို့ လုပ်ကြည့်ပါ')}</Heading><Text as="p" id="adaptive-explanation-text">{explanation}</Text>
 {state.popup && state.answer && checkpoint.popupVisuals?.[state.answer]?.visualId && <ExploreVisual key={`${checkpoint.id}:${state.answer}`} id={checkpoint.popupVisuals[state.answer].visualId} language={config.language} />}
 {checkpoint.safetyNote && <Banner status="warning" role="note" title={checkpoint.safetyNote} collapsible={false} data-explore-safety />}
 <StepListen iconOnly safetyNote={checkpoint.safetyNote} title="" instruction={explanation} language={config.language} active={popupOpen} />
 <VStack gap={3} data-adaptive-popup-actions><Button variant="primary" size="lg" width="100%" label={t('Okay','ကောင်းပါပြီ')} onClick={() => { setState(adaptiveAdvance(state, config.checkpoints.length)); setError(''); }} /><Button size="lg" width="100%" isDisabled={preview} label={t('Still need help','အကူအညီ လိုသေးသည်')} onClick={openHelp} />{caregiverHelp && !preview && <AskCaregiver {...askProps} onOpen={() => update({ popup: false })} />}</VStack>
 </VStack>
 </BottomSheet>
 </VStack></section>;
}
