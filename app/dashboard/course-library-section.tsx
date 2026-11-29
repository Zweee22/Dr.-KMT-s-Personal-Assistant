"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";
import type { SaveEnvelope } from "@/lib/explore-saved";

type Language = "en" | "my";
type Course = { lessonId: string; version: number; title: string; topic: string; language: Language };
type Recipient = { id: string; name: string; language: Language };
type Shared = { id: string; profileId: string; recipient: string; version: number; title: string };
type Library = { courses: Course[]; recipients: Recipient[]; recommendations: Shared[] };
const catalog = "/api/explore/course-library";
const recipientUrl = (id: string) => `/api/profiles/${encodeURIComponent(id)}/explore`;
const languageName = { en: "English", my: "Burmese" };

export default function CourseLibrarySection({ sharedOnly = false, profileId, title = "Course Library" }: { sharedOnly?: boolean; profileId?: string; title?: string }) {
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

  return <VStack gap={4}>
    <Heading level={3} accessibilityLevel={2}>{sharedOnly ? "Recommended lessons" : title}</Heading>
    {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    {message && <Text role="status">{message}</Text>}
    {preview ? <VStack gap={4}>
      <HStack gap={3} wrap="wrap">
        <Button label="Back to Course Library" isDisabled={busy} onClick={() => setPreview(null)} />
        {!choosingRecipient && <Button variant="primary" label="Share lesson" isDisabled={busy} onClick={() => {
          setRecipientId(recipients.length === 1 ? recipients[0].id : "");
          setChoosingRecipient(true);
        }} />}
      </HStack>
      {choosingRecipient && <VStack gap={3}>
        {recipients.length > 1 && <Selector label="Share with" value={recipientId} isDisabled={busy}
          options={recipients.map(person => ({ value: person.id, label: person.name }))}
          onChange={id => setRecipientId(id ?? "")} />}
        {recipients.length === 1 && <Text>Share with {recipients[0].name}</Text>}
        {!recipients.length && <Text>No one you manage uses this lesson’s language.</Text>}
        <HStack gap={3} wrap="wrap">
          <Button variant="primary" label={recipient ? `Share with ${recipient.name}` : "Share lesson"} isDisabled={busy || !recipient}
            onClick={() => { if (recipient) void updateRecommendation(recipient.id, "POST",
              { lessonId: preview.course.lessonId, version: preview.course.version }, recipient.name); }} />
          <Button label="Cancel" isDisabled={busy} onClick={() => setChoosingRecipient(false)} />
        </HStack>
      </VStack>}
      <section data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
        <AdaptiveExplore key={preview.envelope.snapshot.id} preview previewLanguage={preview.course.language} scope="caregiver-preview" active
          lesson={preview.envelope.snapshot.guide} envelope={preview.envelope} language={preview.course.language}
          onExit={() => setPreview(null)} />
      </section>
    </VStack> : <>
      {!sharedOnly && <TextInput label="Search by title, topic or language" value={filter} onChange={setFilter} />}
      {!library && (error
        ? <Button label="Try again" onClick={() => { setError(""); setReload(current => current + 1); }} />
        : <Text role="status">Loading lessons…</Text>)}
      {!sharedOnly && <>{library && matches.length === 0 && <Text>No matching published lessons.</Text>}
      <List listStyle="none">{matches.map(course => <ListItem key={`${course.lessonId}:${course.language}`} label={course.title}
        description={`${course.topic} · ${languageName[course.language]}`}
        endContent={<Button label="Preview" aria-label={`Preview ${course.title}`} isDisabled={busy} onClick={() => void openPreview(course)} />} />)}</List>
      <Heading level={3} accessibilityLevel={3}>Shared lessons</Heading></>}
      {library && !recommendations?.length && <Text>No lessons shared yet.</Text>}
      <List listStyle="none">{recommendations?.map(course => <ListItem key={course.id} label={course.title}
        description={`${course.recipient} · Edition ${course.version}`}
        endContent={<Button label="Withdraw" aria-label={`Withdraw ${course.title} for ${course.recipient}`} isDisabled={busy}
          onClick={() => void updateRecommendation(course.profileId, "DELETE", { id: course.id }, course.recipient)} />} />)}</List>
    </>}
  </VStack>;
}
