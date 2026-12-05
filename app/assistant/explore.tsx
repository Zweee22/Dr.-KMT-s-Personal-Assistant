"use client";
import SharedLessons from "./shared-lessons";
import { useEffect, useRef, useState, useCallback } from "react";
import type { FormEvent } from "react";
import { appendClarification } from "@/lib/explore-clarification";
import { getExploreCopy } from "@/lib/explore-copy";
import { parseGuide, type ExploreDevice, type ExploreResult } from "@/lib/explore";
import type { SaveEnvelope, SavedGuideSummary, SavedSnapshot } from "@/lib/explore-saved";
import { clearActiveGuide, readActiveGuide, writeActiveGuide, type ActiveGuide } from "@/lib/explore-session";
import ExploreVisual from "./explore-visual";
import { AlertGlyph, ArrowRight, BookGlyph, InfoGlyph, SearchGlyph, TopicArt, topicFromTitle } from "@/app/ui/portal/line-art";
import CompanionBack from "./companion-back";
import CaregiverStepPhoto from "./caregiver-step-photo";
import Link from "next/link";
import ExploreNoResults from "./explore-no-results";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreVisual, isExploreVisualCompatible } from "@/lib/explore-visuals";
import { takeExploreStartShare, takeExploreStartTask } from "@/lib/explore-start";
import StepListen from "./step-listen";
import VoiceInput from "./voice-input";
import AdaptiveExplore from "./explore-adaptive";
import { guideCheckpoints } from "@/lib/explore-adaptive";

export default function Explore({ language, active, onHome, onAskAi, scope, caregiverHelp = false, lessonPhotos = false, voiceEnabled = false }: {
  /** "Ask the AI instead": opens the chat with this question ready to review (the guide could not be made). */ onAskAi?: (question: string) => void;
  scope?: string; onHome: () => void; language?: string | null; active: boolean; caregiverHelp?: boolean; lessonPhotos?: boolean; /** settings.voice.enabled: off skips the AI voice request. */ voiceEnabled?: boolean;
}) {
  const c = getExploreCopy(language);
  const [task, setTask] = useState("");
  const [device] = useState<ExploreDevice>("unknown");
  const [country] = useState("");
  const [answer, setAnswer] = useState("");
  const [clarifications, setClarifications] = useState("");
  const [result, setResult] = useState<ExploreResult | null>(null);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController | null>(null);
  const savedRequest = useRef<AbortController | null>(null);
  const focus = () => requestAnimationFrame(() => { heading.current?.focus(); heading.current?.closest("[data-learning-surface]")?.scrollTo({ top: 0 }); });
  useEffect(() => {
    if (!active) { request.current?.abort(); }
    return () => { request.current?.abort(); };
  }, [active]);
  useEffect(() => { if (active) focus(); }, [active]);

  function cancel() { request.current?.abort(); request.current = null; setBusy(false); }
  async function search(nextTask = task, clarification = "", recommendationId?: string) {
    if (request.current || savedRequest.current || !nextTask.trim()) return;
    const continuing = result?.kind === "clarification" && nextTask === task && Boolean(clarification.trim());
    const combined = continuing ? appendClarification(clarifications, result.question, clarification) : "";
    if (combined === null) { setError(c.input); return; }
    if (!continuing) { setClarifications(""); setAnswer(""); }
    const controller = new AbortController(); request.current = controller;
    clearActiveGuide();
    setTask(nextTask); setBusy(true); setError("");
    try {
      const response = await fetch("/api/companion/explore", { method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: recommendationId ? "Open shared lesson" : nextTask, device, country, clarification: combined, recommendationId }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]) });
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error(c.error);
      const data = await response.json();
      if (!response.ok) throw new Error(data.code === "missing" ? c.sharedMissing : data.code === "daily_ai_limit" ? c.limit : data.code === "access" ? c.access : data.code === "input" ? c.input : c.error);
      // Validate the response before rendering; sources always originate from the server registry.
      if (!Array.isArray(data.sources) || data.sources.length > 4 || !data.sources.every((source: Record<string, unknown>) =>
        typeof source.id === "string" && typeof source.label === "string" && typeof source.checkedAt === "string"
        && typeof source.url === "string" && (/^https:\/\/(support\.google\.com|support\.apple\.com)\//.test(source.url) || (source.id === "payment-safety-ftc" && source.url === "https://consumer.ftc.gov/articles/online-shopping")))) throw new Error(c.error);
      const content = parseGuide(data, data.sources.map((source: { id: string }) => source.id));
      if (!content) throw new Error(c.error);
      if (request.current !== controller || controller.signal.aborted) return;
      const steps = content.steps.map((step, i) => {
        const candidate = getExploreVisual(data.steps[i].visualId);
        return { ...step, visualId: candidate && isExploreVisualCompatible(candidate, step.action ?? "none", step.application ?? "other", step.visualIntent) ? candidate.id : null };
      });
      setSaveEnvelope(data.saveEnvelope ?? null); setSavedId(null); setContentLanguage(data.saveEnvelope?.snapshot.language ?? language ?? "en"); setHistorical(false); setSavedMessage("");
      setClarifications(combined); setResult({ ...content, steps, sources: data.sources }); setIndex(0); setFinished(false); setAnswer(""); focus();
    } catch (failure) {
      if (request.current === controller && !controller.signal.aborted) setError(failure instanceof Error && [c.error, c.limit, c.access, c.input, c.sharedMissing].includes(failure.message) ? failure.message : c.error);
    } finally { if (request.current === controller) { request.current = null; setBusy(false); } }
  }
  function move(next: number) { setIndex(next); setFinished(false); focus(); }

  const [saveEnvelope, setSaveEnvelope] = useState<SaveEnvelope | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [contentLanguage, setContentLanguage] = useState<string | null>(null);
  const [savedList, setSavedList] = useState<SavedGuideSummary[]>([]);
  const [savedBusy, setSavedBusy] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [savedFailed, setSavedFailed] = useState(false);
  const [savedReload, setSavedReload] = useState(0);
  const [historical, setHistorical] = useState(false);
  async function savedFetch(method: string, body?: object, id?: string, signal?: AbortSignal) {
    const response = await fetch(`/api/companion/explore/saved${id ? `?id=${encodeURIComponent(id)}` : ""}`, {
      method, credentials: "same-origin", cache: "no-store", signal,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.code === "limit" ? c.savedLimit : c.savedError);
    return data;
  }
  useEffect(() => {
    if (!active || result) return;
    const controller = new AbortController();
    savedFetch("GET", undefined, undefined, controller.signal).then(data => { if (!controller.signal.aborted) { setSavedList(data.guides); setSavedFailed(false); setSavedMessage(""); } })
      .catch(() => { if (!controller.signal.aborted) { setSavedMessage(c.savedError); setSavedFailed(true); } })
      .finally(() => { if (!controller.signal.aborted) setSavedBusy(false); });
    return () => controller.abort();
    // Load only when entering the starting view; no generation or automatic saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, !!result, savedReload]);
  useEffect(() => () => savedRequest.current?.abort(), []);
  async function updateSaved(operation: "save" | "remove" | "open", id?: string) {
    if (savedRequest.current || request.current) return;
    const controller = new AbortController(); savedRequest.current = controller;
    setSavedBusy(true); setSavedMessage(""); setSavedFailed(false);
    try {
      if (operation === "open" && id) {
        const data = await savedFetch("GET", undefined, id, controller.signal);
        const snapshot = data.snapshot as SavedSnapshot;
        const parsed = parseGuide(snapshot.guide, snapshot.guide.sources.map(source => source.id));
        if (!parsed || parsed.kind !== "guide" || !["en", "my"].includes(snapshot.language)) throw new Error(c.savedError);
        try { sessionStorage.removeItem("care-companion:adaptive-explore:v1"); } catch {}
        setResult({ ...parsed, sources: snapshot.guide.sources, steps: parsed.steps.map((step, i) => ({ ...step, visualId: snapshot.guide.steps[i].visualId })) });
        setContentLanguage(snapshot.language); setSavedId(id); setSaveEnvelope(data.saveEnvelope); setHistorical(true); setIndex(0); setFinished(false); setError(""); focus();
      } else if (operation === "save" && saveEnvelope) {
        const data = await savedFetch("POST", saveEnvelope, undefined, controller.signal);
        setSavedId(data.id); setSavedMessage(c.savedSuccess);
      } else if (operation === "remove" && id) {
        await savedFetch("DELETE", { id }, undefined, controller.signal);
        setSavedList(current => current.filter(guide => guide.id !== id));
        if (savedId === id) setSavedId(null);
        setSavedMessage(c.removedSuccess);
      }
    } catch (failure) { if (!controller.signal.aborted) { setSavedFailed(true); setSavedMessage(failure instanceof Error && failure.message === c.savedLimit ? c.savedLimit : c.savedError); } }
    finally { if (savedRequest.current === controller) { savedRequest.current = null; setSavedBusy(false); } }
  }
  function backToExplore() {
    clearActiveGuide();
    setClarifications(""); setAnswer("");
    setResult(null); setIndex(0); setFinished(false); setSavedId(null); setSaveEnvelope(null); setHistorical(false); setSavedMessage(""); setError(""); focus();
  }
  const [resumeChecked, setResumeChecked] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const [resumeAttempt, setResumeAttempt] = useState(0);
  const privateProgress = useRef<ActiveGuide | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const fallback = privateProgress.current;
    const stored = scope ? readActiveGuide(scope) ?? (fallback?.scope === scope ? fallback : null) : null;
    if (!stored) { Promise.resolve().then(() => { if (!controller.signal.aborted) setResumeChecked(true); }); return () => controller.abort(); }
    void (async () => {
      try {
        const response = await fetch("/api/companion/explore/active", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(stored.privateGrant ? { scope, privateGrant: stored.privateGrant, savedId: stored.savedId } : { scope, envelope: stored.envelope }), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]) });
        if (controller.signal.aborted) return;
        if (!response.ok) { if ([400, 401, 403].includes(response.status)) { clearActiveGuide(); privateProgress.current = null; setResult(null); setSaveEnvelope(null); return; } throw new Error("Resume unavailable"); }
        const data = await response.json();
        const snapshot = data.snapshot as SavedSnapshot;
        const parsed = parseGuide(snapshot.guide, snapshot.guide.sources.map(source => source.id));
        if (!parsed || parsed.kind !== "guide" || stored.index >= parsed.steps.length) { clearActiveGuide(); return; }
        if (controller.signal.aborted) return;
        setResult({ ...parsed, sources: snapshot.guide.sources, steps: parsed.steps.map((step, i) => ({ ...step, visualId: snapshot.guide.steps[i].visualId })) });
        setSaveEnvelope(data.saveEnvelope); setSavedId(stored.savedId); setContentLanguage(snapshot.language); setHistorical(stored.historical);
        setIndex(stored.index); setFinished(stored.finished); focus();
      } catch { if (!controller.signal.aborted) setResumeError(true); /* Keep the entry for validation retry, never regeneration. */ }
      finally { if (!controller.signal.aborted) setResumeChecked(true); }
    })();
    return () => controller.abort();
  }, [scope, resumeAttempt]);
  const wasActive = useRef(active);
  const activePrivateGrant = saveEnvelope?.snapshot.curated?.privateGrant;
  useEffect(() => {
    const returning = active && !wasActive.current;
    wasActive.current = active;
    if (!activePrivateGrant || !active) return;
    function recheck() {
      if (document.visibilityState !== "visible") return;
      setResumeChecked(false);
      setResumeError(false);
      setResumeAttempt(attempt => attempt + 1);
    }
    let cancelled = false;
    if (returning) queueMicrotask(() => { if (!cancelled) recheck(); });
    document.addEventListener("visibilitychange", recheck);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", recheck); };
  }, [activePrivateGrant, active]);
  useEffect(() => {
    if (!activePrivateGrant) privateProgress.current = null;
    if (!resumeChecked || !scope || result?.kind !== "guide" || !saveEnvelope) return;
    const progress = { scope, index, finished, savedId, historical, updatedAt: Date.now() };
    const state = activePrivateGrant ? { ...progress, privateGrant: activePrivateGrant } : { ...progress, envelope: saveEnvelope };
    if (activePrivateGrant) privateProgress.current = state;
    writeActiveGuide(state);
  }, [resumeChecked, scope, result, saveEnvelope, index, finished, savedId, historical, activePrivateGrant]);
  // A featured lesson tapped on Home starts straight away (lib/explore-start.ts); taken once, after the saved-guide check.
  useEffect(() => {
    if (!active || (scope && !resumeChecked)) return;
    const startTask = takeExploreStartTask();
    const shareId = takeExploreStartShare?.() || undefined; // a lesson the caregiver shared, opened from Home
    if (startTask) queueMicrotask(() => void search(startTask, "", shareId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scope, resumeChecked]);
  const recordProgress = useCallback((next: number, complete: boolean) => { setIndex(next); setFinished(complete); }, [setIndex, setFinished]);
  const step = result?.steps[index];
  const guideUnchecked = result?.kind === "guide" && result.sources.length === 0;
  if (scope && (!resumeChecked || resumeError)) return <section className="pt-stack is-learner-screen" data-explore-guide aria-busy={!resumeChecked}>
    <p className="pt-player-text" role={resumeError ? "alert" : "status"}>{resumeError ? c.resumeUnavailable : c.restoringGuide}</p>
    <div className="pt-row">
      {resumeError && <button type="button" className="pt-btn is-primary" onClick={() => { setResumeError(false); setResumeChecked(false); setResumeAttempt(current => current + 1); }}>{c.retry}</button>}
      <button type="button" className="pt-btn is-ghost" onClick={() => { clearActiveGuide(); onHome(); }}>{c.goHome}</button>
    </div>
  </section>;
  if (scope && result?.kind === 'guide' && saveEnvelope && guideCheckpoints(result)) return <AdaptiveExplore key={saveEnvelope.snapshot.id} caregiverHelp={caregiverHelp} lessonPhotos={lessonPhotos} voiceEnabled={voiceEnabled} scope={scope} active={active} language={contentLanguage ?? language} lesson={result} envelope={saveEnvelope} initialIndex={index} initialFinished={finished} onProgress={recordProgress} onExit={backToExplore} controls={<div className="pt-stack" data-explore-saved-controls>
    <div className="pt-row"><button type="button" className="pt-btn is-ghost" disabled={savedBusy} aria-pressed={!!savedId} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)}>{savedId ? c.saved : c.save}</button></div>
    {historical && <p className="pt-meta" data-explore-note>{c.historical}</p>}
    {savedMessage && <p className="pt-meta" role={savedFailed ? "alert" : "status"}>{savedMessage}</p>}
  </div>} />;
  // The error sits right under the question box when there is no guide yet (so it is seen without scrolling), else at the end.
  const errorBanner = error ? <div className="pt-notice is-error" role="alert" data-explore-error><AlertGlyph /><div className="pt-stack is-tight"><p>{error}</p>
    {error === c.access ? <Link href="/companion" className="pt-btn is-soft">{c.reconnect}</Link>
      : <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => void search(task, result?.kind === "clarification" ? answer : "")}>{c.retry}</button>
        {onAskAi && error === c.error && task.trim() && <button type="button" className="pt-btn is-ghost" onClick={() => onAskAi(task.trim())} data-explore-ask-ai>{c.askAiInstead}</button>}</div>}
  </div></div> : null;
  return <section className="pt-explore" data-explore-guide aria-labelledby="howto-title" aria-busy={busy}>
    {/* A lesson is an inner screen: the shell shows its back arrow and title, so the heading is for screen readers only. */}
    {active && result?.kind === "guide" && <CompanionBack title={result.title} label={c.back} onClick={backToExplore} />}
    <h2 id="howto-title" tabIndex={-1} ref={heading} className={result?.kind === "guide" ? "pt-sr" : "pt-h1 pt-explore-title"}><span lang={result ? contentLanguage ?? undefined : undefined}>{result?.title || c.heading}</span></h2>
    {!result && <p className="pt-lede" data-explore-subtitle>{c.headingHelp}</p>}
    {!result && <>
      <form className="pt-explore-ask" data-explore-ask onSubmit={(event: FormEvent) => { event.preventDefault(); if (!task.trim()) { document.getElementById("explore-task")?.focus(); return; } void search(); }}>
        <SearchGlyph className="pt-explore-glyph" />
        <textarea id="explore-task" className="pt-explore-input" aria-label={c.heading} placeholder={c.placeholder} value={task} disabled={busy} rows={2} data-max-rows={4}
          onChange={event => setTask(event.target.value.slice(0, 1000))}
          onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void search(); } }} />
        <div className="pt-explore-actions">
          {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setTask(current => `${current}${current.trim() ? " " : ""}${text}`.slice(0, 1000))} />}
          <button type="submit" className="pt-btn is-primary pt-explore-go" aria-label={c.show} disabled={busy}>{c.show}<ArrowRight /></button>
        </div>
      </form>
      {errorBanner}
      <p className="pt-meta" data-explore-note>{c.voice}</p>
      <section className="pt-stack" aria-labelledby="explore-suggestions-heading">
        <h3 className="pt-h2" id="explore-suggestions-heading">{c.suggestions}</h3>
        <div className="pt-grid is-prints" data-explore-suggestions>{[[c.maps, "How do I use Google Maps?"], [c.translate, "How do I use Google Translate?"]].map(([label, query]) => {
          const topic = topicFromTitle(query);
          return <button key={query} type="button" className="pt-card is-snapshot pt-print-button" aria-label={label} disabled={busy} onClick={() => void search(query)}>
            <span className="pt-pic" data-topic={topic}><TopicArt topic={topic} /></span><span className="pt-h3">{label}</span>
          </button>;
        })}</div>
      </section>
      {active && scope && <SharedLessons language={language} busy={busy || savedBusy} onOpen={(id, title) => void search(title, "", id)} />}
      <section className="pt-stack" aria-labelledby="saved-guides-heading" data-explore-saved>
        <h3 className="pt-h2" id="saved-guides-heading">{c.savedHeading}</h3>
        {savedBusy ? <div className="pt-stack" role="status" aria-label={c.savedLoading}><div className="pt-skel is-row" /><div className="pt-skel is-row" /></div> : !savedList.length && !savedFailed ? <div className="pt-saved-empty"><span className="pt-pic" data-topic="other"><BookGlyph /></span><p className="pt-player-text">{c.savedEmpty}</p></div> : null}
        {savedFailed && <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => setSavedReload(current => current + 1)}>{c.retry}</button></div>}
        {savedList.length > 0 && <ul className="pt-saved" data-saved-list>{savedList.map(guide => <li key={guide.id}>
          <button type="button" className="pt-saved-open" disabled={savedBusy || busy} onClick={() => void updateSaved("open", guide.id)} data-saved-open aria-describedby={`saved-on-${guide.id}`}><span className="pt-pic" data-topic={topicFromTitle(guide.title)}><TopicArt topic={topicFromTitle(guide.title)} /></span><span lang={guide.language}>{guide.title}</span></button>
          <span className="pt-meta pt-saved-date" id={`saved-on-${guide.id}`}>{c.savedOn} {new Date(guide.saved_at).toLocaleDateString(getLearnerCopy(language).lang === "my" ? "my-MM" : "en-GB", { day: "numeric", month: "short" })}</span>
          <button type="button" className="pt-btn is-ghost" disabled={savedBusy || busy} aria-label={`${c.removeSaved}: ${guide.title}`} onClick={() => void updateSaved("remove", guide.id)}>{c.removeSaved}</button>
        </li>)}</ul>}
      </section>
      <p className="pt-meta" data-explore-note>{c.privacy}</p>
    </>}
    {result?.notice && (result.kind !== "guide" || result.legacyNotice) && <p className="pt-notice is-info" role="status" data-explore-notice><InfoGlyph />{result.notice}</p>}
    {result?.kind === "clarification" && <form className="pt-stack" onSubmit={(event: FormEvent) => { event.preventDefault(); void search(task, answer); }}>
      <h3 className="pt-h2">{c.clarification}</h3><p className="pt-player-text">{result.question}</p>
      <div className="pt-field"><label className="pt-label" htmlFor="explore-answer">{c.answer}</label><textarea id="explore-answer" className="pt-textarea" rows={2} value={answer} disabled={busy} required aria-required onChange={event => setAnswer(event.target.value.slice(0, 1000))} /></div>
      {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setAnswer(current => `${current} ${text}`.trim().slice(0, 1000))} />}
      <div className="pt-row"><button type="submit" className="pt-btn is-primary" disabled={busy || !answer.trim()}>{c.continue}</button></div>
    </form>}
    {result?.kind === "unavailable" && <><h3 className="pt-h2">{c.unavailable}</h3><p className="pt-player-text">{result.question}</p>
      <ExploreNoResults task={task} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} onSearch={query => void search(query)} onNewSearch={backToExplore} />
      {onAskAi && task.trim() && <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => onAskAi(task.trim())} data-explore-ask-ai>{c.askAiInstead}</button></div>}</>}
    {savedMessage && <p className="pt-meta" role={savedFailed ? "alert" : "status"}>{savedMessage}</p>}
    {result?.kind === "guide" && step && <>
      <div className="pt-row" data-explore-saved-controls>
        {(savedId || saveEnvelope) && <button type="button" className="pt-btn is-ghost" disabled={savedBusy} aria-pressed={!!savedId} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)}>{savedId ? c.saved : c.save}</button>}
      </div>
      {historical && <p className="pt-meta" data-explore-note>{c.historical}</p>}
      {guideUnchecked && <p className="pt-meta" data-explore-note>{c.briefUnchecked}</p>}
      {finished ? <div className="pt-player-done" role="status" data-explore-step><h3 className="pt-h2">{c.end}</h3><p className="pt-player-text">{c.endNote}</p><div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => move(result.steps.length - 1)}>{c.review}</button></div></div>
        : <article lang={contentLanguage ?? undefined} aria-labelledby="current-step-heading" className="pt-player" data-explore-step>
          <div className="pt-player-progress">
            <p className="pt-label" aria-live="polite" data-explore-counter>{c.step} {index + 1} {c.of} {result.steps.length}</p>
            <progress className="pt-progress" value={index + 1} max={result.steps.length} aria-label={`${c.step} ${index + 1} ${c.of} ${result.steps.length}`} />
          </div>
          <h3 className="pt-player-question" id="current-step-heading">{step.heading}</h3>
          {lessonPhotos && saveEnvelope && <CaregiverStepPhoto envelope={saveEnvelope} step={index} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} />}
          <ExploreVisual key={`${index}:${step.visualId || "none"}`} media={step.media} id={step.visualId} language={contentLanguage ?? language} />
          <p className="pt-player-text" data-explore-instruction>{step.instruction}</p>
          {step.safetyNote && <p className="pt-notice is-warn" role="note" data-explore-safety><AlertGlyph />{step.safetyNote}</p>}
          {!guideUnchecked && !step.sourceIds.length && <p className="pt-meta pt-player-note" data-explore-note>{step.visualIntent === "open-app" && step.application !== "other" ? c.briefLimit : c.briefUnchecked}</p>}
          {active && <StepListen key={`${index}:${step.heading}`} cloudVoice={voiceEnabled} title={step.heading} instruction={step.instruction} safetyNote={step.safetyNote} language={contentLanguage ?? language} active={active} />}
          <div className="pt-player-nav" data-explore-pagination><button type="button" className="pt-btn is-ghost" disabled={index === 0} onClick={() => move(index - 1)}>{c.previous}</button><button type="button" className="pt-btn is-primary" onClick={() => { if (index < result.steps.length - 1) move(index + 1); else { setFinished(true); focus(); } }}>{index === result.steps.length - 1 ? c.finish : c.next}</button></div>
        </article>}
    </>}
    {busy && <div className="pt-row pt-searching"><p className="pt-player-text" role="status">{c.searching}</p><button type="button" className="pt-btn is-ghost" onClick={cancel}>{c.cancel}</button></div>}
    {result && errorBanner}
  </section>;
}
