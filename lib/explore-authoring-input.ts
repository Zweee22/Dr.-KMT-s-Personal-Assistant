import { categoryLabels } from "./explore-cms-editor";
import type { CmsLesson } from "./explore-cms";
import type { GuideStep } from "./explore";

export const authoringTopics = Object.entries(categoryLabels).map(([value, label]) => ({ value, label }));
export const devices = [{ value: "unknown", label: "Any device" }, { value: "iphone", label: "iPhone" }, { value: "android", label: "Android" }];
export const paces = [{ value: "standard", label: "Standard beginner pace" }, { value: "slow", label: "Extra time between actions" }];
export const startingPoints = [{ value: "beginning", label: "Start at the beginning" }, { value: "app-open", label: "Start with the app open" }];
export const suggestionModes = [
  { value: "simplify", label: "Simplify the Yes instruction", field: "instruction" },
  { value: "recovery", label: "Improve the No response", field: "noInstruction" },
  { value: "checkpoint", label: "Clarify the checkpoint", field: "heading" },
] as const;

export function stepText(step: GuideStep, field: typeof suggestionModes[number]["field"]) {
  return field === "noInstruction" ? step.checkpoint?.noInstruction ?? "" : step[field];
}

const sensitive = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:password|passcode|otp|pin|ssid|api key|account number|card number)\s*(?:[:=]|is\b)|\b(?:\+?\d[\s-]?){8,}\d\b|https?:\/\/|www\.|<\/?[a-z]/i;
export function safeAuthoringText(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length > max || sensitive.test(value)) return null;
  return value.trim();
}

// AI lesson text may teach "type your PIN"; it is rejected only for an actual secret value, contact or link.
const secretValue = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:pin|passcode|otp|code)\s*(?:[:=]|is)\s*\d{4,}|\b(?:password|passcode)\s*(?:[:=]|is)\s*["“'][^"”']+["”']|\b(?:\+?\d[\s-]?){8,}\d\b|https?:\/\/|www\.|<\/?[a-z]/i;
export function safeLessonText(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length > max || secretValue.test(value)) return null;
  return value.trim();
}

export function isAuthoringTopic(value: unknown): value is CmsLesson["topic"] {
  return typeof value === "string" && Object.hasOwn(categoryLabels, value);
}
