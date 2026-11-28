"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { SaveEnvelope } from "@/lib/explore-saved";

type Course = { lessonId: string; version: number; title: string; topic: string };
type Shared = Omit<Course, "topic"> & { id: string; language: string };
type Library = { courses: Course[]; recommendations: Shared[] };

export default function CourseLibrarySection({ profileId }: { profileId: string }) {
  const url = `/api/profiles/${encodeURIComponent(profileId)}/explore`;
  const [library, setLibrary] = useState<Library | null>(null);
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState<{ course: Course; envelope: SaveEnvelope } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data: Library = await response.json();
      if (!controller.signal.aborted) setLibrary(data);
    }).catch(() => { if (!controller.signal.aborted) setError("Could not load the course library."); });
    return () => controller.abort();
  }, [url, reload]);

  async function act(action: "preview" | "share" | "withdraw", course: Course | Shared) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const key = { lessonId: course.lessonId, version: course.version };
      const query = new URLSearchParams({ lessonId: key.lessonId, version: String(key.version) });
      const response = await fetch(action === "preview" ? `${url}?${query}` : url, {
        cache: "no-store",
        ...(action === "preview" ? {} : {
          method: action === "share" ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action === "withdraw" && "id" in course ? { id: course.id } : key),
        }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (action === "preview" && "topic" in course) {
        setPreview({ course, envelope: { signature: "preview-only", snapshot: {
          id: crypto.randomUUID(), version: 1, language: data.language, generatedAt: new Date().toISOString(),
          device: "unknown", guide: data.guide,
        } } });
      } else {
        setPreview(null);
        setMessage(action === "share" ? "Lesson shared." : "Recommendation withdrawn.");
        setReload(current => current + 1);
      }
    } catch {
      setError(action === "preview" ? "Could not preview this lesson." : "Could not update the recommendation. Please try again.");
    } finally { setBusy(false); }
  }

  const query = filter.trim().toLowerCase();
  const matches = library?.courses.filter(course => `${course.title} ${course.topic}`.toLowerCase().includes(query)) ?? [];

  return <VStack gap={4}>
    <Heading level={3} accessibilityLevel={2}>Course Library</Heading>
    {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    {message && <Text role="status">{message}</Text>}
    {preview ? <VStack gap={4}>
      <HStack gap={3}>
        <Button label="Back to Course Library" isDisabled={busy} onClick={() => setPreview(null)} />
        <Button variant="primary" label="Share lesson" isDisabled={busy} onClick={() => void act("share", preview.course)} />
      </HStack>
      <section data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
        <AdaptiveExplore key={preview.envelope.snapshot.id} preview previewProfileId={profileId} scope="caregiver-preview" active
          lesson={preview.envelope.snapshot.guide} envelope={preview.envelope} language={preview.envelope.snapshot.language}
          onExit={() => setPreview(null)} />
      </section>
    </VStack> : <>
      <TextInput label="Search by title or topic" value={filter} onChange={setFilter} />
      {!library && (error
        ? <Button label="Try again" onClick={() => { setError(""); setReload(current => current + 1); }} />
        : <Text role="status">Loading lessons…</Text>)}
      {library && matches.length === 0 && <Text>No matching published lessons.</Text>}
      <List listStyle="none">{matches.map(course => <ListItem key={course.lessonId} label={course.title} description={course.topic}
        endContent={<Button label="Preview" aria-label={`Preview ${course.title}`} isDisabled={busy} onClick={() => void act("preview", course)} />} />)}</List>
      <Heading level={3} accessibilityLevel={3}>Shared lessons</Heading>
      {library && !library.recommendations.length && <Text>No lessons shared yet.</Text>}
      <List listStyle="none">{library?.recommendations.map(course => <ListItem key={course.id} label={course.title}
        description={`Edition ${course.version}`}
        endContent={<Button label="Withdraw" aria-label={`Withdraw ${course.title}, edition ${course.version}`} isDisabled={busy} onClick={() => void act("withdraw", course)} />} />)}</List>
    </>}
  </VStack>;
}
