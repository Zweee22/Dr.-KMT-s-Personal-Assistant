"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { authoringTopics, devices, paces, startingPoints } from "@/lib/explore-authoring-input";
import DraftStart from "../draft-start";

export default function LessonCreation({ people }: { people: { value: string; label: string }[] }) {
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

  if (!withAi) return <HStack gap={3} wrap="wrap">
    <Button variant="primary" label="Create with AI" onClick={() => setWithAi(true)} />
    <DraftStart manual={{}} />
  </HStack>;
  return <VStack gap={4}>
    <Heading level={2}>Create with AI</Heading>
    <Text>AI creates a private draft for you to review. Choose one of the seven topics supported by the editor.</Text>
    <form onSubmit={event => { event.preventDefault(); void generate(); }}>
      <VStack gap={3}>
        <Selector label="Topic" value={topic} options={authoringTopics} isDisabled={busy} onChange={value => {
          setTopic(value ?? ""); setQuestion(""); setAnswer("");
        }} />
        <Selector label="Lesson language" value={language} options={[{ value: "en", label: "English" }, { value: "my", label: "Burmese" }]}
          isDisabled={busy} onChange={value => { setLanguage(value ?? "en"); setQuestion(""); setAnswer(""); }} />
        <TextArea label="What do you want to teach?" maxLength={1200} value={task} isDisabled={busy}
          onChange={value => { setTask(value); setQuestion(""); setAnswer(""); }} />
        <TextArea label="Additional teaching instructions" isOptional maxLength={800} value={guidance} isDisabled={busy} onChange={setGuidance}
          description="Keep names, contact details, health information, and credentials out of the request." />
        {!!people.length && <Selector label="Personalize for a household member" value={person || "general"}
          options={[{ value: "general", label: "General lesson" }, ...people]} isDisabled={busy}
          onChange={value => { setPerson(value === "general" ? "" : value ?? ""); setConfirmed(false); }} />}
        {person && <VStack gap={3}>
          <Text weight="semibold">Preferences sent to AI</Text>
          <Selector label="Device" value={device} options={devices} isDisabled={busy} onChange={value => { setDevice(value ?? "unknown"); setConfirmed(false); }} />
          <Selector label="Teaching pace" value={pace} options={paces} isDisabled={busy} onChange={value => { setPace(value ?? "standard"); setConfirmed(false); }} />
          <Selector label="Starting point" value={startingPoint} options={startingPoints} isDisabled={busy}
            onChange={value => { setStartingPoint(value ?? "beginning"); setConfirmed(false); }} />
          <Text>Only the three selected preferences are sent, along with the lesson request. The person’s name and profile details stay in Care Companion.</Text>
          <CheckboxInput label="Use these preferences in the AI request" value={confirmed} onChange={setConfirmed} isDisabled={busy} />
        </VStack>}
        {question && <VStack gap={2}>
          <Text role="status">{question}</Text>
          <TextArea label="Your answer" maxLength={400} value={answer} onChange={setAnswer} isDisabled={busy} />
        </VStack>}
        {error && <Text role="alert">{error}</Text>}
        {busy && <Text role="status">Preparing a private draft…</Text>}
        <HStack gap={2} wrap="wrap">
          <Button type="submit" variant="primary" label={question ? "Continue with answer" : "Generate draft"}
            isDisabled={busy || !topic || !task.trim() || (!!person && !confirmed) || (!!question && !answer.trim())} />
        </HStack>
      </VStack>
    </form>
    {!busy && <DraftStart manual={{ topic, language }} />}
  </VStack>;
}
