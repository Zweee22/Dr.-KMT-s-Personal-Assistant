import { resolveExploreAdmin } from "@/lib/explore-admin";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { DEFAULT_APP_SETTINGS, validateAppSettings } from "@/lib/app-settings-schema";
import { estimateVoiceCostUsd, mp3Seconds, normalizeSpeechText } from "@/lib/lesson-voice";
import { synthesizeClip } from "@/lib/lesson-voice-server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const MAX_BYTES = 8 * 1024;
const PER_HOUR = 30;
const recent = new Map<string, number[]>(); // per-instance, per-admin preview cap
const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function readBody(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return undefined;
  const text = await request.text();
  if (text.length > MAX_BYTES) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

/** Admin "Try this voice": speaks the test text with the UNSAVED voice settings. Not stored; usage is logged. */
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  const admin = await resolveExploreAdmin();
  if (!admin) return json({ error: "Administrator access required." }, 403);
  const body = await readBody(request) as { voice?: unknown; text?: unknown } | undefined;
  if (!body || typeof body !== "object") return json({ error: "Invalid request." }, 400);
  const validation = validateAppSettings({ ...DEFAULT_APP_SETTINGS, voice: body.voice });
  if (!validation.ok) return json({ error: "Some voice settings are not valid.", errors: validation.errors }, 400);
  const text = typeof body.text === "string" ? normalizeSpeechText(body.text) : null;
  if (!text) return json({ error: "Write a test text (up to 1500 characters, no links)." }, 400);
  const voice = validation.value.voice;

  const now = Date.now();
  const times = (recent.get(admin.user.id) ?? []).filter(time => now - time < 3_600_000);
  if (times.length >= PER_HOUR) return json({ error: `Voice preview limit reached (${PER_HOUR} per hour). Try again later.` }, 429);
  recent.set(admin.user.id, [...times, now]);

  try {
    const db = createPrivilegedSupabaseClient();
    const admit = await db.rpc("admit_lesson_voice", {
      p_kind: "admin", p_ref: admin.user.id, p_model: voice.model, p_chars: text.length, p_per_actor: 1000, p_global: 0,
    });
    if (admit.error) return json({ error: "The voice preview is unavailable right now." }, 503);
    if (admit.data === null || admit.data === undefined) return json({ error: "Today's voice preview limit is reached." }, 429);
    const audio = await synthesizeClip(voice, text);
    const seconds = mp3Seconds(audio.length);
    await db.rpc("finish_lesson_voice", { p_id: admit.data, p_seconds: seconds, p_cost: estimateVoiceCostUsd(voice.model, text.length, seconds) });
    return new Response(new Uint8Array(audio), { status: 200, headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" } });
  } catch {
    return json({ error: "The voice preview could not be completed. Please try again." }, 503);
  }
}
