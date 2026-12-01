"use client";

import { useRef, useState } from "react";
import { stepText, suggestionModes } from "@/lib/explore-authoring-input";
import type { CmsLesson } from "@/lib/explore-cms";
import type { GuideStep } from "@/lib/explore";

type Suggestion = { index: number; revision: number; baseline: string; original: string; text: string; mode: typeof suggestionModes[number] };

/** "Improve a step with AI": plain elements only (portal classes), so the behaviour test can read it directly. */
export default function StepSuggestions({ lesson, revision, dirty, disabled, onAccept }: {
  lesson: CmsLesson; revision: number; dirty: boolean; disabled: boolean;
  onAccept: (index: number, step: GuideStep) => void;
}) {
  const [selection, setSelection] = useState("0");
  const [mode, setMode] = useState<string>("simplify");
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const attempt = useRef<{ payload: string; id: string } | null>(null);
  const selectedIndex = lesson.guide.steps[Number(selection)] ? Number(selection) : 0;
  const stale = suggestion && (revision !== suggestion.revision
    || JSON.stringify(lesson.guide.steps[suggestion.index]) !== suggestion.baseline);

  async function request() {
    if (pending.current || dirty || disabled) return;
    const index = selectedIndex;
    const option = suggestionModes.find(item => item.value === mode);
    const step = lesson.guide.steps[index];
    if (!step || !option) return;
    const baseline = JSON.stringify(step);
    pending.current = true;
    setBusy(true);
    setError("");
    setSuggestion(null);
    try {
      const payload = { action: "suggest", draftId: lesson.id, revision, stepIndex: index, mode: option.value };
      const key = JSON.stringify(payload);
      const id = attempt.current?.payload === key ? attempt.current.id : crypto.randomUUID();
      attempt.current = { payload: key, id };
      const response = await fetch("/api/explore/drafts/assist", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, requestId: id }),
      });
      const data = await response.json();
      if (!data.retrySame) attempt.current = null;
      if (!response.ok) throw Error(data.error);
      if (data.original !== stepText(step, option.field) || data.revision !== revision) throw Error("The step changed. Ask for a new suggestion.");
      setSuggestion({ index, revision, baseline, original: data.original, text: data.text, mode: option });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not get a suggestion.");
    } finally { setBusy(false); pending.current = false; }
  }

  function accept() {
    if (!suggestion || stale || disabled) return;
    const step = lesson.guide.steps[suggestion.index];
    const next = suggestion.mode.field === "noInstruction"
      ? { ...step, checkpoint: { ...step.checkpoint!, noInstruction: suggestion.text } }
      : { ...step, [suggestion.mode.field]: suggestion.text };
    onAccept(suggestion.index, next);
    setSuggestion(null);
  }

  const off = busy || disabled;
  return <details className="pt-panel pt-more is-panel">
    <summary>Improve a step with AI</summary>
    <div className="pt-form">
      <p className="pt-text">AI receives only the selected saved step’s question and Yes/No wording, the category, and the language. Remove any personal details before requesting a suggestion.</p>
      <div className="pt-form-row">
        <div className="pt-field">
          <label className="pt-label" htmlFor="suggest-step">Step</label>
          <select id="suggest-step" className="pt-select" value={String(selectedIndex)} disabled={off} onChange={event => setSelection(event.target.value || "0")}>
            {lesson.guide.steps.map((_, index) => <option key={index} value={String(index)}>{`Step ${index + 1}`}</option>)}
          </select>
        </div>
        <div className="pt-field">
          <label className="pt-label" htmlFor="suggest-mode">What to improve</label>
          <select id="suggest-mode" className="pt-select" value={mode} disabled={off} onChange={event => setMode(event.target.value || "simplify")}>
            {suggestionModes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>
      {dirty && !suggestion && <p className="pt-hint">Save your edits before requesting a suggestion.</p>}
      {error && <p className="pt-error-text" role="alert">{error}</p>}
      {busy && <p className="pt-hint" role="status">Preparing a suggestion…</p>}
      <div className="pt-row">
        <button type="button" className="pt-btn is-soft" disabled={dirty || off || !lesson.guide.steps[selectedIndex]} onClick={() => void request()}>Get suggestion</button>
      </div>
      {suggestion && <div className="pt-stack">
        <p className="pt-label">{suggestion.mode.label} · Step {suggestion.index + 1}</p>
        <div className="pt-compare">
          <div><p className="pt-meta">Current wording</p><p className="pt-text">{suggestion.original}</p></div>
          <div className="is-new"><p className="pt-meta">AI suggestion</p><p className="pt-text">{suggestion.text}</p></div>
        </div>
        {stale && <p className="pt-error-text" role="alert">This step changed. Ask for a new suggestion.</p>}
        <div className="pt-row">
          <button type="button" className="pt-btn is-primary" disabled={!!stale || disabled} onClick={accept}>Accept suggestion</button>
          <button type="button" className="pt-btn is-ghost" onClick={() => setSuggestion(null)}>Reject suggestion</button>
        </div>
      </div>}
    </div>
  </details>;
}
