"use client";

import { useEffect, useState } from "react";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";
import type { SaveEnvelope } from "@/lib/explore-saved";
import { TopicArt, topicSlug } from "@/app/ui/portal/line-art";

type Language = "en" | "my";
type Course = { lessonId: string; version: number; title: string; topic: string; language: Language };
type Recipient = { id: string; name: string; language: Language };
type Shared = { id: string; profileId: string; recipient: string; version: number; title: string };
type Library = { courses: Course[]; recipients: Recipient[]; recommendations: Shared[] };
const catalog = "/api/explore/course-library";
const recipientUrl = (id: string) => `/api/profiles/${encodeURIComponent(id)}/explore`;
const languageName = { en: "English", my: "Burmese" };

export default function CourseLibrarySection({ sharedOnly = false, profileId, title = "Course Library", voiceEnabled = false }: { sharedOnly?: boolean; profileId?: string; title?: string; voiceEnabled?: boolean }) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState<{ course: Course; envelope: SaveEnvelope } | null>(null);
  const [choosingRecipient, setChoosingRecipient] = useState(false);
  const [recipientId, setRecipientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(catalog, { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data: Library = await response.json();
      if (!controller.signal.aborted) setLibrary(data);
    }).catch(() => { if (!controller.signal.aborted) setError("Could not load the course library."); });
    return () => controller.abort();
  }, [reload]);

  async function openPreview(course: Course) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const query = new URLSearchParams({ lessonId: course.lessonId, version: String(course.version), language: course.language });
      const response = await fetch(`${catalog}?${query}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const { guide }: { guide: ExploreResult } = await response.json();
      setPreview({ course, envelope: { signature: "preview-only", snapshot: {
        id: crypto.randomUUID(), version: 1, language: course.language, generatedAt: new Date().toISOString(),
        device: "unknown", guide,
      } } });
      setChoosingRecipient(false);
      setRecipientId("");
    } catch { setError("Could not preview this lesson."); }
    finally { setBusy(false); }
  }

  async function updateRecommendation(profileId: string, method: "POST" | "DELETE", body: object, name: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await fetch(recipientUrl(profileId), {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!result.ok) throw new Error();
      setPreview(null);
      setMessage(method === "POST" ? `Lesson shared with ${name}.` : "Recommendation withdrawn.");
      setReload(current => current + 1);
    } catch { setError("Could not update the recommendation. Please try again."); }
    finally { setBusy(false); }
  }

  const recommendations = library?.recommendations.filter(item => !profileId || item.profileId === profileId);
  const query = filter.trim().toLowerCase();
  const matches = library?.courses.filter(course =>
    `${course.title} ${course.topic} ${languageName[course.language]}`.toLowerCase().includes(query)) ?? [];
  const recipients = library?.recipients.filter(person => person.language === preview?.course.language) ?? [];
  const recipient = recipients.find(person => person.id === recipientId);

  // Plain elements and portal classes only: the navigation test reads this tree directly.
  const heading = sharedOnly ? "Recommended lessons" : title;
  return <section className="pt-stack is-loose" aria-label={heading}>
    <div className={sharedOnly ? "pt-panel pt-stack" : "pt-stack"}>
      {sharedOnly ? <h2 className="pt-h2">{heading}</h2> : <h1 className="pt-h1">{heading}</h1>}
      {!sharedOnly && !preview && <p className="pt-lede">Published lessons you can preview and recommend to the people you care for.</p>}
      {error && <p className="pt-notice is-error" role="alert">{error}</p>}
      {message && <p className="pt-notice is-ok" role="status">{message}</p>}
    </div>
    {preview ? <div className="pt-stack">
      <div className="pt-row">
        <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => setPreview(null)}>Back to Course Library</button>
        {!choosingRecipient && <button type="button" className="pt-btn is-primary" disabled={busy} onClick={() => {
          setRecipientId(recipients.length === 1 ? recipients[0].id : "");
          setChoosingRecipient(true);
        }}>Share lesson</button>}
      </div>
      {choosingRecipient && <div className="pt-panel is-tint pt-form">
        {recipients.length > 1 && <div className="pt-field">
          <label className="pt-label" htmlFor="library-recipient">Share with</label>
          <select id="library-recipient" className="pt-select" value={recipientId} disabled={busy} onChange={event => setRecipientId(event.target.value)}>
            <option value="">Choose a person</option>
            {recipients.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </div>}
        {recipients.length === 1 && <p className="pt-text">Share with {recipients[0].name}</p>}
        {!recipients.length && <p className="pt-text">No one you manage uses this lesson’s language.</p>}
        <div className="pt-row">
          <button type="button" className="pt-btn is-primary" disabled={busy || !recipient}
            onClick={() => { if (recipient) void updateRecommendation(recipient.id, "POST",
              { lessonId: preview.course.lessonId, version: preview.course.version }, recipient.name); }}>{recipient ? `Share with ${recipient.name}` : "Share lesson"}</button>
          <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => setChoosingRecipient(false)}>Cancel</button>
        </div>
      </div>}
      <section className="pt-panel pt-lesson" data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
        <AdaptiveExplore key={preview.envelope.snapshot.id} preview previewLanguage={preview.course.language} scope="caregiver-preview" active
          lesson={preview.envelope.snapshot.guide} envelope={preview.envelope} language={preview.course.language}
          voiceEnabled={voiceEnabled} onExit={() => setPreview(null)} />
      </section>
    </div> : <>
      {!sharedOnly && <div className="pt-field">
        <label className="pt-label" htmlFor="library-filter">Search by title, topic or language</label>
        <input id="library-filter" className="pt-input" type="search" value={filter} onChange={event => setFilter(event.target.value)} />
      </div>}
      {!library && (error
        ? <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => { setError(""); setReload(current => current + 1); }}>Try again</button></div>
        : <p className="pt-meta" role="status">Loading lessons…</p>)}
      {!sharedOnly && <>{library && matches.length === 0 && <p className="pt-meta">No matching published lessons.</p>}
        <ul className="pt-list">{matches.map(course => <li key={`${course.lessonId}:${course.language}`} className="pt-list-item is-compact">
          <span className="pt-pic" data-topic={topicSlug(course.topic)}><TopicArt topic={course.topic} /></span>
          <span className="pt-stack is-tight"><span className="pt-h3" lang={course.language}>{course.title}</span>
            <span className="pt-meta">{course.topic} · {languageName[course.language]}</span></span>
          <button type="button" className="pt-btn is-soft" aria-label={`Preview ${course.title}`} disabled={busy} onClick={() => void openPreview(course)}>Preview</button>
        </li>)}</ul>
        <h2 className="pt-h2">Shared lessons</h2></>}
      {library && !recommendations?.length && <p className="pt-meta">No lessons shared yet.</p>}
      <ul className="pt-list">{recommendations?.map(course => <li key={course.id} className="pt-list-item is-compact">
        <span className="pt-avatar is-large" aria-hidden="true">{course.version}</span>
        <span className="pt-stack is-tight"><span className="pt-h3">{course.title}</span>
          <span className="pt-meta">{course.recipient} · Edition {course.version}</span></span>
        <button type="button" className="pt-btn is-ghost" aria-label={`Withdraw ${course.title} for ${course.recipient}`} disabled={busy}
          onClick={() => void updateRecommendation(course.profileId, "DELETE", { id: course.id }, course.recipient)}>Withdraw</button>
      </li>)}</ul>
    </>}
  </section>;
}
