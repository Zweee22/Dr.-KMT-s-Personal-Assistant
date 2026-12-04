import "server-only";
import { createHash } from "node:crypto";
import { styleInstructions, type VoiceSettings } from "./lesson-voice";

export function voiceCacheKey(v: VoiceSettings, text: string): string {
  return createHash("sha256")
    .update([v.model, v.voice, styleInstructions(v) ?? "", v.speed.toFixed(2), text].join("\u0000"))
    .digest("hex");
}
