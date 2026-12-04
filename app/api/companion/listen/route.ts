import { featureDisabledResponse, getAppSettings } from "@/lib/app-settings";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { normalizeSpeechText } from "@/lib/lesson-voice";
import { getOrCreateClip, resolveVoiceActor } from "@/lib/lesson-voice-server";

export const runtime = "nodejs";
const MAX_BYTES = 8 * 1024;
const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function readBody(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return undefined;
  const text = await request.text();
  if (text.length > MAX_BYTES) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

/** Lesson "Listen": OpenAI speech for one step, generated once and then served from private storage. */
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  try {
    const voice = (await getAppSettings()).voice;
    if (!voice.enabled) return featureDisabledResponse();
    const body = await readBody(request) as { text?: unknown } | undefined;
    const text = body && typeof body === "object" && typeof body.text === "string" ? normalizeSpeechText(body.text) : null;
    if (!text) return json({ error: "Invalid request." }, 400);
    const actor = await resolveVoiceActor();
    if (!actor) return json({ error: "Please sign in again." }, 403);
    const clip = await getOrCreateClip(voice, text, actor);
    if ("refused" in clip) return clip.refused === "limit"
      ? json({ error: "Today's listening limit is reached. The phone voice is used instead." }, 429)
      : json({ error: "Listening is temporarily unavailable." }, 503);
    return new Response(new Uint8Array(clip.audio), { status: 200, headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
  } catch {
    return json({ error: "Listening is temporarily unavailable." }, 503);
  }
}
