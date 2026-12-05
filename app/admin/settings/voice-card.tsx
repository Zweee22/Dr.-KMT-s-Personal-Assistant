"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { VOICE_RANGES } from "@/lib/app-settings-schema";
import { lessonEstimateUsd, STYLE_PRESETS, VOICE_MODELS, VOICE_NAMES, VOICE_PRICES, VOICE_PRICES_CHECKED, type VoiceSettings } from "@/lib/lesson-voice";

type Usage = { clips: number; minutes: number; estCostUsd: number; plays: number };
const SPEEDS = Array.from({ length: 11 }, (_, i) => (0.75 + i * 0.05).toFixed(2));
const STYLE_OPTIONS = [...(Object.keys(STYLE_PRESETS) as (keyof typeof STYLE_PRESETS)[]).map(key => ({ value: key, label: STYLE_PRESETS[key].label })), { value: "custom", label: "Custom" }];
const LIMITS = [
  { key: "dailyListensPerProfile", label: "New clips per person per day", hint: "Saved clips replay free and do not count." },
  { key: "dailyListensGlobal", label: "New clips per day, whole app", hint: "0 means no overall cap." },
] as const;

/** Admin "Lesson voice" settings with a Try button, price guide and this month's spend. */
export default function VoiceCard({ value, onChange, disabled = false }: { value: VoiceSettings; onChange: (value: VoiceSettings) => void; disabled?: boolean }) {
  const [text, setText] = useState("Can you find the app named Google Maps on your phone? Tap the Google Maps icon to open it.");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage | "unavailable" | null>(null);

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings/voice-usage", { cache: "no-store" })
      .then(response => (response.ok ? response.json() : Promise.reject()))
      .then(body => { if (active) setUsage(body); }, () => { if (active) setUsage("unavailable"); });
    return () => { active = false; };
  }, []);

  const set = (patch: Partial<VoiceSettings>) => onChange({ ...value, ...patch });
  const noStyle = value.model.startsWith("tts-1");

  async function tryVoice() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/settings/try-voice", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ voice: value, text }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError([body.error ?? "The voice preview could not be completed.", ...(Array.isArray(body.errors) ? body.errors : [])].join(" "));
        return;
      }
      setAudioUrl(URL.createObjectURL(await response.blob()));
    } catch {
      setError("The voice preview could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padding={6}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>Lesson voice</Heading>
          <Text color="secondary">The Listen button in English lessons. Each new step is spoken once, saved, and replayed from saved audio. Burmese lessons keep the phone voice.</Text>
        </VStack>
        <VStack gap={4} maxWidth={640}>
          <Switch label="Listen uses the AI voice (English lessons)" description="When off, Listen uses the phone's own voice." value={value.enabled} isDisabled={disabled} onChange={enabled => set({ enabled })} />
          <Selector label="Model" value={value.model} isDisabled={disabled} options={VOICE_MODELS.map(model => ({ value: model, label: model }))}
            onChange={model => set({ model: (model ?? value.model) as VoiceSettings["model"] })} />
          <Selector label="Voice" value={value.voice} isDisabled={disabled} options={VOICE_NAMES.map(name => ({ value: name, label: name }))}
            onChange={voice => set({ voice: (voice ?? value.voice) as VoiceSettings["voice"] })} />
          <Selector label="Style" description={noStyle ? "Only gpt-4o-mini-tts follows a speaking style." : undefined} value={value.style} isDisabled={disabled || noStyle} options={STYLE_OPTIONS}
            onChange={style => set({ style: (style ?? value.style) as VoiceSettings["style"] })} />
          {value.style === "custom" && (
            <TextArea label="Custom style" description={`${value.customStyle.length}/600`} rows={4} maxLength={600} value={value.customStyle} isDisabled={disabled || noStyle}
              onChange={customStyle => set({ customStyle })} />
          )}
          <Selector label="Speed" value={value.speed.toFixed(2)} isDisabled={disabled} options={SPEEDS.map(speed => ({ value: speed, label: speed }))}
            onChange={speed => set({ speed: Number(speed ?? value.speed) })} />
          {LIMITS.map(limit => {
            const range = VOICE_RANGES[limit.key];
            const current = value[limit.key];
            const invalid = !Number.isInteger(current) || current < range.min || current > range.max;
            return (
              <NumberInput key={limit.key} label={limit.label} description={`${limit.hint} ${range.min.toLocaleString()}–${range.max.toLocaleString()}`}
                value={Number.isNaN(current) ? null : current} min={range.min} max={range.max} step={1} isDisabled={disabled}
                status={invalid ? { type: "error", message: `Enter a whole number from ${range.min.toLocaleString()} to ${range.max.toLocaleString()}.` } : undefined}
                onChange={next => set({ [limit.key]: next })} />
            );
          })}
          <Text color="secondary">
            Price: {VOICE_PRICES[value.model].label} (prices checked {VOICE_PRICES_CHECKED}) · a 10-step lesson ≈ ${lessonEstimateUsd(value.model, value.speed).toFixed(3)}
          </Text>
          <Text color="secondary">
            {usage === null ? "This month: loading…" : usage === "unavailable" ? "Spend not available yet."
              : `This month: ${usage.clips} new clips · ${usage.minutes} min · ≈ $${usage.estCostUsd.toFixed(3)} · ${usage.plays} plays from saved audio`}
          </Text>
          <TextArea label="Test text" description={`${text.length}/1500`} rows={3} maxLength={1500} value={text} isDisabled={busy} onChange={setText} />
          <HStack><Button variant="primary" isLoading={busy} isDisabled={!text.trim()} onClick={() => tryVoice()} label="▶ Try this voice" /></HStack>
          {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
          {audioUrl && <audio controls autoPlay src={audioUrl} aria-label="Voice preview" />}
        </VStack>
      </VStack>
    </Card>
  );
}
