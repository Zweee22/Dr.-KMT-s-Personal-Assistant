import { DEFAULT_VOICE_SETTINGS, VOICE_MODELS, VOICE_NAMES, VOICE_STYLES, type VoiceSettings } from "./lesson-voice";
import { DEFAULT_LESSON_SAFETY, DEFAULT_LESSON_SCOPE } from "./lesson-authoring-defaults";
import { DEFAULT_HELP_PERSONA, DEFAULT_HELP_RULES, DEFAULT_PERSONA, LOCKED_RULES } from "./companion-instructions";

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

export const READING_LEVELS = ["very-simple", "simple", "standard"] as const;
export const ANSWER_LENGTHS = ["very-short", "short", "medium"] as const;
export const TONES = ["warm", "encouraging", "neutral"] as const;
export const LANGUAGE_RULES = ["profile", "match-user"] as const;
export const KNOWLEDGE_PRIORITIES = ["caregiver-system-ai", "system-caregiver-ai"] as const;
export type BehaviorStyle = {
  readingLevel: (typeof READING_LEVELS)[number];
  answerLength: (typeof ANSWER_LENGTHS)[number];
  tone: (typeof TONES)[number];
  emoji: boolean;
  languageRule: (typeof LANGUAGE_RULES)[number];
};
export type BehaviorTopics = { focus: string; blocked: string; blockedReply: string };
export type ChatKnowledge = {
  profile: boolean; health: boolean; contacts: boolean; home: boolean; memories: boolean;
  referencePhotos: boolean; learningCards: boolean; priority: (typeof KNOWLEDGE_PRIORITIES)[number];
};
export type HelpKnowledge = { preferredName: boolean; homeInternet: boolean };
export type AppBehavior = {
  chat: { coreRules: string; style: BehaviorStyle; topics: BehaviorTopics; knowledge: ChatKnowledge };
  help: { persona: string; coreRules: string; extraGuidance: string; style: BehaviorStyle; topics: BehaviorTopics; knowledge: HelpKnowledge };
};
export type AppSettings = {
  features: {
    webSearch: boolean; explore: boolean; cardGames: boolean; medications: boolean; voiceInput: boolean;
    /** Stage 2: parents can ask their caregiver for help from a lesson step. */
    caregiverHelp: boolean;
    /** Stage 2: phone/browser push notifications for help messages. */
    pushNotifications: boolean;
    /** Stage 3: show the caregiver's matching reference photos inside Explore lesson steps. */
    lessonPhotos: boolean;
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
  /** AI behaviour & knowledge controls (chat + Explore AI Help). */
  behavior: AppBehavior;
  /** Lesson voice (AI text-to-speech for the Listen button). */
  voice: VoiceSettings;
  /** Caregiver "Create with AI": daily limits, categories and topic scope. */
  lessonAuthoring: LessonAuthoringSettings;
};

/** Lesson categories (same keys as cmsTopics in lib/explore-cms.ts, which is server-only). */
export const AUTHORING_CATEGORIES = ["google-maps", "google-translate", "grab", "uber", "food-ordering", "online-payments", "hotel-booking", "other"] as const;
export type AuthoringCategory = (typeof AUTHORING_CATEGORIES)[number];
export type LessonAuthoringSettings = {
  dailyPerCaregiver: number; dailyGlobal: number; categories: Record<AuthoringCategory, boolean>;
  /** Editable prompts: what lessons may be created, and the safety rules placed last. */
  scopeInstructions: string; safetyRules: string;
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  features: { webSearch: true, explore: true, cardGames: true, medications: true, voiceInput: true, caregiverHelp: false, pushNotifications: false, lessonPhotos: false },
  notice: { enabled: false, message: "", audience: "all" },
  ai: {
    chat: { model: "gpt-4.1", maxOutputTokens: 800, timeoutSeconds: 90 },
    explore: { model: "gpt-4.1", maxOutputTokens: 6500, timeoutSeconds: 55 },
    help: { model: "gpt-4.1", maxOutputTokens: 700, timeoutSeconds: 50 },
  },
  limits: { dailyAiMessagesPerProfile: 50, dailyTranscriptionsPerProfile: 20, dailyAiMessagesGlobal: 0, maxMessageChars: 4000 },
  instructions: { persona: DEFAULT_PERSONA, extraGuidance: "" },
  behavior: {
    chat: {
      coreRules: LOCKED_RULES,
      style: { readingLevel: "simple", answerLength: "short", tone: "warm", emoji: false, languageRule: "profile" },
      topics: { focus: "", blocked: "", blockedReply: "" },
      knowledge: { profile: true, health: true, contacts: true, home: true, memories: true, referencePhotos: true, learningCards: true, priority: "caregiver-system-ai" },
    },
    help: {
      persona: DEFAULT_HELP_PERSONA,
      coreRules: DEFAULT_HELP_RULES,
      extraGuidance: "",
      style: { readingLevel: "simple", answerLength: "short", tone: "warm", emoji: false, languageRule: "profile" },
      topics: { focus: "", blocked: "", blockedReply: "" },
      knowledge: { preferredName: true, homeInternet: false },
    },
  },
  voice: { ...DEFAULT_VOICE_SETTINGS },
  lessonAuthoring: {
    dailyPerCaregiver: 8, dailyGlobal: 100,
    categories: Object.fromEntries(AUTHORING_CATEGORIES.map(category => [category, true])) as Record<AuthoringCategory, boolean>,
    scopeInstructions: DEFAULT_LESSON_SCOPE, safetyRules: DEFAULT_LESSON_SAFETY,
  },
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
export const VOICE_RANGES = {
  speed: { min: 0.75, max: 1.25 },
  dailyListensPerProfile: { min: 0, max: 500 },
  dailyListensGlobal: { min: 0, max: 20_000 },
} as const;
// dailyGlobal starts at 1: admit_explore_authoring requires a global limit of 1–10000.
export const LESSON_AUTHORING_RANGES = { dailyPerCaregiver: { min: 0, max: 100 }, dailyGlobal: { min: 1, max: 10_000 }, prompt: 8000 } as const;
export const TEXT_LIMITS = { noticeMessage: 300, persona: 4000, extraGuidance: 4000, note: 500, coreRules: 8000, topicList: 1000, blockedReply: 300 } as const;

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

  const root = object(input, "settings", ["features", "notice", "ai", "limits", "instructions", "behavior", "voice", "lessonAuthoring"]);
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

    const style = (value: unknown, path: string) => {
      const s = object(value, path, ["readingLevel", "answerLength", "tone", "emoji", "languageRule"]);
      if (!s) return;
      oneOf(s.readingLevel, `${path}.readingLevel`, READING_LEVELS);
      oneOf(s.answerLength, `${path}.answerLength`, ANSWER_LENGTHS);
      oneOf(s.tone, `${path}.tone`, TONES);
      bool(s.emoji, `${path}.emoji`);
      oneOf(s.languageRule, `${path}.languageRule`, LANGUAGE_RULES);
    };
    const topics = (value: unknown, path: string) => {
      const t = object(value, path, ["focus", "blocked", "blockedReply"]);
      if (!t) return;
      text(t.focus, `${path}.focus`, TEXT_LIMITS.topicList);
      text(t.blocked, `${path}.blocked`, TEXT_LIMITS.topicList);
      text(t.blockedReply, `${path}.blockedReply`, TEXT_LIMITS.blockedReply);
    };
    const rules = (value: unknown, path: string) => {
      text(value, path, TEXT_LIMITS.coreRules);
      if (typeof value === "string" && !value.trim()) errors.push(`${path} must not be empty.`);
    };
    const behavior = object(root.behavior, "behavior", ["chat", "help"]);
    if (behavior) {
      const chat = object(behavior.chat, "behavior.chat", ["coreRules", "style", "topics", "knowledge"]);
      if (chat) {
        rules(chat.coreRules, "behavior.chat.coreRules");
        style(chat.style, "behavior.chat.style");
        topics(chat.topics, "behavior.chat.topics");
        const k = object(chat.knowledge, "behavior.chat.knowledge", ["profile", "health", "contacts", "home", "memories", "referencePhotos", "learningCards", "priority"]);
        if (k) {
          for (const key of ["profile", "health", "contacts", "home", "memories", "referencePhotos", "learningCards"]) if (key in k) bool(k[key], `behavior.chat.knowledge.${key}`);
          oneOf(k.priority, "behavior.chat.knowledge.priority", KNOWLEDGE_PRIORITIES);
        }
      }
      const help = object(behavior.help, "behavior.help", ["persona", "coreRules", "extraGuidance", "style", "topics", "knowledge"]);
      if (help) {
        text(help.persona, "behavior.help.persona", TEXT_LIMITS.persona);
        if (typeof help.persona === "string" && !help.persona.trim()) errors.push("behavior.help.persona must not be empty.");
        rules(help.coreRules, "behavior.help.coreRules");
        text(help.extraGuidance, "behavior.help.extraGuidance", TEXT_LIMITS.extraGuidance);
        style(help.style, "behavior.help.style");
        topics(help.topics, "behavior.help.topics");
        const k = object(help.knowledge, "behavior.help.knowledge", ["preferredName", "homeInternet"]);
        if (k) { bool(k.preferredName, "behavior.help.knowledge.preferredName"); bool(k.homeInternet, "behavior.help.knowledge.homeInternet"); }
      }
    }

    const voice = object(root.voice, "voice", Object.keys(DEFAULT_VOICE_SETTINGS));
    if (voice) {
      bool(voice.enabled, "voice.enabled");
      oneOf(voice.model, "voice.model", VOICE_MODELS);
      oneOf(voice.voice, "voice.voice", VOICE_NAMES);
      oneOf(voice.style, "voice.style", VOICE_STYLES);
      text(voice.customStyle, "voice.customStyle", 600);
      const { min, max } = VOICE_RANGES.speed;
      if (typeof voice.speed !== "number" || voice.speed < min || voice.speed > max || Math.abs(voice.speed * 20 - Math.round(voice.speed * 20)) > 1e-9) {
        errors.push(`voice.speed must be from ${min} to ${max} in steps of 0.05.`);
      }
      int(voice.dailyListensPerProfile, "voice.dailyListensPerProfile", VOICE_RANGES.dailyListensPerProfile);
      int(voice.dailyListensGlobal, "voice.dailyListensGlobal", VOICE_RANGES.dailyListensGlobal);
    }

    const authoring = object(root.lessonAuthoring, "lessonAuthoring", Object.keys(DEFAULT_APP_SETTINGS.lessonAuthoring));
    if (authoring) {
      int(authoring.dailyPerCaregiver, "lessonAuthoring.dailyPerCaregiver", LESSON_AUTHORING_RANGES.dailyPerCaregiver);
      int(authoring.dailyGlobal, "lessonAuthoring.dailyGlobal", LESSON_AUTHORING_RANGES.dailyGlobal);
      const categories = object(authoring.categories, "lessonAuthoring.categories", AUTHORING_CATEGORIES);
      if (categories) for (const key of AUTHORING_CATEGORIES) if (key in categories) bool(categories[key], `lessonAuthoring.categories.${key}`);
      text(authoring.scopeInstructions, "lessonAuthoring.scopeInstructions", LESSON_AUTHORING_RANGES.prompt);
      text(authoring.safetyRules, "lessonAuthoring.safetyRules", LESSON_AUTHORING_RANGES.prompt);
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
export type PublicSettings = { features: AppSettings["features"]; notice: AppSettings["notice"]; maxMessageChars: number; voiceEnabled: boolean };
export function toPublicSettings(settings: AppSettings, audience: "parents" | "caregivers"): PublicSettings {
  const showNotice = settings.notice.enabled && (settings.notice.audience === "all" || settings.notice.audience === audience);
  return {
    features: { ...settings.features },
    notice: showNotice ? { ...settings.notice } : { enabled: false, message: "", audience: settings.notice.audience },
    maxMessageChars: settings.limits.maxMessageChars,
    voiceEnabled: settings.voice.enabled,
  };
}
