"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { appendClarification } from "@/lib/explore-clarification";
import { getExploreCopy } from "@/lib/explore-copy";
import { parseGuide, type ExploreDevice, type ExploreResult } from "@/lib/explore";
import type { SaveEnvelope, SavedGuideSummary, SavedSnapshot } from "@/lib/explore-saved";
import { clearActiveGuide, readActiveGuide, writeActiveGuide } from "@/lib/explore-session";
import ExploreVisual from "./explore-visual";
import CaregiverStepPhoto from "./caregiver-step-photo";
import GenerationProgress from "./generation-progress";
import Link from "next/link";
import ExploreNoResults from "./explore-no-results";
import { Skeleton } from "@/app/ui/states/state-views";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreVisual, isExploreVisualCompatible } from "@/lib/explore-visuals";
import StepListen from "./step-listen";
import VoiceInput from "./voice-input";
import AdaptiveExplore from "./explore-adaptive";
import { readAdaptiveState, guideCheckpoints } from "@/lib/explore-adaptive";

export default function Explore({ language, active, onHome, scope, caregiverHelp = false, lessonPhotos = false }: {
  scope?: string; onHome: () => void; language?: string | null; active: boolean; caregiverHelp?: boolean; lessonPhotos?: boolean;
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
  const focus = () => requestAnimationFrame(() => { heading.current?.focus(); heading.current?.closest(".learning-surface")?.scrollTo({ top: 0 }); });
  useEffect(() => {
    if (!active) { request.current?.abort(); }
    return () => { request.current?.abort(); };
  }, [active]);
  useEffect(() => { if (active) focus(); }, [active]);

  function cancel() { request.current?.abort(); request.current = null; setBusy(false); }
  async function generate(nextTask = task, clarification = "") {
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
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: nextTask, device, country, clarification: combined }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]) });
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error(c.error);
      const data = await response.json();
      if (!response.ok) throw new Error(data.code === "daily_ai_limit" ? c.limit : data.code === "access" ? c.access : data.code === "input" ? c.input : c.error);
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
      if (request.current === controller && !controller.signal.aborted) setError(failure instanceof Error && [c.error, c.limit, c.access, c.input].includes(failure.message) ? failure.message : c.error);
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
  useEffect(() => {
    const controller = new AbortController();
    const stored = scope ? readActiveGuide(scope) : null;
    if (!stored) { Promise.resolve().then(() => { if (!controller.signal.aborted) setResumeChecked(true); }); return () => controller.abort(); }
    void (async () => {
      try {
        const response = await fetch("/api/companion/explore/active", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, envelope: stored.envelope }), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]) });
        if (controller.signal.aborted) return;
        if (!response.ok) { if ([400, 401, 403].includes(response.status)) { clearActiveGuide(); return; } throw new Error("Resume unavailable"); }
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
  useEffect(() => {
    if (!resumeChecked || !scope || result?.kind !== "guide" || !saveEnvelope) return;
    writeActiveGuide({ scope, envelope: saveEnvelope, index, finished, savedId, historical, updatedAt: Date.now() });
  }, [resumeChecked, scope, result, saveEnvelope, index, finished, savedId, historical]);
  const [adaptive, setAdaptive] = useState(false);
  useEffect(() => { if (scope) { const stored = readAdaptiveState(scope); if (stored && !stored.lessonId) queueMicrotask(() => setAdaptive(true)); } }, [scope]);
  const recordProgress = useCallback((next: number, complete: boolean) => { setIndex(next); setFinished(complete); }, [setIndex, setFinished]);
  const step = result?.steps[index];
  const guideUnchecked = result?.kind === "guide" && result.sources.length === 0;
  if (scope && (!resumeChecked || resumeError)) return <section className="explore-guide" aria-busy={!resumeChecked}>
    <p role={resumeError ? "alert" : "status"}>{resumeError ? c.resumeUnavailable : c.restoringGuide}</p>
    {resumeError && <button type="button" onClick={() => { setResumeError(false); setResumeChecked(false); setResumeAttempt(current => current + 1); }}>{c.retry}</button>}
    <button type="button" onClick={() => { clearActiveGuide(); onHome(); }}>{c.goHome}</button>
  </section>;
  if (scope && result?.kind === 'guide' && saveEnvelope && guideCheckpoints(result)) return <AdaptiveExplore key={saveEnvelope.snapshot.id} caregiverHelp={caregiverHelp} lessonPhotos={lessonPhotos} scope={scope} active={active} language={contentLanguage ?? language} lesson={result} envelope={saveEnvelope} initialIndex={index} initialFinished={finished} onProgress={recordProgress} onExit={backToExplore} controls={<>
    <div className="explore-saved-controls"><button type="button" disabled={savedBusy} aria-pressed={!!savedId} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)}>{savedId ? c.saved : c.save}</button></div>
    {historical && <p className="explore-note">{c.historical}</p>}
    {savedMessage && <p role={savedFailed ? "alert" : "status"}>{savedMessage}</p>}
  </>} />;
  if (adaptive && scope) return <AdaptiveExplore scope={scope} language={language} active={active} caregiverHelp={caregiverHelp} lessonPhotos={lessonPhotos} onExit={() => setAdaptive(false)} />;
  return <section className="explore-guide" aria-labelledby="howto-title" aria-busy={busy}>
    <button type="button" className="learner-icon-button explore-home" aria-label={c.goHome} title={c.goHome} onClick={() => { clearActiveGuide(); onHome(); }}><svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10" /></svg></button>
    <h2 lang={result ? contentLanguage ?? undefined : undefined} id="howto-title" tabIndex={-1} ref={heading}>{result?.title || c.heading}</h2>
    {!result && <>
      <form onSubmit={event => { event.preventDefault(); void generate(); }}>
        <textarea id="explore-task" aria-labelledby="howto-title" rows={2} maxLength={1000} placeholder={c.placeholder} value={task} disabled={busy} onChange={event => setTask(event.target.value)} required />
        {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setTask(current => `${current}${current.trim() ? " " : ""}${text}`.slice(0, 1000))} />}
        <p className="explore-note">{c.voice}</p>
        <h3>{c.suggestions}</h3>
        <div className="explore-suggestions">{[[c.maps, "How do I use Google Maps?"], [c.grab, "How do I book a Grab taxi?"], [c.wifi, "How do I connect to Wi-Fi?"]].map(([label, query]) => <button type="button" key={query} disabled={busy} onClick={() => void generate(query)}>{label}</button>)}</div>
        <p className="explore-note">{c.privacy}</p>
        <button className="explore-primary" type="submit" disabled={busy || !task.trim()}>{c.show}</button>
      </form>
      <section className="explore-saved" aria-labelledby="saved-guides-heading">
        <h3 id="saved-guides-heading">{c.savedHeading}</h3>
        {savedBusy ? <Skeleton variant="list" rows={2} label={c.savedLoading} /> : !savedList.length && !savedFailed ? <p>{c.savedEmpty}</p> : null}
        <>{savedFailed && <button type="button" onClick={() => setSavedReload(current => current + 1)}>{c.retry}</button>}</>
        <ul>{savedList.map(guide => <li key={guide.id}>
          <button type="button" disabled={savedBusy || busy} lang={guide.language} onClick={() => void updateSaved("open", guide.id)}>{guide.title}</button>
          <button type="button" disabled={savedBusy || busy} aria-label={`${c.removeSaved}: ${guide.title}`} onClick={() => void updateSaved("remove", guide.id)}>{c.removeSaved}</button>
        </li>)}</ul>
      </section>
    </>}
    {result?.notice && (result.kind !== "guide" || result.legacyNotice) && <p className="explore-notice">{result.notice}</p>}
    {result?.kind === "clarification" && <form onSubmit={event => { event.preventDefault(); void generate(task, answer); }}>
      <h3>{c.clarification}</h3><p>{result.question}</p>
      <label htmlFor="explore-answer">{c.answer}</label><textarea id="explore-answer" rows={2} maxLength={1000} value={answer} disabled={busy} required onChange={event => setAnswer(event.target.value)} />
      {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setAnswer(current => `${current} ${text}`.trim().slice(0, 1000))} />}
      <button type="submit" className="explore-primary" disabled={busy || !answer.trim()}>{c.continue}</button>
    </form>}
    {result?.kind === "unavailable" && <><h3>{c.unavailable}</h3><p>{result.question}</p>
      <ExploreNoResults task={task} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} onSearch={query => void generate(query)} onNewSearch={backToExplore} /></>}
    {savedMessage && <p role={savedFailed ? "alert" : "status"}>{savedMessage}</p>}
    {result?.kind === "guide" && step && <>
      <div className="explore-saved-controls">
        <button type="button" className="explore-secondary" onClick={backToExplore} disabled={savedBusy}>{c.back}</button>
        {(savedId || saveEnvelope) && <button type="button" className="explore-secondary" disabled={savedBusy} aria-pressed={!!savedId} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)}>{savedId ? c.saved : c.save}</button>}
      </div>
      {historical && <p className="explore-note">{c.historical}</p>}
      {guideUnchecked && <p className="explore-note">{c.briefUnchecked}</p>}
      {finished ? <div role="status" className="explore-step"><h3>{c.end}</h3><p>{c.endNote}</p><button type="button" className="explore-secondary" onClick={() => move(result.steps.length - 1)}>{c.review}</button></div>
        : <article lang={contentLanguage ?? undefined} className="explore-step" aria-labelledby="current-step-heading">
          <p className="explore-counter" aria-live="polite">{c.step} {index + 1} {c.of} {result.steps.length}</p>
          <h3 id="current-step-heading">{step.heading}</h3>
          {lessonPhotos && saveEnvelope && <CaregiverStepPhoto envelope={saveEnvelope} step={index} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} />}
          <ExploreVisual key={`${index}:${step.visualId || "none"}`} media={step.media} id={step.visualId} language={contentLanguage ?? language} />
          <p className="explore-instruction">{step.instruction}</p>
          {step.safetyNote && <p className="explore-safety">{step.safetyNote}</p>}
          {!guideUnchecked && !step.sourceIds.length && <p className="explore-note">{step.visualIntent === "open-app" && step.application !== "other" ? c.briefLimit : c.briefUnchecked}</p>}
          {active && <StepListen key={`${index}:${step.heading}`} title={step.heading} instruction={step.instruction} safetyNote={step.safetyNote} language={contentLanguage ?? language} active={active} />}
          <div className="explore-pagination"><button type="button" disabled={index === 0} onClick={() => move(index - 1)}>{c.previous}</button><button type="button" className="explore-primary" onClick={() => { if (index < result.steps.length - 1) move(index + 1); else { setFinished(true); focus(); } }}>{index === result.steps.length - 1 ? c.finish : c.next}</button></div>
        </article>}
    </>}
    {busy && <GenerationProgress language={language} onCancel={cancel} onReadyMade={() => { cancel(); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".explore-suggestions button")?.focus()); }} />}
    {error && <div role="alert"><p>{error}</p>{error === c.access
      ? <Link className="explore-primary" href="/companion">{c.reconnect}</Link>
      : <button type="button" className="explore-secondary" onClick={() => void generate(task, result?.kind === "clarification" ? answer : "")}>{c.retry}</button>}</div>}
  </section>;
}
