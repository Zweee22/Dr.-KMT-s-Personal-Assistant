"use client";

import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { AUTHORING_CATEGORIES, LESSON_AUTHORING_RANGES, type AuthoringCategory, type LessonAuthoringSettings } from "@/lib/app-settings-schema";

const CATEGORY_LABELS: Record<AuthoringCategory, string> = {
  "google-maps": "Google Maps", "google-translate": "Google Translate", grab: "Grab", uber: "Uber",
  "food-ordering": "Food ordering", "online-payments": "Online payments", "hotel-booking": "Hotel booking", other: "Other",
};
const LIMITS = [
  { key: "dailyPerCaregiver", label: "AI drafts per caregiver per day", hint: "0 turns Create with AI off." },
  { key: "dailyGlobal", label: "AI drafts per day, whole app", hint: "Safety cap across all caregivers." },
] as const;
const TOPICS = [
  { key: "allowedTopics", label: "Also allowed topics", hint: "One per line, e.g. How to use Slow Tech. Still digital teaching only.", max: LESSON_AUTHORING_RANGES.topics },
  { key: "blockedTopics", label: "Blocked topics", hint: "One per line, e.g. Crypto trading. The AI declines these.", max: LESSON_AUTHORING_RANGES.topics },
  { key: "blockedReply", label: "Message for a blocked topic", hint: "Shown to the caregiver. Leave empty to show the AI's own reason.", max: LESSON_AUTHORING_RANGES.blockedReply },
] as const;

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <Card padding={6}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>{title}</Heading>
          <Text color="secondary">{hint}</Text>
        </VStack>
        <VStack gap={4} maxWidth={640}>{children}</VStack>
      </VStack>
    </Card>
  );
}

/** Admin "AI lesson creation" settings: what caregivers' Create with AI may do. */
export default function LessonAuthoringCard({ value, onChange, disabled = false }: { value: LessonAuthoringSettings; onChange: (value: LessonAuthoringSettings) => void; disabled?: boolean }) {
  const set = (patch: Partial<LessonAuthoringSettings>) => onChange({ ...value, ...patch });
  return (
    <VStack gap={5}>
      <Section title="Daily limits" hint="Counted per UTC day. Failed attempts and AI questions count too.">
        {LIMITS.map(limit => {
          const range = LESSON_AUTHORING_RANGES[limit.key];
          const current = value[limit.key];
          const invalid = !Number.isInteger(current) || current < range.min || current > range.max;
          return (
            <NumberInput key={limit.key} label={limit.label} description={`${limit.hint} ${range.min.toLocaleString()}–${range.max.toLocaleString()}`}
              value={Number.isNaN(current) ? null : current} min={range.min} max={range.max} step={1} isDisabled={disabled}
              status={invalid ? { type: "error", message: `Enter a whole number from ${range.min.toLocaleString()} to ${range.max.toLocaleString()}.` } : undefined}
              onChange={next => set({ [limit.key]: next })} />
          );
        })}
      </Section>
      <Section title="Categories AI may draft" hint="A switched-off category disappears from Create with AI. Caregivers can still write lessons in it by hand.">
        {AUTHORING_CATEGORIES.map(category => (
          <Switch key={category} label={CATEGORY_LABELS[category]} value={value.categories[category]} isDisabled={disabled}
            onChange={on => set({ categories: { ...value.categories, [category]: on } })} />
        ))}
      </Section>
      <Section title="Topics" hint="Passed to the AI as guidance. The fixed safety rules always win: never ask for passwords, PINs or one-time codes, no personal details, payment safety, no health advice and no made-up buttons.">
        {TOPICS.map(topic => (
          <TextArea key={topic.key} label={topic.label} description={`${topic.hint} ${value[topic.key].length}/${topic.max}`} rows={3} maxLength={topic.max}
            value={value[topic.key]} isDisabled={disabled} onChange={text => set({ [topic.key]: text })} />
        ))}
      </Section>
    </VStack>
  );
}
