"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StepSuggestions from "./step-suggestions";
import CaregiverFields from "./caregiver-fields";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { EditorVisual } from "@/app/ui/lesson-editor/fields";
import type { CmsLesson } from "@/lib/explore-cms";
import type { ExploreResult } from "@/lib/explore";
import { normalizeCmsSteps } from "@/lib/explore-cms-format";
import { cmsEditorErrors, unverifiedControlSteps } from "@/lib/explore-cms-editor";
import { Confirm, Notice, Strip } from "@/app/ui/portal/kit";
import { ArrowLeft, CheckGlyph, EyeGlyph, TrashGlyph } from "@/app/ui/portal/line-art";
import "@/app/assistant/parent-chat.css";

type DraftReply = { revision?: number; lesson?: CmsLesson; preview?: ExploreResult; missing?: number[]; details?: string[]; error?: string };

export default function DraftEditor({ initial, initialRevision, visuals, missingImages, sourceTitle, sourceVersion, aiGenerated = false }: {
  initial: CmsLesson;
  initialRevision: number;
  visuals: EditorVisual[];
  missingImages: string[];
  sourceTitle: string | null;
  sourceVersion: number | null;
  aiGenerated?: boolean;
}) {
  const router = useRouter();
  const [lesson, setLesson] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [preview, setPreview] = useState<ExploreResult | null>(null);
  const endpoint = `/api/explore/drafts/${initial.id}`;

  useEffect(() => {
    if (!dirty) return;
    function confirmLeave(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [dirty]);

  async function send(action: "save" | "preview" | "delete", atRevision = revision): Promise<DraftReply> {
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, revision: atRevision, ...(action !== "delete" ? { lesson } : {}) }) });
    const result: DraftReply = await response.json();
    if (!response.ok) throw new Error([result.error, ...(result.details ?? [])].filter(Boolean).join(" "));
    return result;
  }

  function update(result: DraftReply) {
    if (result.lesson && result.revision) {
      setLesson(result.lesson);
      setRevision(result.revision);
      setDirty(false);
    }
  }

  async function perform(action: "save" | "preview" | "delete") {
    setBusy(true);
    setMessage("");
    setError("");
    setShowErrors(action === "preview");
    try {
      if (action === "preview") {
        const result = await send("preview");
        setPreview(result.preview ?? null);
        if (result.missing?.length) setMessage(`Replace the unavailable illustrations on steps ${result.missing.join(", ")}.`);
      } else {
        const result = await send(action);
        if (action === "delete") {
          setDirty(false);
          router.replace("/courses");
          router.refresh();
        } else {
          update(result);
          setMessage("Draft saved.");
        }
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not complete the draft action.");
    } finally { setBusy(false); }
  }

  async function publish() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/explore/private/${initial.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", revision, reviewed: true }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error);
      }
      router.push(`/courses/published/${initial.id}`);
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not publish this lesson.");
      setBusy(false);
    }
  }

  async function uploadImage(index: number, file: File) {
    if (file.size > 5 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG or WebP image up to 5 MiB.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = dirty ? await send("save") : null;
      if (saved) update(saved);
      const response = await fetch(`${endpoint}?step=${index}&revision=${saved?.revision ?? revision}`, {
        method: "POST", headers: { "Content-Type": file.type }, body: file,
      });
      const result: DraftReply = await response.json();
      if (!response.ok) throw new Error(result.error);
      update(result);
      setMessage("Illustration saved. Describe it so the lesson makes sense without the image.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not upload the illustration.");
    } finally { setBusy(false); }
  }

  const status = <>
    {message && <Notice tone="ok" title={message} />}
    {error && <Notice tone="error" title={error} />}
  </>;

  if (preview) return <div className="pt-stack">
    <button type="button" className="pt-back" onClick={() => setPreview(null)}><ArrowLeft />Back to editor</button>
    <h1 className="pt-h1">Lesson preview</h1>
    <p className="pt-lede">This is how the lesson will look to the person you share it with.</p>
    {status}
    <section className="pt-panel pt-lesson" data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
      <AdaptiveExplore active preview scope="caregiver-draft-preview" lesson={preview}
        language={lesson.language} publicMediaBase={`${endpoint}/media`} onExit={() => setPreview(null)} />
    </section>
  </div>;

  const count = lesson.guide.steps.length;
  const unverified = unverifiedControlSteps(lesson.guide.steps);
  return <>
    <div className="pt-stack">
      <Link href="/courses" className="pt-back"><ArrowLeft />My courses</Link>
      <div className="pt-stack is-tight">
        <h1 className="pt-h1">Edit lesson draft</h1>
        {sourceTitle && <p className="pt-meta">Adapted from {sourceTitle}, edition {sourceVersion}.</p>}
      </div>
      {aiGenerated && <Notice title="Started with AI">Review every instruction and illustration before publishing. AI output may be inaccurate.
        {unverified.length > 0 && <> Check the button and menu names in {unverified.length > 1 ? "checkpoints" : "checkpoint"} {unverified.join(", ")} on your family member’s phone; no help page confirms them.</>}</Notice>}
    </div>
    <div className="pt-editor">
      <div className="pt-stack is-loose">
        <CaregiverFields lesson={lesson} change={value => { setLesson(value); setDirty(true); }}
          steps={next => { setLesson({ ...lesson, guide: { ...lesson.guide, steps: normalizeCmsSteps(next) } }); setDirty(true); }}
          uploadImage={uploadImage} visuals={visuals} mediaBase={`${endpoint}/media`}
          missingImages={[...missingImages, ...failedImages]}
          onImageError={key => setFailedImages(keys => keys.includes(key) ? keys : [...keys, key])} busy={busy}
          errors={showErrors ? cmsEditorErrors(lesson) : {}} />
        <StepSuggestions lesson={lesson} revision={revision} dirty={dirty} disabled={busy}
          onAccept={(index, step) => {
            setLesson(current => ({ ...current, guide: { ...current.guide, steps: current.guide.steps.map((item, i) => i === index ? step : item) } }));
            setDirty(true);
            setMessage("Suggestion added to your unsaved changes.");
          }} />
      </div>
      <aside className="pt-editor-side" aria-label="Draft actions">
        <div className="pt-panel pt-stack">
          <div className="pt-stack is-tight">
            <h2 className="pt-h3">{lesson.guide.title.trim() || "Untitled lesson"}</h2>
            <p className="pt-meta" role="status">{busy ? "Working…" : dirty ? "Unsaved changes" : "All changes saved"}</p>
            <Strip total={count} label={`${count} checkpoint${count === 1 ? "" : "s"}`} />
          </div>
          {status}
          <button type="button" className="pt-btn is-primary is-block" disabled={busy} onClick={() => void perform("save")}><CheckGlyph />Save draft</button>
          <button type="button" className="pt-btn is-soft is-block" disabled={busy} onClick={() => void perform("preview")}><EyeGlyph />Preview</button>
          <button type="button" className="pt-btn is-ghost is-block" disabled={busy || dirty} onClick={() => setConfirmPublish(true)}>Publish privately</button>
          <p className="pt-hint">Save changes before publishing. Publishing keeps the course private until you choose who to share it with.</p>
        </div>
        <div className="pt-panel">
          <button type="button" className="pt-btn is-danger is-block" disabled={busy} onClick={() => setConfirmDelete(true)}><TrashGlyph />Delete draft</button>
        </div>
      </aside>
    </div>
    <Confirm open={confirmPublish} title="Publish this lesson privately?"
      description="Confirm that you reviewed the instructions and have permission to use the illustrations. Existing shares stay on their current editions."
      actionLabel="Publish privately" onCancel={() => setConfirmPublish(false)}
      onConfirm={() => { setConfirmPublish(false); void publish(); }} />
    <Confirm open={confirmDelete} danger title="Delete this draft?" description="This removes your draft and its private illustrations."
      actionLabel="Delete draft" onCancel={() => setConfirmDelete(false)}
      onConfirm={() => { setConfirmDelete(false); void perform("delete"); }} />
  </>;
}
