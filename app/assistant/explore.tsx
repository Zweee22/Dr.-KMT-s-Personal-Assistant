"use client";
import SharedLessons from "./shared-lessons";
import { useEffect, useRef, useState, useCallback } from "react";
import type { FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatComposer, ChatComposerInput } from "@astryxdesign/core/Chat";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { appendClarification } from "@/lib/explore-clarification";
import { getExploreCopy } from "@/lib/explore-copy";
import { parseGuide, type ExploreDevice, type ExploreResult } from "@/lib/explore";
import type { SaveEnvelope, SavedGuideSummary, SavedSnapshot } from "@/lib/explore-saved";
import { clearActiveGuide, readActiveGuide, writeActiveGuide, type ActiveGuide } from "@/lib/explore-session";
import ExploreVisual from "./explore-visual";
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

export default function Explore({ language, active, onHome, onAskAi, scope, caregiverHelp = false, lessonPhotos = false }: {
  /** "Ask the AI instead": opens the chat with this question ready to review (the guide could not be made). */ onAskAi?: (question: string) => void;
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
  if (scope && (!resumeChecked || resumeError)) return <section data-explore-guide aria-busy={!resumeChecked}><VStack gap={4} hAlign="start">
    <Text as="p" role={resumeError ? "alert" : "status"}>{resumeError ? c.resumeUnavailable : c.restoringGuide}</Text>
    <HStack gap={3} wrap="wrap">
      {resumeError && <Button size="lg" label={c.retry} onClick={() => { setResumeError(false); setResumeChecked(false); setResumeAttempt(current => current + 1); }} />}
      <Button size="lg" label={c.goHome} onClick={() => { clearActiveGuide(); onHome(); }} />
    </HStack>
  </VStack></section>;
  if (scope && result?.kind === 'guide' && saveEnvelope && guideCheckpoints(result)) return <AdaptiveExplore key={saveEnvelope.snapshot.id} caregiverHelp={caregiverHelp} lessonPhotos={lessonPhotos} scope={scope} active={active} language={contentLanguage ?? language} lesson={result} envelope={saveEnvelope} initialIndex={index} initialFinished={finished} onProgress={recordProgress} onExit={backToExplore} controls={<VStack gap={3} hAlign="start" data-explore-saved-controls>
    <Button size="lg" isDisabled={savedBusy} aria-pressed={!!savedId} label={savedId ? c.saved : c.save} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)} />
    {historical && <Text as="p" color="secondary" data-explore-note>{c.historical}</Text>}
    {savedMessage && <Text as="p" role={savedFailed ? "alert" : "status"}>{savedMessage}</Text>}
  </VStack>} />;
  // The error sits right under the question box when there is no guide yet (so it is seen without scrolling), else at the end.
  const errorBanner = error ? <Banner role="alert" status="error" title={error} collapsible={false} endContent={error === c.access
      ? <Link href="/companion">{c.reconnect}</Link>
      : <HStack gap={3} wrap="wrap"><Button size="lg" label={c.retry} onClick={() => void search(task, result?.kind === "clarification" ? answer : "")} />
        {onAskAi && error === c.error && task.trim() && <Button size="lg" label={c.askAiInstead} onClick={() => onAskAi(task.trim())} data-explore-ask-ai />}</HStack>} /> : null;
  return <section data-explore-guide aria-labelledby="howto-title" aria-busy={busy}><VStack gap={4} maxWidth={900}>
    {/* A lesson is an inner screen: the shell shows its back arrow and title, so the heading is for screen readers only. */}
    {active && result?.kind === "guide" && <CompanionBack title={result.title} label={c.back} onClick={backToExplore} />}
    <Heading level={2} accessibilityLevel={2} id="howto-title" tabIndex={-1} ref={heading} className={result?.kind === "guide" ? "sr-only" : undefined}><span lang={result ? contentLanguage ?? undefined : undefined}>{result?.title || c.heading}</span></Heading>
    {!result && <Text as="p" color="secondary" data-explore-subtitle>{c.headingHelp}</Text>}
    {!result && <>
      <VStack gap={6} data-explore-ask>
        <ChatComposer isDisabled={busy} onSubmit={() => void search()}
          input={<ChatComposerInput id="explore-task" label={c.heading} placeholder={c.placeholder} value={task} isDisabled={busy} maxRows={4} onChange={value => setTask(value.slice(0, 1000))} onSubmit={() => void search()} />}
          sendActions={active ? <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setTask(current => `${current}${current.trim() ? " " : ""}${text}`.slice(0, 1000))} /> : undefined}
          sendButton={<Button type="submit" variant="primary" size="lg" isDisabled={busy || !task.trim()} label={c.show} onClick={() => void search()} />} />
        {errorBanner}
        <Text as="p" color="secondary" data-explore-note>{c.voice}</Text>
        <VStack gap={3}>
          <Heading level={3} accessibilityLevel={3}>{c.suggestions}</Heading>
          <Grid columns={{ minWidth: 260 }} gap={3} data-explore-suggestions>{[[c.maps, "How do I use Google Maps?"], [c.translate, "How do I use Google Translate?"]].map(([label, query]) => <ClickableCard key={query} label={label} padding={4} isDisabled={busy} onClick={() => void search(query)}><Text type="large" weight="bold">{label}</Text></ClickableCard>)}</Grid>
        </VStack>
        <Text as="p" color="secondary" data-explore-note>{c.privacy}</Text>
      </VStack>
      {active && scope && <SharedLessons language={language} busy={busy || savedBusy} onOpen={(id, title) => void search(title, "", id)} />}
      <section aria-labelledby="saved-guides-heading" data-explore-saved><VStack gap={3}>
        <Heading level={3} accessibilityLevel={3} id="saved-guides-heading">{c.savedHeading}</Heading>
        {savedBusy ? <VStack gap={2} role="status" aria-label={c.savedLoading}><Skeleton height={56} /><Skeleton height={56} index={1} /></VStack> : !savedList.length && !savedFailed ? <Text as="p">{c.savedEmpty}</Text> : null}
        {savedFailed && <HStack><Button size="lg" label={c.retry} onClick={() => setSavedReload(current => current + 1)} /></HStack>}
        <List listStyle="none" data-saved-list>{savedList.map(guide => <ListItem key={guide.id} label={<span lang={guide.language}>{guide.title}</span>} isDisabled={savedBusy || busy} onClick={() => void updateSaved("open", guide.id)} endContent={<Button variant="ghost" size="lg" isDisabled={savedBusy || busy} aria-label={`${c.removeSaved}: ${guide.title}`} label={c.removeSaved} onClick={() => void updateSaved("remove", guide.id)} />} />)}</List>
      </VStack></section>
    </>}
    {result?.notice && (result.kind !== "guide" || result.legacyNotice) && <Banner status="info" role="status" title={result.notice} collapsible={false} data-explore-notice />}
    {result?.kind === "clarification" && <VStack as="form" gap={3} onSubmit={(event: FormEvent) => { event.preventDefault(); void search(task, answer); }}>
      <Heading level={3} accessibilityLevel={3}>{c.clarification}</Heading><Text as="p">{result.question}</Text>
      <TextArea id="explore-answer" label={c.answer} rows={2} value={answer} isDisabled={busy} isRequired onChange={value => setAnswer(value.slice(0, 1000))} />
      {active && <VoiceInput language={language} label={c.speak} disabled={busy} onTranscript={text => setAnswer(current => `${current} ${text}`.trim().slice(0, 1000))} />}
      <Button type="submit" variant="primary" size="lg" isDisabled={busy || !answer.trim()} label={c.continue} />
    </VStack>}
    {result?.kind === "unavailable" && <><Heading level={3} accessibilityLevel={3}>{c.unavailable}</Heading><Text as="p">{result.question}</Text>
      <ExploreNoResults task={task} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} onSearch={query => void search(query)} onNewSearch={backToExplore} />
      {onAskAi && task.trim() && <HStack><Button size="lg" label={c.askAiInstead} onClick={() => onAskAi(task.trim())} data-explore-ask-ai /></HStack>}</>}
    {savedMessage && <Text as="p" role={savedFailed ? "alert" : "status"}>{savedMessage}</Text>}
    {result?.kind === "guide" && step && <>
      <HStack gap={3} wrap="wrap" data-explore-saved-controls>
        {(savedId || saveEnvelope) && <Button size="lg" isDisabled={savedBusy} aria-pressed={!!savedId} label={savedId ? c.saved : c.save} onClick={() => void updateSaved(savedId ? "remove" : "save", savedId ?? undefined)} />}
      </HStack>
      {historical && <Text as="p" color="secondary" data-explore-note>{c.historical}</Text>}
      {guideUnchecked && <Text as="p" color="secondary" data-explore-note>{c.briefUnchecked}</Text>}
      {finished ? <VStack gap={3} hAlign="start" role="status" data-explore-step><Heading level={3} accessibilityLevel={3}>{c.end}</Heading><Text as="p">{c.endNote}</Text><Button size="lg" label={c.review} onClick={() => move(result.steps.length - 1)} /></VStack>
        : <article lang={contentLanguage ?? undefined} aria-labelledby="current-step-heading" data-explore-step><VStack gap={4}>
          <VStack gap={2}>
            <Text as="p" aria-live="polite" color="secondary" data-explore-counter>{c.step} {index + 1} {c.of} {result.steps.length}</Text>
            <ProgressBar value={index + 1} max={result.steps.length} label={`${c.step} ${index + 1} ${c.of} ${result.steps.length}`} isLabelHidden />
          </VStack>
          <Heading level={3} accessibilityLevel={3} id="current-step-heading">{step.heading}</Heading>
          {lessonPhotos && saveEnvelope && <CaregiverStepPhoto envelope={saveEnvelope} step={index} language={getLearnerCopy(contentLanguage ?? language).lang === "my" ? "my" : "en"} />}
          <ExploreVisual key={`${index}:${step.visualId || "none"}`} media={step.media} id={step.visualId} language={contentLanguage ?? language} />
          <Text as="p" size="lg" data-explore-instruction>{step.instruction}</Text>
          {step.safetyNote && <Banner status="warning" role="note" title={step.safetyNote} collapsible={false} data-explore-safety />}
          {!guideUnchecked && !step.sourceIds.length && <Text as="p" color="secondary" data-explore-note>{step.visualIntent === "open-app" && step.application !== "other" ? c.briefLimit : c.briefUnchecked}</Text>}
          {active && <StepListen key={`${index}:${step.heading}`} title={step.heading} instruction={step.instruction} safetyNote={step.safetyNote} language={contentLanguage ?? language} active={active} />}
          <HStack gap={3} wrap="wrap" data-explore-pagination><Button size="lg" isDisabled={index === 0} label={c.previous} onClick={() => move(index - 1)} /><Button variant="primary" size="lg" label={index === result.steps.length - 1 ? c.finish : c.next} onClick={() => { if (index < result.steps.length - 1) move(index + 1); else { setFinished(true); focus(); } }} /></HStack>
        </VStack></article>}
    </>}
    {busy && <HStack gap={3}><Text role="status">{c.searching}</Text><Button size="lg" label={c.cancel} onClick={cancel} /></HStack>}
    {result && errorBanner}
  </VStack></section>;
}
