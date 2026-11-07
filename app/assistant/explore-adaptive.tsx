'use client';
import { useEffect, useRef, useState } from 'react';
import { ADAPTIVE_KEY, adaptiveAdvance, readAdaptiveState, type AdaptiveState, type AdaptiveCheckpoint } from '@/lib/explore-adaptive';
import ExploreVisual from './explore-visual';
import StepListen from './step-listen';
import { getLearnerCopy } from '@/lib/learner-copy';

type Config = { scope: string; language: string; checkpoints: (AdaptiveCheckpoint & { visualId: string | null })[] };
export default function AdaptiveExplore({ scope, active, onExit, language }: { scope: string; active: boolean; onExit: () => void; language?: string | null }) {
 const [config, setConfig] = useState<Config | null>(null);
 const [state, setState] = useState<AdaptiveState | null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [text, setText] = useState('');
 const controller = useRef<AbortController | null>(null); const dialog = useRef<HTMLDialogElement>(null); const heading = useRef<HTMLHeadingElement>(null); const answerButton = useRef<HTMLButtonElement>(null);
 const noAnswerButton = useRef<HTMLButtonElement>(null);
 const conversation = useRef<HTMLDivElement>(null);
 const followMessages = useRef(true);
 const my = getLearnerCopy(config?.language ?? language).lang === 'my'; const t = (en: string, bur: string) => my ? bur : en;
 useEffect(() => {
 const abort = new AbortController();
 fetch('/api/companion/explore/adaptive', { cache: 'no-store', signal: abort.signal }).then(async response => {
 if (!response.ok) throw new Error(); const data: Config = await response.json(); if (data.scope !== scope) throw new Error();
 const stored = readAdaptiveState(scope);
 if (!abort.signal.aborted) { setConfig(data); setState(stored || { scope, index: 0, answer: null, popup: false, help: false, complete: false, messages: [], updatedAt: Date.now() }); }
 }).catch(() => { if (!abort.signal.aborted) setError('load'); });
 return () => { abort.abort(); controller.current?.abort(); };
 }, [scope]);
 useEffect(() => { if (state) { try { sessionStorage.setItem(ADAPTIVE_KEY, JSON.stringify({ ...state, updatedAt: Date.now() })); } catch { /* In-memory navigation still works. */ } } }, [state]);
 useEffect(() => { if (!active) controller.current?.abort(); }, [active]);
 useEffect(() => {
 if (state?.popup && !state.help && active) { if (!dialog.current?.open) dialog.current?.showModal(); }
 else { dialog.current?.close(); if (state?.help || !state?.answer) heading.current?.focus(); else (state.answer === 'no' ? noAnswerButton : answerButton).current?.focus(); }
 }, [state?.popup, state?.help, state?.index, state?.answer, active]);
 useEffect(() => {
 const back = (event: PopStateEvent) => { if (event.state?.careCompanionView === 'explore') setState(current => current ? { ...current, help: !!event.state?.careCompanionAdaptiveHelp && !!current.answer, popup: !!current.answer } : current); };
 window.addEventListener('popstate', back);
 return () => window.removeEventListener('popstate', back);
 }, []);
 useEffect(() => {
 if (state?.help && followMessages.current) conversation.current?.scrollTo({ top: conversation.current.scrollHeight });
 }, [state?.help, state?.messages, busy]);
 function openHelp() { window.history.pushState({ ...window.history.state, careCompanionView: 'explore', careCompanionAdaptiveHelp: true }, ''); followMessages.current = true; update({ help: true }); }
 function returnToExplore() { controller.current?.abort(); update({ help: false }); if (window.history.state?.careCompanionAdaptiveHelp) window.history.back(); }
 function update(change: Partial<AdaptiveState>) { if (change.index !== undefined || (change.answer && change.answer !== state?.answer)) setText(''); setState(s => s ? { ...s, ...change } : s); setError(''); }
 function exit(clear: boolean) { controller.current?.abort(); if (clear) { try { sessionStorage.removeItem(ADAPTIVE_KEY); } catch {} } onExit(); }
 async function send() {
 if (!state || !text.trim() || controller.current) return;
 const messages = [...state.messages, { role: 'user' as const, content: text.trim() }];
 if (messages.length > 15) { setError(t('This help session is full. Return to Explore and try again, or start fresh.', 'အကူအညီစကားဝိုင်း ပြည့်နေပါပြီ။ Explore သို့ ပြန်သွားပါ သို့မဟုတ် အသစ်စပါ။')); return; }
 const abort = new AbortController(); controller.current = abort; followMessages.current = true; setBusy(true); setError('');
 try {
 const response = await fetch('/api/companion/explore/adaptive', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkpoint: config!.checkpoints[state.index].id, answer: state.answer, messages }), signal: AbortSignal.any([abort.signal, AbortSignal.timeout(55000)]) });
 const data = await response.json(); if (!response.ok) throw new Error(data.code === 'daily_ai_limit' ? 'limit' : 'request');
 if (!abort.signal.aborted) { update({ messages: [...messages, { role: 'assistant', content: data.reply }] }); setText(''); }
 } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error && e.message === 'limit' ? t('Today’s AI limit has been reached. You can still return to the lesson.', 'ယနေ့ AI အသုံးပြုမှု ပြည့်နေပါပြီ။ သင်ခန်းစာသို့ ပြန်နိုင်ပါသည်။') : t('Help is unavailable. Please try again.', 'အကူအညီ မရသေးပါ။ ပြန်စမ်းပါ။')); }
 finally { if (controller.current === abort) { controller.current = null; setBusy(false); } }
 }
 if (!config || !state || state.scope !== scope || config.scope !== scope) return <section className="explore-guide adaptive-explore" lang={my ? 'my' : 'en'}><p role={error ? 'alert' : 'status'}>{error ? t('Unable to open this lesson.','သင်ခန်းစာကို ဖွင့်မရပါ။') : t('Loading…','ဖွင့်နေသည်…')}</p><button onClick={() => exit(false)}>Explore</button></section>;
 const checkpoint = config.checkpoints[state.index];
 const explanation = state.answer ? checkpoint[state.answer] : '';
 return <section className={`explore-guide adaptive-explore ${state.help ? 'adaptive-help' : ''}`} lang={config.language}>
 {state.help ? <>
 <header className="adaptive-help-header">
   <button type="button" className="explore-primary" aria-label={t('Return to Explore','Explore သို့ ပြန်ရန်')} onClick={returnToExplore}><span aria-hidden="true">← </span>{t('Return to Explore','Explore သို့ ပြန်ရန်')}</button>
   <h2 tabIndex={-1} ref={heading}>{t('Explore Help','Explore အကူအညီ')}</h2>
   <p className="adaptive-context">{t('Step','အဆင့်')} {state.index+1}: {checkpoint.question}</p>
 </header>
 <div className="adaptive-conversation" role="log" aria-label={t('Help conversation','အကူအညီစကားဝိုင်း')} aria-live="polite" aria-relevant="additions text" ref={conversation} tabIndex={0} onScroll={event => { const node = event.currentTarget; followMessages.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }}>
   <div className="adaptive-bubble adaptive-bubble-assistant"><span className="adaptive-speaker">{t('Explore Help','Explore အကူအညီ')}</span><p>{t('Let’s work on this together. What do you see on your screen right now?','အတူလုပ်ကြည့်ကြပါစို့။ ယခု မျက်နှာပြင်တွင် ဘာကိုတွေ့ပါသလဲ။')}</p></div>
   {state.messages.map((m,i) => <div className={`adaptive-bubble adaptive-bubble-${m.role}`} key={i}><span className="adaptive-speaker">{m.role === 'user' ? t('You','သင်') : t('Explore Help','Explore အကူအညီ')}</span><p>{m.content}</p></div>)}
   {busy && <><div className="adaptive-bubble adaptive-bubble-user"><span className="adaptive-speaker">{t('You','သင်')}</span><p>{text.trim()}</p></div><p role="status">{t('Thinking…','စဉ်းစားနေသည်…')}</p></>}
 </div>
 <form className="adaptive-composer" onSubmit={e => { e.preventDefault(); void send(); }}>
   <label htmlFor="adaptive-help-input">{t('Your message','သင့်စာ')}</label>
   <div className="adaptive-composer-row"><textarea id="adaptive-help-input" rows={1} maxLength={2000} value={text} disabled={busy} onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`; }} required />
   <button type="submit" className="explore-primary" aria-label={t('Send message','စာပို့ရန်')} disabled={busy || !text.trim()}>{t('Send','ပို့ရန်')}</button></div>
 </form>
 <p className="adaptive-privacy">{t('Do not send passwords, PINs or one-time codes.','စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။')}</p>
 {state.messages.length > 0 && <button type="button" className="adaptive-secondary-action" disabled={busy} onClick={() => update({ messages: [] })}>{t('Start fresh help','အကူအညီစကားဝိုင်း အသစ်စရန်')}</button>}
 </> : <>
 <p className="adaptive-lesson-title">{t('Google Maps · Find directions','Google Maps · လမ်းကြောင်းရှာရန်')}</p>
 {state.complete ? <><h2 tabIndex={-1} ref={heading}>{t('Lesson complete','သင်ခန်းစာပြီးပါပြီ')}</h2><p role="status">{t('You confirmed you checked a suitable route.','သင့်လျော်သောလမ်းကြောင်းကို စစ်ပြီးကြောင်း အတည်ပြုထားပါသည်။')}</p><button type="button" onClick={() => update({ complete: false })}>{t('Review','ပြန်ကြည့်ရန်')}</button></> : <>
 <div className="adaptive-progress"><p aria-live="polite">{t('Step','အဆင့်')} {state.index+1} {t('of','/')} {config.checkpoints.length}</p><progress value={state.index+1} max={config.checkpoints.length} aria-label={t('Lesson progress','သင်ခန်းစာ တိုးတက်မှု')} /></div>
 <h2 className="adaptive-question" id="howto-title" tabIndex={-1} ref={heading}>{checkpoint.question}</h2>
 <ExploreVisual key={checkpoint.id} id={checkpoint.visualId} language={config.language} />
 <div className="adaptive-listen"><StepListen iconOnly title={checkpoint.question} instruction="" language={config.language} active={active && !state.popup} /></div>
 <div className="adaptive-answers"><button type="button" ref={answerButton} className="explore-primary" onClick={() => update({ answer: 'yes', popup: true, messages: state.answer === 'yes' ? state.messages : [] })}>{t('Yes','ဟုတ်ပါသည်')}</button><button type="button" ref={noAnswerButton} className="explore-secondary" onClick={() => update({ answer: 'no', popup: true, messages: state.answer === 'no' ? state.messages : [] })}>{t('No','မဟုတ်ပါ')}</button></div>
 </>}
 <nav className="adaptive-navigation" aria-label={t('Lesson navigation','သင်ခန်းစာ လမ်းညွှန်')}>
 {!state.complete && <button type="button" className="adaptive-secondary-action" disabled={state.index === 0} onClick={() => update({ index: state.index-1, answer: null, popup: false, messages: [] })}>{t('Back','နောက်သို့')}</button>}
 <button type="button" className="adaptive-secondary-action" onClick={() => exit(true)}>{t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')}</button>
 </nav>
 </>}
 {error && <p role="alert">{error}</p>}
 <dialog className="adaptive-explanation" ref={dialog} aria-labelledby="adaptive-explanation-title" aria-describedby="adaptive-explanation-text" onCancel={e => { e.preventDefault(); update({ popup: false }); }}>
 <h3 id="adaptive-explanation-title">{t('Try this','ဤသို့ လုပ်ကြည့်ပါ')}</h3><p id="adaptive-explanation-text">{explanation}</p>
 <div className="adaptive-listen"><StepListen iconOnly title="" instruction={explanation} language={config.language} active={active && state.popup && !state.help} /></div>
 <div className="adaptive-popup-actions"><button type="button" className="explore-primary" autoFocus onClick={() => { setState(adaptiveAdvance(state)); setError(''); }}>{t('Okay','ကောင်းပါပြီ')}</button><button type="button" className="explore-secondary" onClick={openHelp}>{t('Still need help','အကူအညီ လိုသေးသည်')}</button></div>
 </dialog>
 </section>;
}
