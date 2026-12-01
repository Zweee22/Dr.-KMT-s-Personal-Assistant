'use client';
import AskCaregiver from './ask-caregiver';
import { useEffect, useRef, useState } from 'react';
import { AlertGlyph, ArrowLeft } from '@/app/ui/portal/line-art';
import { Sheet } from '@/app/ui/portal/kit';
import CompanionBack from './companion-back';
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
export default function AdaptiveExplore({ scope, active, onExit, language, lesson, envelope, initialIndex = 0, initialFinished = false, onProgress, controls, preview = false, previewLanguage, publicMediaBase, caregiverHelp = false, lessonPhotos = false }: {
 scope: string; active: boolean; onExit: () => void; language?: string | null; lesson?: ExploreResult; envelope?: SaveEnvelope;
 initialIndex?: number; initialFinished?: boolean; onProgress?: (index: number, finished: boolean) => void; controls?: ReactNode; preview?: boolean; previewLanguage?: "en" | "my"; publicMediaBase?: string;
 /** Stage 2: show "Ask my caregiver" (admin switch features.caregiverHelp). */ caregiverHelp?: boolean;
 /** Stage 3: the parent's own matching photo above the lesson image (features.lessonPhotos). */ lessonPhotos?: boolean;
}) {
 // Review navigation is deliberately separate from persisted learning progress.
 const [review, setReview] = useState<'overview' | number | null>(null);
 const [config, setConfig] = useState<Config | null>(null);
 const [state, setState] = useState<AdaptiveState | null>(null);
 const [error, setError] = useState('');
 const heading = useRef<HTMLHeadingElement>(null); const answerButton = useRef<HTMLButtonElement>(null);
 const noAnswerButton = useRef<HTMLButtonElement>(null);
 const initial = useRef({ index: initialIndex, finished: initialFinished });
 const privateGrant = envelope?.snapshot.curated?.privateGrant;
 const mediaBase = privateGrant ? `/api/companion/explore/private-media/${privateGrant}` : publicMediaBase;
 const publicMode = publicMediaBase !== undefined;
 const standalone = preview || publicMode;
 const c = getExploreCopy(language);
 const my = getLearnerCopy(config?.language ?? language).lang === 'my'; const t = (en: string, bur: string) => my ? bur : en;
 useEffect(() => {
 const abort = new AbortController();
 if (lesson && (envelope || publicMode)) {
   const checkpoints = guideCheckpoints(lesson, true);
   const stored = standalone ? null : readAdaptiveState(scope);
   const lessonId = envelope?.snapshot.id ?? scope;
   const restored = stored?.lessonId === lessonId && checkpoints && stored.index < checkpoints.length && (!stored.complete || stored.index === checkpoints.length - 1) ? stored : null;
   if (checkpoints) queueMicrotask(() => { if (!abort.signal.aborted) {
     setConfig({ title: lesson.title, scope, language: envelope?.snapshot.language ?? getLearnerCopy(language).lang, checkpoints: checkpoints.map(c => ({ ...c, visualId: c.visualId ?? null })) });
     setState(restored ? { ...restored, messages: [] } : { scope, lessonId, index: initial.current.index, complete: initial.current.finished, answer: initial.current.finished ? 'yes' : null, popup: false, help: false, messages: [], updatedAt: Date.now() });
   } });
   else queueMicrotask(() => { if (!abort.signal.aborted) setError('load'); });
   return () => { abort.abort(); };
 }
 queueMicrotask(() => { if (!abort.signal.aborted) setError('load'); });
 return () => abort.abort();
 }, [scope, lesson, envelope, standalone, publicMode, language]);
 useEffect(() => { if (state && !standalone) { try { sessionStorage.setItem(ADAPTIVE_KEY, JSON.stringify({ ...state, updatedAt: Date.now() })); } catch { /* In-memory navigation still works. */ } } }, [state, standalone]);
 useEffect(() => { if (state && !standalone) onProgress?.(state.index, state.complete); }, [state, onProgress, standalone]);
 useEffect(() => {
 if (!(state?.popup && !state.help && active)) { if (state?.help || !state?.answer) heading.current?.focus(); else (state.answer === 'no' ? noAnswerButton : answerButton).current?.focus(); }
 }, [state?.popup, state?.help, state?.index, state?.answer, active]);
 useEffect(() => { heading.current?.focus(); }, [review]);
 useEffect(() => {
 if (publicMode) return;
 const back = (event: PopStateEvent) => { if (event.state?.careCompanionView === 'explore') setState(current => current ? { ...current, help: !!event.state?.careCompanionAdaptiveHelp && !!current.answer, popup: !!current.answer } : current); };
 window.addEventListener('popstate', back);
 return () => window.removeEventListener('popstate', back);
 }, [publicMode]);
 function openHelp() { if (standalone) return; window.history.pushState({ ...window.history.state, careCompanionView: 'explore', careCompanionAdaptiveHelp: true }, ''); update({ help: true }); }
 function returnToExplore() { update({ help: false }); if (window.history.state?.careCompanionAdaptiveHelp) window.history.back(); }
 function update(change: Partial<AdaptiveState>) { setState(s => s ? { ...s, ...change } : s); setError(''); }
 function exit(clear: boolean) { if (clear && !standalone) { try { sessionStorage.removeItem(ADAPTIVE_KEY); } catch {} } onExit(); }
 const lessonTitle = config?.title || t('Google Maps · Find directions','Google Maps · လမ်းကြောင်းရှာရန်');
 // In the companion shell, leaving the lesson is the shell's back arrow (titled with the lesson). The admin preview
 // (no shell) keeps its own button.
 const leave = preview ? <button type="button" className="pt-btn is-ghost" onClick={() => exit(true)}>{t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')}</button> : null;
 const leaveArrow = active && !standalone ? <CompanionBack title={lessonTitle} label={t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')} onClick={() => exit(true)} /> : null;
 const safety = (note: string) => <p className="pt-notice is-warn" role="note" data-explore-safety><AlertGlyph />{note}</p>;
 if (!config || !state || state.scope !== scope || config.scope !== scope) return <section className="pt-player is-learner" data-adaptive-explore lang={my ? 'my' : 'en'}>
 {error ? <div className="pt-notice is-error" role="alert"><AlertGlyph /><div><p>{t('Unable to open this lesson.','သင်ခန်းစာကို ဖွင့်မရပါ။')}</p>{!publicMode && <p className="pt-meta">{t('This may be a connection problem. Your place in the lesson is saved.','အင်တာနက် ပြဿနာ ဖြစ်နိုင်ပါသည်။ သင်ခန်းစာ၏ နေရာကို သိမ်းထားပါသည်။')}</p>}</div></div>
   : <><p className="pt-meta" role="status">{t('Loading…','ဖွင့်နေသည်…')}</p><div className="pt-skel is-print" /></>}
 <div className="pt-row">{error && <button type="button" className="pt-btn is-primary" onClick={() => window.location.reload()}>{t('Try again','ပြန်ကြိုးစားမယ်')}</button>}<button type="button" className="pt-btn is-ghost" onClick={() => exit(false)}>Explore</button></div>
 </section>;
 const checkpoint = config.checkpoints[state.index];
 const explanation = state.answer ? checkpoint[state.answer] : ''
 const askProps = { language: (my ? 'my' : 'en') as 'en' | 'my', envelope, checkpointId: checkpoint.id, answer: state.answer, lessonTitle, step: state.index + 1, stepCount: config.checkpoints.length, question: checkpoint.question };
 const unchecked = <p className="pt-meta pt-player-note" data-explore-note>{c.briefUnchecked}</p>;
 if (review !== null) {
 const selected = typeof review === 'number' ? config.checkpoints[review] : null;
 return <section className="pt-player is-learner" data-adaptive-explore lang={config.language}>
 {leaveArrow}
 <p className={preview ? 'pt-meta' : 'pt-sr'} data-adaptive-lesson-title>{lessonTitle}</p>
 <h2 className="pt-player-question" tabIndex={-1} ref={heading}>{selected ? selected.question : t('Lesson overview','သင်ခန်းစာ အကျဉ်းချုပ်')}</h2>
 {selected ? <>
 {lessonPhotos && !standalone && <CaregiverStepPhoto envelope={envelope} step={review as number} language={my ? 'my' : 'en'} />}
 <ExploreVisual media={selected.media} publicMediaBase={mediaBase} previewLanguage={preview ? previewLanguage : undefined} id={selected.visualId} language={config.language} />
 {lesson && lesson.sources.length > 0 && !lesson.steps[review as number].sourceIds.length && unchecked}
 <div className="pt-yesno is-review">
   <div className="pt-review-card is-yes"><h3 className="pt-h3">{t('If Yes','ဟုတ်ပါက')}</h3><p>{selected.yes}</p></div>
   <div className="pt-review-card is-no"><h3 className="pt-h3">{t('If No','မဟုတ်ပါက')}</h3><p>{selected.no}</p></div>
 </div>
 {selected.safetyNote && safety(selected.safetyNote)}
 <StepListen localOnly={publicMode || !!privateGrant} iconOnly title={selected.question} instruction={`${t('If Yes','ဟုတ်ပါက')}: ${selected.yes} ${t('If No','မဟုတ်ပါက')}: ${selected.no}`} safetyNote={selected.safetyNote} language={config.language} active={active} />
 <div className="pt-row"><button type="button" className="pt-btn is-ghost" onClick={() => setReview('overview')}>{t('Back to overview','အကျဉ်းချုပ်သို့ ပြန်ရန်')}</button></div>
 </> : <ol className="pt-overview" data-adaptive-overview>{config.checkpoints.map((item, index) => <li key={item.id}><button type="button" className="pt-overview-step" onClick={() => setReview(index)}><span className="pt-step-num" aria-hidden="true">{index + 1}</span><span>{item.question}</span></button></li>)}</ol>}
 {!lesson?.sources.length && lesson && unchecked}
 <nav className="pt-player-nav" aria-label={t('Review navigation','ပြန်ကြည့်ရန် လမ်းညွှန်')}>
 <button type="button" className="pt-btn is-soft" onClick={() => setReview(null)}>{t('Back to lesson','သင်ခန်းစာသို့ ပြန်ရန်')}</button>
 {leave}
 </nav></section>;
 }

 const popupOpen = !!(state.popup && !state.help && active);
 const dismiss = () => update({ popup: false });
 const total = config.checkpoints.length;
 return <section className="pt-player is-learner" data-adaptive-explore data-adaptive-help={state.help ? 'true' : undefined} lang={config.language}>
 {leaveArrow}
 {state.help ? <>
 <header className="pt-stack">
   <div className="pt-row"><button type="button" className="pt-btn is-primary" aria-label={t('Return to Explore','Explore သို့ ပြန်ရန်')} onClick={returnToExplore}><ArrowLeft />{t('Return to Explore','Explore သို့ ပြန်ရန်')}</button></div>
   <h2 className="pt-player-question" tabIndex={-1} ref={heading}>{t('Step','အဆင့်')} {state.index+1}: {checkpoint.question}</h2>
 </header>
 <p className="pt-player-text">{explanation}</p>
 {checkpoint.safetyNote && safety(checkpoint.safetyNote)}
 <StepListen localOnly={publicMode || !!privateGrant} safetyNote={checkpoint.safetyNote} title={checkpoint.question} instruction={explanation} language={config.language} active={active} />
 <p className="pt-meta">{t('If your screen looks different, you can review the lesson or ask someone you trust for help.','သင့်မျက်နှာပြင် ကွာခြားနေပါက သင်ခန်းစာကို ပြန်ကြည့်ပါ သို့မဟုတ် ယုံကြည်ရသူထံ အကူအညီတောင်းပါ။')}</p>
 {caregiverHelp && !standalone && <AskCaregiver {...askProps} />}
 </> : <>
 <p className={preview ? 'pt-meta' : 'pt-sr'} data-adaptive-lesson-title>{lessonTitle}</p>
 {state.complete ? <div className="pt-player-done">
   <h2 className="pt-player-question" tabIndex={-1} ref={heading}>{t('Lesson complete','သင်ခန်းစာပြီးပါပြီ')}</h2>
   <div className="pt-strip is-done" role="img" aria-label={`${total} / ${total}`}>{Array.from({ length: Math.min(total, 12) }, (_, i) => <i key={i} className="is-done" />)}</div>
   <p className="pt-player-text" role="status">{lesson ? c.endNote : t('You confirmed you checked a suitable route.','သင့်လျော်သောလမ်းကြောင်းကို စစ်ပြီးကြောင်း အတည်ပြုထားပါသည်။')}</p>
   <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => setReview('overview')}>{t('Review','ပြန်ကြည့်ရန်')}</button></div>
 </div> : <>
 <div className="pt-player-progress">
   <p className="pt-label" aria-live="polite">{t('Step','အဆင့်')} {state.index+1} {t('of','/')} {total}</p>
   <progress className="pt-progress" value={state.index+1} max={total} aria-label={t('Lesson progress','သင်ခန်းစာ တိုးတက်မှု')} />
 </div>
 <h2 className="pt-player-question" id="howto-title" tabIndex={-1} ref={heading} data-adaptive-question>{checkpoint.question}</h2>
 {lessonPhotos && !standalone && <CaregiverStepPhoto envelope={envelope} step={state.index} language={my ? 'my' : 'en'} />}
 <ExploreVisual key={checkpoint.id} media={checkpoint.media} publicMediaBase={mediaBase} previewLanguage={preview ? previewLanguage : undefined} id={checkpoint.visualId} language={config.language} />
 {checkpoint.safetyNote && safety(checkpoint.safetyNote)}
 {lesson && lesson.sources.length > 0 && !lesson.steps[state.index].sourceIds.length && <p className="pt-meta pt-player-note" data-explore-note>{lesson.steps[state.index].visualIntent === 'open-app' && lesson.steps[state.index].application !== 'other' ? c.briefLimit : c.briefUnchecked}</p>}
 <StepListen localOnly={publicMode || !!privateGrant} iconOnly safetyNote={checkpoint.safetyNote} title={checkpoint.question} instruction="" language={config.language} active={active && !state.popup} />
 <div className="pt-answers" data-adaptive-answers>
   <button type="button" ref={answerButton} className="pt-answer is-yes" onClick={() => update({ answer: 'yes', popup: true, messages: state.answer === 'yes' ? state.messages : [] })}>{t('Yes','ဟုတ်ပါသည်')}</button>
   <button type="button" ref={noAnswerButton} className="pt-answer is-no" onClick={() => update({ answer: 'no', popup: true, messages: state.answer === 'no' ? state.messages : [] })}>{t('No','မဟုတ်ပါ')}</button>
 </div>
 </>}
 <nav className="pt-player-nav" aria-label={t('Lesson navigation','သင်ခန်းစာ လမ်းညွှန်')}>
 {!state.complete && <button type="button" className="pt-btn is-soft" onClick={() => setReview('overview')}>{t('Review lesson','သင်ခန်းစာ ပြန်ကြည့်ရန်')}</button>}
 {!state.complete && <button type="button" className="pt-btn is-ghost" disabled={state.index === 0} onClick={() => update({ index: state.index-1, answer: null, popup: false, messages: [] })}>{t('Back','နောက်သို့')}</button>}
 {leave}
 </nav>
 {/* Save and source notes come after the lesson, so the question is the first thing on screen. */}
 {controls}
 {lesson && !lesson.sources.length && unchecked}
 </>}
 {error && <p className="pt-notice is-error" role="alert">{error}</p>}
 {popupOpen && <Sheet label={t('Try this','ဤသို့ လုပ်ကြည့်ပါ')} onClose={dismiss} data-adaptive-explanation>
     <h3 className="pt-h2" id="adaptive-explanation-title">{t('Try this','ဤသို့ လုပ်ကြည့်ပါ')}</h3>
     <p className="pt-player-text" id="adaptive-explanation-text">{explanation}</p>
     {state.popup && state.answer && checkpoint.popupVisuals?.[state.answer]?.visualId && <ExploreVisual key={`${checkpoint.id}:${state.answer}`} id={checkpoint.popupVisuals[state.answer].visualId} language={config.language} />}
     {checkpoint.safetyNote && safety(checkpoint.safetyNote)}
     <StepListen localOnly={publicMode || !!privateGrant} iconOnly safetyNote={checkpoint.safetyNote} title="" instruction={explanation} language={config.language} active={popupOpen} />
     <div className="pt-stack" data-adaptive-popup-actions>
       <button type="button" className="pt-btn is-primary is-block pt-sheet-ok" autoFocus onClick={() => { setState(adaptiveAdvance(state, config.checkpoints.length)); setError(''); }}>{t('Okay','ကောင်းပါပြီ')}</button>
       {!publicMode && <button type="button" className="pt-btn is-ghost is-block" disabled={preview} onClick={openHelp}>{t('Still need help','အကူအညီ လိုသေးသည်')}</button>}
       {caregiverHelp && !standalone && <AskCaregiver {...askProps} />}
     </div>
 </Sheet>}
 </section>;
}
