"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import StepSuggestions from "./step-suggestions";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import LessonEditorFields, { type EditorVisual } from "@/app/ui/lesson-editor/fields";
import type { CmsLesson } from "@/lib/explore-cms";
import type { ExploreResult } from "@/lib/explore";
import { normalizeCmsSteps } from "@/lib/explore-cms-format";
import { cmsEditorErrors } from "@/lib/explore-cms-editor";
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

  return <VStack gap={4}>
    <Heading level={1}>{preview ? "Lesson preview" : "Edit lesson draft"}</Heading>
    {sourceTitle && <Text color="secondary">Adapted from {sourceTitle}, edition {sourceVersion}.</Text>}
    {aiGenerated && <Banner status="info" title="Started with AI" description="Review every instruction and illustration before publishing. AI output may be inaccurate." collapsible={false} />}
    {message && <Text role="status">{message}</Text>}
    {error && <Banner role="alert" title={error} status="error" collapsible={false} />}
    {preview ? <>
      <HStack><Button label="Back to editor" onClick={() => setPreview(null)} /></HStack>
      <section data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
        <AdaptiveExplore active preview scope="caregiver-draft-preview" lesson={preview}
          language={lesson.language} publicMediaBase={`${endpoint}/media`} onExit={() => setPreview(null)} />
      </section>
    </> : <>
      <LessonEditorFields caregiver lesson={lesson} change={value => { setLesson(value); setDirty(true); }}
        steps={steps => { setLesson({ ...lesson, guide: { ...lesson.guide, steps: normalizeCmsSteps(steps) } }); setDirty(true); }}
        uploadImage={uploadImage} visuals={visuals} mediaBase={`${endpoint}/media`}
        missingImages={[...missingImages, ...failedImages]}
        onImageError={key => setFailedImages(keys => keys.includes(key) ? keys : [...keys, key])} busy={busy} errors={showErrors ? cmsEditorErrors(lesson) : {}} />
      <StepSuggestions lesson={lesson} revision={revision} dirty={dirty} disabled={busy}
        onAccept={(index, step) => {
          setLesson(current => ({ ...current, guide: { ...current.guide, steps: current.guide.steps.map((item, i) => i === index ? step : item) } }));
          setDirty(true);
          setMessage("Suggestion added to your unsaved changes.");
        }} />
      <HStack gap={2} wrap="wrap">
        <Button label="Save draft" variant="primary" isDisabled={busy} onClick={() => void perform("save")} />
        <Button label="Preview" isDisabled={busy} onClick={() => void perform("preview")} />
        <Button label="Publish privately" isDisabled={busy || dirty} onClick={() => setConfirmPublish(true)} />
        <Button label="Delete draft" variant="destructive" isDisabled={busy} onClick={() => setConfirmDelete(true)} />
      </HStack>
      <Text color="secondary">Save changes before publishing. Publishing keeps the course private until you choose who to share it with.</Text>
      <AlertDialog title="Publish this lesson privately?" description="Confirm that you reviewed the instructions and have permission to use the illustrations. Existing shares stay on their current editions."
        actionLabel="Publish privately" isOpen={confirmPublish} onOpenChange={setConfirmPublish}
        onAction={() => { setConfirmPublish(false); void publish(); }} />
      <AlertDialog title="Delete this draft?" description="This removes your draft and its private illustrations."
        actionLabel="Delete draft" actionVariant="destructive" isOpen={confirmDelete}
        onOpenChange={setConfirmDelete} onAction={() => { setConfirmDelete(false); void perform("delete"); }} />
    </>}
  </VStack>;
}
