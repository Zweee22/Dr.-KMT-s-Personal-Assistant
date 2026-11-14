import OpenAI from "openai";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { featureDisabledResponse, getAppSettings } from "@/lib/app-settings";

export const runtime = "nodejs";
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 0 });
const MAX_BYTES = 2 * 1024 * 1024;
function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Recording request unavailable." }, 403);
  try {
  if (!(await getAppSettings()).features.voiceInput) return featureDisabledResponse();
  const access = await resolveCompanionAccess();
  if (!access.ok || access.mode !== "end-user") return json({ error: "Please reconnect to Care Companion." }, 403);
  const mime = request.headers.get("content-type")?.split(';')[0].trim().toLowerCase();
  if (!request.body || !['audio/mp4', 'audio/webm'].includes(mime || '')) return json({ error: "Unsupported recording format." }, 400);
    const chunks: Uint8Array[] = [];
    const reader = request.body.getReader();
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); return json({ error: "Recording is too large. Please try a shorter message." }, 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = Buffer.concat(chunks);
    const valid = mime === 'audio/mp4'
      ? bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp'
      : bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    if (!valid) return json({ error: "Could not read the recording. Please try again." }, 400);
    const admission = await createPrivilegedSupabaseClient().rpc('admit_companion_transcription', {
      p_profile_id: access.profile.id, p_auth_user_id: access.user.id,
    });
    if (admission.error || typeof admission.data !== 'boolean') return json({ error: "Voice input is temporarily unavailable. Please type your message." }, 503);
    if (!admission.data) return json({ error: "You’ve reached today’s voice input limit. You can still type a message." }, 429);
    const result = await openai.audio.transcriptions.create({
      model: 'gpt-4o-mini-transcribe',
      file: new File([bytes], mime === 'audio/mp4' ? 'recording.m4a' : 'recording.webm', { type: mime }),
    }, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]) });
    if (!result.text?.trim()) return json({ error: "No speech was found. Please try again." }, 422);
    // No recording, transcript or identity is logged or persisted here.
    return json({ text: result.text.slice(0, 10_000) });
  } catch { return json({ error: "Could not transcribe your recording. Please try again or type your message." }, 503); }
}
