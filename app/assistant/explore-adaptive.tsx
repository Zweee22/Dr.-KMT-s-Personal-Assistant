'use client';
import { useEffect, useRef, useState } from 'react';
import { ADAPTIVE_KEY, adaptiveAdvance, readAdaptiveState, type AdaptiveState, type AdaptiveCheckpoint } from '@/lib/explore-adaptive';
import ExploreVisual from './explore-visual';
import StepListen from './step-listen';

type Config = { scope: string; language: string; checkpoints: (AdaptiveCheckpoint & { visualId: string | null })[] };
export default function AdaptiveExplore({ scope, active, onExit }: { scope: string; active: boolean; onExit: () => void }) {
 const [config, setConfig] = useState<Config | null>(null);
 const [state, setState] = useState<AdaptiveState | null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [text, setText] = useState('');
 const controller = useRef<AbortController | null>(null); const dialog = useRef<HTMLDialogElement>(null); const heading = useRef<HTMLHeadingElement>(null); const answerButton = useRef<HTMLButtonElement>(null);
 const my = config?.language === 'my'; const t = (en: string, bur: string) => my ? bur : en;
 useEffect(() => {
 const abort = new AbortController();
 fetch('/api/companion/explore/adaptive', { cache: 'no-store', signal: abort.signal }).then(async response => {
 if (!response.ok) throw new Error(); const data: Config = await response.json(); if (data.scope !== scope) throw new Error();
 const stored = readAdaptiveState(scope);
 if (!abort.signal.aborted) { setConfig(data); setState(stored || { scope, index: 0, answer: null, popup: false, help: false, complete: false, messages: [], updatedAt: Date.now() }); }
 }).catch(() => { if (!abort.signal.aborted) setError('Unable to open this lesson. / သင်ခန်းစာကို ဖွင့်မရပါ။'); });
 return () => { abort.abort(); controller.current?.abort(); };
 }, [scope]);
 useEffect(() => { if (state) { try { sessionStorage.setItem(ADAPTIVE_KEY, JSON.stringify({ ...state, updatedAt: Date.now() })); } catch { /* In-memory navigation still works. */ } } }, [state]);
 useEffect(() => { if (!active) controller.current?.abort(); }, [active]);
 useEffect(() => {
 if (state?.popup && !state.help && active) dialog.current?.showModal();
 else { dialog.current?.close(); if (state?.popup) answerButton.current?.focus(); else heading.current?.focus(); }
 }, [state?.popup, state?.help, state?.index, active]);
 useEffect(() => {
 const back = (event: PopStateEvent) => { if (event.state?.careCompanionView === 'explore') setState(current => current ? { ...current, help: !!event.state?.careCompanionAdaptiveHelp && !!current.answer, popup: !!current.answer } : current); };
 window.addEventListener('popstate', back);
 return () => window.removeEventListener('popstate', back);
 }, []);
 function openHelp() { window.history.pushState({ ...window.history.state, careCompanionView: 'explore', careCompanionAdaptiveHelp: true }, ''); update({ help: true }); }
 function returnToExplore() { controller.current?.abort(); update({ help: false }); if (window.history.state?.careCompanionAdaptiveHelp) window.history.back(); }
 function update(change: Partial<AdaptiveState>) { setState(s => s ? { ...s, ...change } : s); setError(''); }
 function exit(clear: boolean) { controller.current?.abort(); if (clear) { try { sessionStorage.removeItem(ADAPTIVE_KEY); } catch {} } onExit(); }
 async function send() {
 if (!state || !text.trim() || controller.current) return;
 const messages = [...state.messages, { role: 'user' as const, content: text.trim() }];
 if (messages.length > 15) { setError(t('This help session is full. Return to Explore and try again, or start fresh.', 'အကူအညီစကားဝိုင်း ပြည့်နေပါပြီ။ Explore သို့ ပြန်သွားပါ သို့မဟုတ် အသစ်စပါ။')); return; }
 const abort = new AbortController(); controller.current = abort; setBusy(true); setError('');
 try {
 const response = await fetch('/api/companion/explore/adaptive', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkpoint: config!.checkpoints[state.index].id, answer: state.answer, messages }), signal: AbortSignal.any([abort.signal, AbortSignal.timeout(55000)]) });
 const data = await response.json(); if (!response.ok) throw new Error(data.code === 'daily_ai_limit' ? 'limit' : 'request');
 if (!abort.signal.aborted) { update({ messages: [...messages, { role: 'assistant', content: data.reply }] }); setText(''); }
 } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error && e.message === 'limit' ? t('Today’s AI limit has been reached. You can still return to the lesson.', 'ယနေ့ AI အသုံးပြုမှု ပြည့်နေပါပြီ။ သင်ခန်းစာသို့ ပြန်နိုင်ပါသည်။') : t('Help is unavailable. Please try again.', 'အကူအညီ မရသေးပါ။ ပြန်စမ်းပါ။')); }
 finally { if (controller.current === abort) { controller.current = null; setBusy(false); } }
 }
 if (!config || !state || state.scope !== scope || config.scope !== scope) return <section className="explore-guide"><p role="status">{error || 'Loading… / ဖွင့်နေသည်…'}</p><button onClick={() => exit(false)}>Explore</button></section>;
 const checkpoint = config.checkpoints[state.index];
 const explanation = state.answer ? checkpoint[state.answer] : '';
 return <section className="explore-guide" lang={config.language}>
 {state.help ? <>
 <button className="explore-primary" onClick={returnToExplore}>{t('Return to Explore','Explore သို့ ပြန်ရန်')}</button>
 <h2 tabIndex={-1} ref={heading}>{t('Help with this checkpoint','ဤအဆင့်အတွက် အကူအညီ')}</h2>
 <p>{checkpoint.question}</p><p>{t('Do not send passwords, PINs or one-time codes.','စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။')}</p><p>{t('Let’s work on this together. What do you see on your screen right now?','အတူလုပ်ကြည့်ကြပါစို့။ ယခု မျက်နှာပြင်တွင် ဘာကိုတွေ့ပါသလဲ။')}</p>
 <div role="log" aria-live="polite">{state.messages.map((m,i) => <p key={i}><strong>{m.role === 'user' ? t('You','သင်') : t('Explore Help','Explore အကူအညီ')}: </strong>{m.content}</p>)}</div>
 <form onSubmit={e => { e.preventDefault(); void send(); }}><label htmlFor="adaptive-help-input">{t('Your message','သင့်စာ')}</label><textarea id="adaptive-help-input" rows={2} maxLength={2000} value={text} disabled={busy} onChange={e => setText(e.target.value)} required /><button className="explore-primary" disabled={busy || !text.trim()}>{busy ? t('Please wait…','ခဏစောင့်ပါ…') : t('Send','ပို့ရန်')}</button></form>
 {state.messages.length > 0 && <button disabled={busy} onClick={() => update({ messages: [] })}>{t('Start fresh help','အကူအညီစကားဝိုင်း အသစ်စရန်')}</button>}
 </> : <>
 <button onClick={() => exit(false)}>{t('Pause and return to Explore','ခဏရပ်ပြီး Explore သို့ ပြန်ရန်')}</button>
 <h2 tabIndex={-1} ref={heading}>{t('Google Maps: Find directions','Google Maps: လမ်းကြောင်းရှာရန်')}</h2>
 {state.complete ? <><p role="status">{t('Lesson complete — you confirmed you checked a route.','လမ်းကြောင်းကို စစ်ပြီးကြောင်း အတည်ပြု၍ သင်ခန်းစာပြီးပါပြီ။')}</p><button onClick={() => update({ complete: false })}>{t('Review','ပြန်ကြည့်ရန်')}</button></> : <>
 <p aria-live="polite">{t('Checkpoint','အဆင့်')} {state.index+1} / {config.checkpoints.length}</p>
 <h3>{checkpoint.question}</h3><ExploreVisual key={checkpoint.id} id={checkpoint.visualId} language={config.language} />
 <StepListen title={checkpoint.question} instruction="" language={config.language} active={active && !state.popup} />
 <div className="explore-pagination"><button ref={answerButton} className="explore-primary" onClick={() => update({ answer: 'yes', popup: true, messages: state.answer === 'yes' ? state.messages : [] })}>{t('Yes','ဟုတ်ပါသည်')}</button><button className="explore-secondary" onClick={() => update({ answer: 'no', popup: true, messages: state.answer === 'no' ? state.messages : [] })}>{t('No','မဟုတ်ပါ')}</button></div>
 <button disabled={state.index === 0} onClick={() => update({ index: state.index-1, answer: null, popup: false, messages: [] })}>{t('Back','နောက်သို့')}</button>
 </>}
 <button onClick={() => exit(true)}>{t('Leave lesson','သင်ခန်းစာမှ ထွက်ရန်')}</button>
 </>}
 {error && <p role="alert">{error}</p>}
 <dialog ref={dialog} aria-labelledby="adaptive-explanation-title" onCancel={e => { e.preventDefault(); update({ popup: false }); }} style={{ maxWidth: 'min(90vw, 38rem)', maxHeight: '85dvh', overflow: 'auto', padding: '1.5rem', borderRadius: '1rem' }}>
 <h3 id="adaptive-explanation-title">{checkpoint.question}</h3><p>{explanation}</p>
 <StepListen title={checkpoint.question} instruction={explanation} language={config.language} active={active && state.popup && !state.help} />
 <div className="explore-pagination"><button className="explore-primary" autoFocus onClick={() => { setState(adaptiveAdvance(state)); setError(''); }}>{t('Okay','ကောင်းပါပြီ')}</button><button className="explore-secondary" onClick={openHelp}>{t('Still need help','အကူအညီ လိုသေးသည်')}</button></div>
 </dialog>
 </section>;
}
