// Client-safe constants and maths for lesson voice (OpenAI text-to-speech).
export const VOICE_MODELS = ["gpt-4o-mini-tts", "tts-1", "tts-1-hd"] as const;
export const VOICE_NAMES = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse"] as const;
export const VOICE_STYLES = ["instructor", "guide", "narrator", "custom"] as const;
export type VoiceModel = (typeof VOICE_MODELS)[number];

export const STYLE_PRESETS: Record<"instructor" | "guide" | "narrator", { label: string; text: string }> = {
  instructor: {
    label: "Calm instructor",
    text: "Voice: a calm, clear instructor giving step-by-step directions. Tone: neutral and confident, not chatty, not overly sweet. Pace: slow and even. Read the question with a natural rising tone, pause for one second, then read the instruction as a clear, simple direction. Stress the key words: the app name and the action word (Tap, Open).",
  },
  guide: {
    label: "Patient guide",
    text: "Voice: a friendly, patient guide sitting next to an older person, showing them their phone. Tone: reassuring but practical; this is a how-to instruction. Pace: slow, with short pauses after each sentence. Pronounce app and button names clearly, as if pointing at them.",
  },
  narrator: {
    label: "Tutorial narrator",
    text: "Voice: a clear, professional narrator for an accessibility tutorial. Tone: plain, precise and steady, like a well-made help video. Pace: measured, slightly slower than normal. Clear diction; no emotion beyond calm. Brief pause between the question and the instruction.",
  },
};

export type VoiceSettings = {
  enabled: boolean;
  model: VoiceModel;
  voice: (typeof VOICE_NAMES)[number];
  style: (typeof VOICE_STYLES)[number];
  customStyle: string;
  speed: number;
  dailyListensPerProfile: number;
  dailyListensGlobal: number;
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  model: "gpt-4o-mini-tts",
  voice: "coral",
  style: "instructor",
  customStyle: "",
  speed: 0.9,
  dailyListensPerProfile: 100,
  dailyListensGlobal: 2000,
};

export const VOICE_PRICES_CHECKED = "2026-12-05";
export const VOICE_PRICES: Record<VoiceModel, { unit: "chars" | "minutes"; usd: number; label: string }> = {
  "gpt-4o-mini-tts": { unit: "minutes", usd: 0.015, label: "about $0.015 per audio minute (estimate)" },
  "tts-1": { unit: "chars", usd: 15 / 1_000_000, label: "$15 per 1M characters" },
  "tts-1-hd": { unit: "chars", usd: 30 / 1_000_000, label: "$30 per 1M characters" },
};

export function normalizeSpeechText(text: string): string | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || t.length > 1500 || /(https?:\/\/|www\.|<\/?[a-z])/i.test(t)) return null;
  return t;
}

export function styleInstructions(v: VoiceSettings): string | undefined {
  if (v.model !== "gpt-4o-mini-tts") return undefined;
  if (v.style === "custom") return v.customStyle.trim() || undefined;
  return STYLE_PRESETS[v.style].text;
}

// OpenAI MP3 is 128 kbps CBR = 16000 bytes per second.
export const mp3Seconds = (bytes: number): number => Math.round((bytes / 16000) * 10) / 10;

export function estimateVoiceCostUsd(model: VoiceModel, chars: number, seconds: number): number {
  const p = VOICE_PRICES[model];
  const usd = p.unit === "chars" ? chars * p.usd : (seconds / 60) * p.usd;
  return Math.round(usd * 1e6) / 1e6;
}

// Price guide for admins: a 10-step lesson ≈ 10 × 150 characters, spoken at ~12 characters per second at speed 1.0.
export const lessonEstimateUsd = (model: VoiceModel, speed: number): number => estimateVoiceCostUsd(model, 1500, 1500 / 12 / speed);
