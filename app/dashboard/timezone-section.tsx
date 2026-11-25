"use client";
import { useState, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

const friendly: Record<string, string> = { "Asia/Yangon": "Yangon (Myanmar)", "Europe/Berlin": "Berlin (Germany)", "Europe/London": "London (United Kingdom)", "Asia/Bangkok": "Bangkok (Thailand)", "Asia/Singapore": "Singapore", "UTC": "UTC (Universal time)" };
export function timezoneLabel(zone: string) {
  return friendly[zone] ?? `${zone.split("/").at(-1)?.replaceAll("_", " ")} (${zone.split("/")[0]})`;
}
export function timezoneOptions() {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  return [...new Set([...Object.keys(friendly), ...(intl.supportedValuesOf?.("timeZone") ?? [])])].sort();
}
export default function TimezoneSection({ profileId, timezone, onSaved }: { profileId: string; timezone: string; onSaved: (value: string) => void }) {
  const [value, setValue] = useState(timezone);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setFeedback(""); setError("");
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/timezone`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone: value.trim() }), cache: "no-store" });
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error();
      const data = await response.json();
      if (!response.ok || typeof data.timezone !== "string") { setError(typeof data.error === "string" ? data.error : "Could not save timezone. Please try again."); return; }
      onSaved(data.timezone); setValue(data.timezone); setFeedback("Timezone saved.");
    } catch { setError("Could not save timezone. Please try again."); }
    finally { setSaving(false); }
  }
  const options = timezoneOptions().map(zone => ({ value: zone, label: `${timezoneLabel(zone)} — ${zone}` }));
  return <form onSubmit={save} noValidate>
    <Card padding={6}>
      <VStack gap={4} maxWidth={640}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>Local timezone</Heading>
          <Text color="secondary">Currently: {timezoneLabel(timezone)} — {timezone}</Text>
        </VStack>
        <Selector label="Parent’s timezone" hasSearch searchPlaceholder="Type a city or timezone" description="Type a city or timezone to find a suggestion. The chat clock changes immediately. Medication schedules retain their historical timezones; future versions change no earlier than the next midnight in the previous timezone. Daylight-saving gaps will require review before reminders are enabled." options={options} value={value} onChange={next => { if (next) setValue(next); }} isDisabled={saving} />
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        {feedback && <Banner role="status" status="success" title={feedback} collapsible={false} />}
        <HStack><Button type="submit" variant="primary" isLoading={saving} label="Save timezone" /></HStack>
      </VStack>
    </Card>
  </form>;
}
