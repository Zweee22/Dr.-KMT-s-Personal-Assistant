"use client";

import { Banner } from "@astryxdesign/core/Banner";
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
      <Section title="What lessons caregivers may create" hint="Instructions to the AI. Pre-filled with the original rules: digital skills only, no cooking or gardening. Rewrite them to allow or block topics, e.g. “Also allow cooking lessons. Never teach crypto trading.”">
        <TextArea label="Lesson scope instructions" description={`${value.scopeInstructions.length}/${LESSON_AUTHORING_RANGES.prompt}`} rows={12}
          maxLength={LESSON_AUTHORING_RANGES.prompt} value={value.scopeInstructions} isDisabled={disabled} onChange={text => set({ scopeInstructions: text })} />
      </Section>
      <Section title="Safety rules" hint="Always placed last in the AI instructions and take precedence over everything above.">
        <Banner status="warning" title="These rules protect older adults (passwords and codes, personal details, payments and orders, health, made-up buttons). Changes apply to new AI drafts within about a minute. Every save is kept in History and can be restored." collapsible={false} />
        <TextArea label="Lesson safety rules" description={`${value.safetyRules.length}/${LESSON_AUTHORING_RANGES.prompt}`} rows={12}
          maxLength={LESSON_AUTHORING_RANGES.prompt} value={value.safetyRules} isDisabled={disabled} onChange={text => set({ safetyRules: text })} />
      </Section>
    </VStack>
  );
}
