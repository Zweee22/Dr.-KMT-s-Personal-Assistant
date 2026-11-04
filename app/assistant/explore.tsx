"use client";
import { useEffect, useRef, useState } from "react";
import { getExploreCopy } from "@/lib/explore-copy";
import { parseGuide, type ExploreDevice, type ExploreResult } from "@/lib/explore";
import ExploreVisual from "./explore-visual";
import { getExploreVisual } from "@/lib/explore-visuals";
import StepListen from "./step-listen";
import VoiceInput from "./voice-input";

export default function Explore({ language, active, onHome }: {
  onHome: () => void; language?: string | null; active: boolean;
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
  const focus = () => requestAnimationFrame(() => { heading.current?.focus(); heading.current?.closest(".learning-surface")?.scrollTo({ top: 0 }); });
  useEffect(() => {
    if (!active) { request.current?.abort(); }
    return () => { request.current?.abort(); };
  }, [active]);
  useEffect(() => { if (active) focus(); }, [active]);

  function cancel() { request.current?.abort(); request.current = null; setBusy(false); }
  async function generate(nextTask = task, clarification = "") {
    if (request.current || !nextTask.trim()) return;
    const combined = clarification ? `${clarifications}\n${clarification}`.trim() : "";
    if (combined.length > 1000) { setError(c.input); return; }
    const controller = new AbortController(); request.current = controller;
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
        && typeof source.url === "string" && /^https:\/\/(support\.google\.com|support\.apple\.com)\//.test(source.url))) throw new Error(c.error);
      const content = parseGuide(data, data.sources.map((source: { id: string }) => source.id));
      if (!content) throw new Error(c.error);
      if (request.current !== controller || controller.signal.aborted) return;
      const steps = content.steps.map((step, i) => {
        const candidate = getExploreVisual(data.steps[i].visualId);
        return { ...step, visualId: candidate && candidate.action === step.action ? candidate.id : null };
      });
      setClarifications(combined); setResult({ ...content, steps, sources: data.sources }); setIndex(0); setFinished(false); setAnswer(""); focus();
    } catch (failure) {
      if (request.current === controller && !controller.signal.aborted) setError(failure instanceof Error && [c.error, c.limit, c.access, c.input].includes(failure.message) ? failure.message : c.error);
    } finally { if (request.current === controller) { request.current = null; setBusy(false); } }
  }
  function move(next: number) { setIndex(next); setFinished(false); focus(); }

  const step = result?.steps[index];
  return <section className="explore-guide" aria-labelledby="howto-title" aria-busy={busy}>
    <button type="button" className="learner-icon-button explore-home" aria-label={c.goHome} title={c.goHome} onClick={onHome}><svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10" /></svg></button>
    <h2 id="howto-title" tabIndex={-1} ref={heading}>{result?.title || c.heading}</h2>
    {!result && <>
      <form onSubmit={event => { event.preventDefault(); void generate(); }}>
        <textarea id="explore-task" aria-labelledby="howto-title" rows={2} maxLength={1000} placeholder={c.placeholder} value={task} disabled={busy} onChange={event => setTask(event.target.value)} required />
        {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setTask(current => `${current}${current.trim() ? " " : ""}${text}`.slice(0, 1000))} />}
        <p className="explore-note">{c.voice}</p>
        <h3>{c.suggestions}</h3>
        <div className="explore-suggestions">{[[c.maps, "How do I use Google Maps?"], [c.grab, "How do I book a Grab taxi?"], [c.wifi, "How do I connect to Wi-Fi?"]].map(([label, query]) => <button type="button" key={query} disabled={busy} aria-pressed={task === query} onClick={() => setTask(query)}>{label}</button>)}</div>
        <p className="explore-note">{c.privacy}</p>
        <button className="explore-primary" type="submit" disabled={busy || !task.trim()}>{c.show}</button>
      </form>

    </>}
    {result?.notice && (result.kind !== "guide" || result.legacyNotice) && <p className="explore-notice">{result.notice}</p>}
    {result?.kind === "clarification" && <form onSubmit={event => { event.preventDefault(); void generate(task, answer); }}>
      <h3>{c.clarification}</h3><p>{result.question}</p>
      <label htmlFor="explore-answer">{c.answer}</label><textarea id="explore-answer" rows={2} maxLength={1000} value={answer} disabled={busy} required onChange={event => setAnswer(event.target.value)} />
      {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setAnswer(current => `${current} ${text}`.trim().slice(0, 1000))} />}
      <button type="submit" className="explore-primary" disabled={busy || !answer.trim()}>{c.continue}</button>
    </form>}
    {result?.kind === "unavailable" && <><h3>{c.unavailable}</h3><p>{result.question}</p></>}
    {result?.kind === "guide" && step && <>
      {finished ? <div role="status" className="explore-step"><h3>{c.end}</h3><p>{c.endNote}</p><button type="button" className="explore-secondary" onClick={() => move(result.steps.length - 1)}>{c.review}</button></div>
        : <article className="explore-step" aria-labelledby="current-step-heading">
          <p className="explore-counter" aria-live="polite">{c.step} {index + 1} {c.of} {result.steps.length}</p>
          <h3 id="current-step-heading">{step.heading}</h3>
          <ExploreVisual key={`${index}:${step.visualId || "none"}`} id={step.visualId} language={language} />
          <p className="explore-instruction">{step.instruction}</p>
          {step.safetyNote && <p className="explore-safety">{step.safetyNote}</p>}
          {!step.sourceIds.length && <p className="explore-note">{c.briefUnchecked}</p>}
          {active && <StepListen key={`${index}:${step.heading}`} title={step.heading} instruction={step.instruction} safetyNote={step.safetyNote} language={language} active={active} />}
          <div className="explore-pagination"><button type="button" disabled={index === 0} onClick={() => move(index - 1)}>{c.previous}</button><button type="button" className="explore-primary" onClick={() => { if (index < result.steps.length - 1) move(index + 1); else { setFinished(true); focus(); } }}>{index === result.steps.length - 1 ? c.finish : c.next}</button></div>
        </article>}
    </>}
    {busy && <div role="status"><p>{c.loading}</p><button type="button" className="explore-secondary" onClick={cancel}>{c.cancel}</button></div>}
    {error && <div role="alert"><p>{error}</p><button type="button" className="explore-secondary" onClick={() => void generate(task, result?.kind === "clarification" ? answer : "")}>{c.retry}</button></div>}
  </section>;
}
