"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { devices, paces, startingPoints } from "@/lib/explore-authoring-input";
import { Checkbox, Notice, SelectField, TextAreaField } from "@/app/ui/portal/kit";
import { AiArt, BlankArt, SparkGlyph } from "@/app/ui/portal/line-art";
import DraftStart from "../draft-start";

/** `topics`: the categories an administrator allows for AI drafting (empty = AI drafting is off). */
export default function LessonCreation({ people, topics }: { people: { value: string; label: string }[]; topics: { value: string; label: string }[] }) {
  const router = useRouter();
  const [withAi, setWithAi] = useState(false);
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("en");
  const [task, setTask] = useState("");
  const [guidance, setGuidance] = useState("");
  const [person, setPerson] = useState("");
  const [device, setDevice] = useState("unknown");
  const [pace, setPace] = useState("standard");
  const [startingPoint, setStartingPoint] = useState("beginning");
  const [confirmed, setConfirmed] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const attempt = useRef<{ payload: string; id: string } | null>(null);

  async function generate() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const payload = { action: "generate", topic, language, task, guidance, question, answer,
      ...(person ? { profileId: person, device, pace, startingPoint, confirmPreferences: confirmed } : {}) };
    const key = JSON.stringify(payload);
    const id = attempt.current?.payload === key ? attempt.current.id : crypto.randomUUID();
    attempt.current = { payload: key, id };
    try {
      const response = await fetch("/api/explore/drafts/assist", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, requestId: id }),
      });
      const data = await response.json();
      if (!data.retrySame) attempt.current = null;
      if (!response.ok) throw Error(data.error);
      if (data.id) router.push(`/courses/${data.id}`);
      else if (data.question) setQuestion(data.question);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not generate a draft. Your inputs are still here.");
    } finally { setBusy(false); pending.current = false; }
  }

  if (!withAi) return <div className="pt-choices">
    <section className="pt-choice" aria-labelledby="choice-ai">
      <div className="pt-pic"><AiArt /></div>
      <h2 className="pt-h2" id="choice-ai">Create with AI</h2>
      <p className="pt-text">Tell us what to teach. AI drafts the checkpoints, then you review and edit every one.</p>
      {topics.length
        ? <div className="pt-row"><button type="button" className="pt-btn is-primary" onClick={() => setWithAi(true)}><SparkGlyph />Create with AI</button></div>
        : <p className="pt-meta">An administrator has turned off AI drafting. You can still write a lesson yourself.</p>}
    </section>
    <section className="pt-choice" aria-labelledby="choice-blank">
      <div className="pt-pic" data-topic="hotel-booking"><BlankArt /></div>
      <h2 className="pt-h2" id="choice-blank">Start from scratch</h2>
      <p className="pt-text">Open an empty lesson and write the checkpoints yourself.</p>
      <div className="pt-row"><DraftStart manual={{}} /></div>
    </section>
  </div>;

  const reset = () => { setQuestion(""); setAnswer(""); };
  return <div className="pt-stack">
    <form className="pt-panel pt-form" aria-labelledby="ai-title" onSubmit={event => { event.preventDefault(); void generate(); }}>
      <div className="pt-make">
        <AiArt />
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="ai-title">Create with AI</h2>
          <p className="pt-text">AI creates a private draft for you to review. Choose one of the topics below.</p>
        </div>
      </div>
      <div className="pt-form-row">
        <SelectField label="Topic" value={topic} disabled={busy}
          options={[{ value: "", label: "Choose a topic" }, ...topics]}
          onChange={value => { setTopic(value); reset(); }} />
        <SelectField label="Lesson language" value={language} disabled={busy}
          options={[{ value: "en", label: "English" }, { value: "my", label: "Burmese" }]}
          onChange={value => { setLanguage(value || "en"); reset(); }} />
      </div>
      <TextAreaField label="What do you want to teach?" maxLength={1200} value={task} disabled={busy}
        hint="For example: how to find the clinic on Google Maps and start directions."
        onChange={value => { setTask(value); reset(); }} />
      <TextAreaField label="Additional teaching instructions" optional maxLength={800} value={guidance} disabled={busy} onChange={setGuidance}
        hint="Keep names, contact details, health information, and credentials out of the request." />

      {!!people.length && <SelectField label="Personalize for a household member" value={person || "general"}
        options={[{ value: "general", label: "General lesson" }, ...people]} disabled={busy}
        onChange={value => { setPerson(value === "general" ? "" : value); setConfirmed(false); }} />}
      {person && <section className="pt-panel is-tint pt-form" aria-labelledby="prefs-title">
        <h3 className="pt-h3" id="prefs-title">Preferences sent to AI</h3>
        <div className="pt-form-row">
          <SelectField label="Device" value={device} options={devices} disabled={busy} onChange={value => { setDevice(value || "unknown"); setConfirmed(false); }} />
          <SelectField label="Teaching pace" value={pace} options={paces} disabled={busy} onChange={value => { setPace(value || "standard"); setConfirmed(false); }} />
          <SelectField label="Starting point" value={startingPoint} options={startingPoints} disabled={busy}
            onChange={value => { setStartingPoint(value || "beginning"); setConfirmed(false); }} />
        </div>
        <p className="pt-text">Only the three selected preferences are sent, along with the lesson request. The person’s name and profile details stay in Slow Tech.</p>
        <Checkbox label="Use these preferences in the AI request" checked={confirmed} onChange={setConfirmed} disabled={busy} />
      </section>}

      {question && <div className="pt-stack">
        <Notice title="AI has a question before it drafts">{question}</Notice>
        <TextAreaField label="Your answer" maxLength={400} value={answer} onChange={setAnswer} disabled={busy} />
      </div>}
      {error && <Notice tone="error" title={error} />}
      {busy && <Notice title="Preparing a private draft…">This can take up to a minute.</Notice>}
      <div className="pt-row">
        <button type="submit" className="pt-btn is-primary"
          disabled={busy || !topic || !task.trim() || (!!person && !confirmed) || (!!question && !answer.trim())}>
          <SparkGlyph />{question ? "Continue with answer" : "Generate draft"}
        </button>
        {!busy && <button type="button" className="pt-btn is-ghost" onClick={() => setWithAi(false)}>Back</button>}
      </div>
    </form>
    {!busy && <div className="pt-row"><span className="pt-meta">Prefer to write it yourself?</span><DraftStart manual={{ topic, language }} /></div>}
  </div>;
}
