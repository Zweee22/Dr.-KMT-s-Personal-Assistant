"use client";

import { useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { stepText, suggestionModes } from "@/lib/explore-authoring-input";
import type { CmsLesson } from "@/lib/explore-cms";
import type { GuideStep } from "@/lib/explore";

type Suggestion = { index: number; revision: number; baseline: string; original: string; text: string; mode: typeof suggestionModes[number] };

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

  return <Collapsible trigger={<Text weight="semibold">Improve a step with AI</Text>}>
    <VStack gap={3} paddingBlockStart={3}>
      <Text>AI receives only the selected saved step’s question and Yes/No wording, the category, and the language. Remove any personal details before requesting a suggestion.</Text>
      <HStack gap={3} wrap="wrap">
        <Selector label="Step" value={String(selectedIndex)}
          options={lesson.guide.steps.map((_, index) => ({ value: String(index), label: `Step ${index + 1}` }))}
          onChange={value => setSelection(value ?? "0")} isDisabled={busy || disabled} />
        <Selector label="What to improve" value={mode} options={suggestionModes.map(({ value, label }) => ({ value, label }))}
          onChange={value => setMode(value ?? "simplify")} isDisabled={busy || disabled} />
      </HStack>
      {dirty && !suggestion && <Text>Save your edits before requesting a suggestion.</Text>}
      {error && <Text role="alert">{error}</Text>}
      {busy && <Text role="status">Preparing a suggestion…</Text>}
      <HStack><Button label="Get suggestion" isDisabled={dirty || busy || disabled || !lesson.guide.steps[selectedIndex]} onClick={() => void request()} /></HStack>
      {suggestion && <VStack gap={2}>
        <Text weight="semibold">{suggestion.mode.label} · Step {suggestion.index + 1}</Text>
        <Text>Current wording: {suggestion.original}</Text>
        <Text>AI suggestion: {suggestion.text}</Text>
        {stale && <Text role="alert">This step changed. Ask for a new suggestion.</Text>}
        <HStack gap={2} wrap="wrap">
          <Button label="Accept suggestion" variant="primary" isDisabled={!!stale || disabled} onClick={accept} />
          <Button label="Reject suggestion" onClick={() => setSuggestion(null)} />
        </HStack>
      </VStack>}
    </VStack>
  </Collapsible>;
}
