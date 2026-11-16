import { DEFAULT_PERSONA } from "./companion-instructions";

/**
 * Runtime settings edited in /admin/settings. Shared by the server and the admin UI.
 * DEFAULT_APP_SETTINGS reproduces the behaviour that was hard-coded before settings existed.
 * The SQL function save_app_settings re-checks the same structure and ranges.
 */
export const MODEL_OPTIONS = ["gpt-4.1", "gpt-4.1-mini"] as const;
export type ModelOption = (typeof MODEL_OPTIONS)[number];
export const NOTICE_AUDIENCES = ["parents", "caregivers", "all"] as const;
export type NoticeAudience = (typeof NOTICE_AUDIENCES)[number];

export type AiRouteSettings = { model: ModelOption; maxOutputTokens: number; timeoutSeconds: number };
export type AppSettings = {
  features: {
    webSearch: boolean; explore: boolean; cardGames: boolean; medications: boolean; voiceInput: boolean;
    /** Stage 2: parents can ask their caregiver for help from a lesson step. */
    caregiverHelp: boolean;
    /** Stage 2: phone/browser push notifications for help messages. */
    pushNotifications: boolean;
  };
  notice: { enabled: boolean; message: string; audience: NoticeAudience };
  ai: { chat: AiRouteSettings; explore: AiRouteSettings; help: AiRouteSettings };
  limits: {
    dailyAiMessagesPerProfile: number;
    dailyTranscriptionsPerProfile: number;
    dailyAiMessagesGlobal: number;
    maxMessageChars: number;
  };
  instructions: { persona: string; extraGuidance: string };
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  features: { webSearch: true, explore: true, cardGames: true, medications: true, voiceInput: true, caregiverHelp: false, pushNotifications: false },
  notice: { enabled: false, message: "", audience: "all" },
  ai: {
    chat: { model: "gpt-4.1", maxOutputTokens: 800, timeoutSeconds: 90 },
    explore: { model: "gpt-4.1", maxOutputTokens: 6500, timeoutSeconds: 55 },
    help: { model: "gpt-4.1", maxOutputTokens: 700, timeoutSeconds: 50 },
  },
  limits: { dailyAiMessagesPerProfile: 50, dailyTranscriptionsPerProfile: 20, dailyAiMessagesGlobal: 0, maxMessageChars: 4000 },
  instructions: { persona: DEFAULT_PERSONA, extraGuidance: "" },
};

type Range = { min: number; max: number };
export const AI_RANGES: Record<keyof AppSettings["ai"], { maxOutputTokens: Range; timeoutSeconds: Range }> = {
  chat: { maxOutputTokens: { min: 200, max: 2000 }, timeoutSeconds: { min: 15, max: 110 } },
  explore: { maxOutputTokens: { min: 2000, max: 8000 }, timeoutSeconds: { min: 20, max: 55 } },
  help: { maxOutputTokens: { min: 200, max: 1500 }, timeoutSeconds: { min: 15, max: 50 } },
};
export const LIMIT_RANGES: Record<keyof AppSettings["limits"], Range> = {
  dailyAiMessagesPerProfile: { min: 0, max: 500 },
  dailyTranscriptionsPerProfile: { min: 0, max: 200 },
  dailyAiMessagesGlobal: { min: 0, max: 50_000 },
  maxMessageChars: { min: 500, max: 8000 },
};
export const TEXT_LIMITS = { noticeMessage: 300, persona: 4000, extraGuidance: 4000, note: 500 } as const;

export type ValidationResult = { ok: true; value: AppSettings } | { ok: false; errors: string[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const hasControlChars = (value: string) => /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);

/** Strict validation: every key required, no unknown keys, correct types and ranges. */
export function validateAppSettings(input: unknown): ValidationResult {
  const errors: string[] = [];
  const object = (value: unknown, path: string, keys: readonly string[]): Record<string, unknown> | null => {
    if (!isRecord(value)) { errors.push(`${path} must be an object.`); return null; }
    for (const key of Object.keys(value)) if (!keys.includes(key)) errors.push(`${path}.${key} is not a known setting.`);
    for (const key of keys) if (!(key in value)) errors.push(`${path}.${key} is required.`);
    return value;
  };
  const bool = (value: unknown, path: string) => { if (typeof value !== "boolean") errors.push(`${path} must be on or off.`); };
  const int = (value: unknown, path: string, range: Range) => {
    if (typeof value !== "number" || !Number.isInteger(value) || value < range.min || value > range.max) {
      errors.push(`${path} must be a whole number from ${range.min} to ${range.max}.`);
    }
  };
  const text = (value: unknown, path: string, max: number) => {
    if (typeof value !== "string") errors.push(`${path} must be text.`);
    else if (value.length > max) errors.push(`${path} must be at most ${max} characters.`);
    else if (hasControlChars(value)) errors.push(`${path} contains unsupported control characters.`);
  };
  const oneOf = (value: unknown, path: string, options: readonly string[]) => {
    if (typeof value !== "string" || !options.includes(value)) errors.push(`${path} must be one of: ${options.join(", ")}.`);
  };

  const root = object(input, "settings", ["features", "notice", "ai", "limits", "instructions"]);
  if (root) {
    const features = object(root.features, "features", Object.keys(DEFAULT_APP_SETTINGS.features));
    if (features) for (const key of Object.keys(DEFAULT_APP_SETTINGS.features)) if (key in features) bool(features[key], `features.${key}`);

    const notice = object(root.notice, "notice", ["enabled", "message", "audience"]);
    if (notice) {
      bool(notice.enabled, "notice.enabled");
      text(notice.message, "notice.message", TEXT_LIMITS.noticeMessage);
      oneOf(notice.audience, "notice.audience", NOTICE_AUDIENCES);
      if (notice.enabled === true && typeof notice.message === "string" && !notice.message.trim()) {
        errors.push("notice.message is required when the notice is on.");
      }
    }

    const ai = object(root.ai, "ai", ["chat", "explore", "help"]);
    if (ai) for (const route of ["chat", "explore", "help"] as const) {
      const settings = object(ai[route], `ai.${route}`, ["model", "maxOutputTokens", "timeoutSeconds"]);
      if (!settings) continue;
      oneOf(settings.model, `ai.${route}.model`, MODEL_OPTIONS);
      int(settings.maxOutputTokens, `ai.${route}.maxOutputTokens`, AI_RANGES[route].maxOutputTokens);
      int(settings.timeoutSeconds, `ai.${route}.timeoutSeconds`, AI_RANGES[route].timeoutSeconds);
    }

    const limits = object(root.limits, "limits", Object.keys(LIMIT_RANGES));
    if (limits) for (const [key, range] of Object.entries(LIMIT_RANGES)) if (key in limits) int(limits[key], `limits.${key}`, range);

    const instructions = object(root.instructions, "instructions", ["persona", "extraGuidance"]);
    if (instructions) {
      text(instructions.persona, "instructions.persona", TEXT_LIMITS.persona);
      text(instructions.extraGuidance, "instructions.extraGuidance", TEXT_LIMITS.extraGuidance);
      if (typeof instructions.persona === "string" && !instructions.persona.trim()) errors.push("instructions.persona must not be empty.");
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: input as AppSettings };
}

/**
 * Fills missing keys from defaults (e.g. settings saved before a new field existed),
 * then validates. Invalid stored data falls back to defaults entirely.
 */
export function resolveStoredSettings(stored: unknown): AppSettings {
  const merge = (base: unknown, patch: unknown): unknown => {
    if (!isRecord(base)) return patch === undefined ? base : patch;
    if (!isRecord(patch)) return base;
    return Object.fromEntries(Object.keys(base).map(key => [key, merge(base[key], patch[key])]));
  };
  const merged = merge(DEFAULT_APP_SETTINGS, stored);
  const result = validateAppSettings(merged);
  return result.ok ? result.value : DEFAULT_APP_SETTINGS;
}

/** Field paths whose values differ between two settings documents (for the history view). */
export function changedSettingPaths(before: unknown, after: unknown, prefix = ""): string[] {
  if (isRecord(before) && isRecord(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    return keys.flatMap(key => changedSettingPaths(before[key], after[key], prefix ? `${prefix}.${key}` : key));
  }
  return Object.is(before, after) ? [] : [prefix];
}

/** Settings that are safe to send to browsers (no instructions, no limits other than the input cap). */
export type PublicSettings = { features: AppSettings["features"]; notice: AppSettings["notice"]; maxMessageChars: number };
export function toPublicSettings(settings: AppSettings, audience: "parents" | "caregivers"): PublicSettings {
  const showNotice = settings.notice.enabled && (settings.notice.audience === "all" || settings.notice.audience === audience);
  return {
    features: { ...settings.features },
    notice: showNotice ? { ...settings.notice } : { enabled: false, message: "", audience: settings.notice.audience },
    maxMessageChars: settings.limits.maxMessageChars,
  };
}
