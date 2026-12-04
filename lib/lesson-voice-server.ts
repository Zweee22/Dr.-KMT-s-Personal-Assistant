import "server-only";
import { createHash } from "node:crypto";
import OpenAI from "openai";
import { estimateVoiceCostUsd, mp3Seconds, styleInstructions, type VoiceSettings } from "./lesson-voice";
import { resolveCompanionAccess } from "./companion-authorization";
import { resolveExploreAdmin } from "./explore-admin";
import { caregiverDraftSession } from "./caregiver-drafts-server";
import { createPrivilegedSupabaseClient } from "./supabase/admin";

export const VOICE_BUCKET = "lesson-voice";
export type VoiceActor = { kind: "parent" | "caregiver" | "admin"; ref: string };

export function voiceCacheKey(v: VoiceSettings, text: string): string {
  return createHash("sha256")
    .update([v.model, v.voice, styleInstructions(v) ?? "", v.speed.toFixed(2), text].join("\u0000"))
    .digest("hex");
}

const noActor = () => null;

// storage-js StorageApiError: a missing object comes back as status 400 with statusCode "404" and "Object not found".
function isMissingObject(error: unknown): boolean {
  const e = (error ?? {}) as { status?: unknown; statusCode?: unknown; message?: unknown };
  return e.status === 404 || String(e.statusCode) === "404" || /not found/i.test(String(e.message ?? ""));
}

function isAlreadyStored(error: unknown): boolean {
  const e = error as { statusCode?: unknown; message?: unknown };
  return String(e.statusCode) === "409" || /already exists/i.test(String(e.message ?? ""));
}
/** Status code only: error messages may echo the object key. */
function errorCode(error: unknown): string {
  const e = error as { statusCode?: unknown; status?: unknown; code?: unknown };
  return String(e.statusCode ?? e.status ?? e.code ?? "unknown");
}

/** Parent (end-user session) first, then administrator, then approved caregiver. Failures mean no actor. */
export async function resolveVoiceActor(): Promise<VoiceActor | null> {
  const access = await resolveCompanionAccess().catch(noActor);
  if (access?.ok && access.mode === "end-user") return { kind: "parent", ref: access.profile.id };
  const admin = await resolveExploreAdmin().catch(noActor);
  if (admin) return { kind: "admin", ref: admin.user.id };
  const caregiver = await caregiverDraftSession().catch(noActor);
  return caregiver ? { kind: "caregiver", ref: caregiver.owner } : null;
}

export async function synthesizeClip(v: VoiceSettings, text: string): Promise<Buffer> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 20_000, maxRetries: 0 });
  const instructions = styleInstructions(v);
  const response = await openai.audio.speech.create({
    model: v.model, voice: v.voice, input: text, speed: v.speed, response_format: "mp3",
    ...(instructions ? { instructions } : {}),
  });
  return Buffer.from(await response.arrayBuffer());
}

/** Serves the stored clip, or (within the daily limits) generates it once and stores it. */
export async function getOrCreateClip(v: VoiceSettings, text: string, actor: VoiceActor):
  Promise<{ audio: Buffer; cached: boolean } | { refused: "limit" | "failed" }> {
  const db = createPrivilegedSupabaseClient();
  const bucket = db.storage.from(VOICE_BUCKET);
  const path = `${voiceCacheKey(v, text)}.mp3`;
  const stored = await bucket.download(path);
  if (!stored.error && stored.data) {
    await db.rpc("count_lesson_voice_play");
    return { audio: Buffer.from(await stored.data.arrayBuffer()), cached: true };
  }
  if (!isMissingObject(stored.error)) return { refused: "failed" }; // never pay for a clip that may already exist
  const admit = await db.rpc("admit_lesson_voice", {
    p_kind: actor.kind, p_ref: actor.ref, p_model: v.model, p_chars: text.length,
    p_per_actor: v.dailyListensPerProfile, p_global: v.dailyListensGlobal,
  });
  if (admit.error) return { refused: "failed" };
  if (admit.data === null || admit.data === undefined) return { refused: "limit" };
  let audio: Buffer;
  try { audio = await synthesizeClip(v, text); } catch { return { refused: "failed" }; }
  // Upload errors (including 409: another request stored it first) still serve the paid-for audio.
  const upload = await bucket.upload(path, audio, { contentType: "audio/mpeg", upsert: false });
  if (upload.error && !isAlreadyStored(upload.error)) console.warn("lesson-voice: upload failed", errorCode(upload.error));
  const seconds = mp3Seconds(audio.length);
  const finish = await db.rpc("finish_lesson_voice", { p_id: admit.data, p_seconds: seconds, p_cost: estimateVoiceCostUsd(v.model, text.length, seconds) });
  if (finish.error) console.warn("lesson-voice: finish failed", errorCode(finish.error));
  return { audio, cached: false };
}
