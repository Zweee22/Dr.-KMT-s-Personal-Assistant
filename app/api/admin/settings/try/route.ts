import OpenAI from "openai";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { validateAppSettings } from "@/lib/app-settings-schema";
import { composeChatInstructions, composeHelpInstructions } from "@/lib/ai-behavior";
import { CAREGIVER_HELP_GUIDANCE } from "@/lib/companion-instructions";
import { buildContext } from "@/lib/buildContext";
import { buildCompanionClock } from "@/lib/companion-time";
import { adaptiveCheckpoints } from "@/lib/explore-adaptive";
import { SAMPLE_EMERGENCY_CONTACTS, SAMPLE_HEALTH, SAMPLE_HEALTHCARE_CONTACTS, SAMPLE_HELP_TASK, SAMPLE_HOME, SAMPLE_MEMORIES, SAMPLE_PROFILE } from "@/lib/ai-preview-sample";

export const runtime = "nodejs";
const MAX_BYTES = 64 * 1024;
const PER_HOUR = 30;
const recent = new Map<string, number[]>(); // per-instance, per-admin preview cap
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function readBody(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BYTES) return null;
  try { return JSON.parse(text); } catch { return undefined; }
}

/**
 * Admin "Try it": runs one model call with the UNSAVED draft settings on a fictional sample
 * learner, and returns the reply plus the exact instructions sent. No parent data, no storage.
 */
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  const admin = await resolveExploreAdmin();
  if (!admin) return json({ error: "Administrator access required." }, 403);
  const body = await readBody(request) as { settings?: unknown; assistant?: unknown; message?: unknown } | null | undefined;
  if (body === null) return json({ error: "Request too large." }, 413);
  if (!body || typeof body !== "object") return json({ error: "Invalid request." }, 400);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1000) return json({ error: "Write a sample question (up to 1000 characters)." }, 400);
  if (body.assistant !== "chat" && body.assistant !== "help") return json({ error: "Choose chat or AI Help." }, 400);
  const validation = validateAppSettings(body.settings);
  if (!validation.ok) return json({ error: "Some settings are not valid.", errors: validation.errors }, 400);
  const settings = validation.value;

  const now = Date.now();
  const times = (recent.get(admin.user.id) ?? []).filter(time => now - time < 3_600_000);
  if (times.length >= PER_HOUR) return json({ error: `Preview limit reached (${PER_HOUR} per hour). Try again later.` }, 429);
  recent.set(admin.user.id, [...times, now]);

  let instructions: string, input: string | OpenAI.Responses.ResponseInputItem[], route: typeof settings.ai.chat;
  if (body.assistant === "chat") {
    route = settings.ai.chat;
    const k = settings.behavior.chat.knowledge;
    const context = buildContext(SAMPLE_PROFILE, SAMPLE_HEALTH, k.memories ? SAMPLE_MEMORIES : [], SAMPLE_HEALTHCARE_CONTACTS as never, SAMPLE_EMERGENCY_CONTACTS as never, SAMPLE_HOME as never, composeChatInstructions(settings), k);
    instructions = `${context}\n\n${buildCompanionClock(SAMPLE_PROFILE.timezone)}${settings.features.caregiverHelp ? `\n\n${CAREGIVER_HELP_GUIDANCE}` : ""}`;
    input = [{ role: "user", content: message }];
  } else {
    route = settings.ai.help;
    const checkpoint = adaptiveCheckpoints("en")[2];
    const k = settings.behavior.help.knowledge;
    instructions = composeHelpInstructions(settings, "en");
    input = JSON.stringify({
      task: SAMPLE_HELP_TASK, checkpoint, answer: "no", displayedExplanation: checkpoint.no, device: "unknown",
      ...(k.preferredName ? { preferredName: SAMPLE_PROFILE.preferred_name } : {}),
      ...(k.homeInternet ? { homeInternet: { provider: SAMPLE_HOME.internet_provider, wifiNetworkName: SAMPLE_HOME.wifi_network_name } } : {}),
      history: [{ role: "user", content: message }],
    });
  }
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 45_000, maxRetries: 0 });
    const response = await openai.responses.create({ model: route.model, max_output_tokens: route.maxOutputTokens, store: false, instructions, input },
      { signal: AbortSignal.timeout(Math.min(route.timeoutSeconds, 55) * 1000) });
    return json({ reply: response.output_text || "(The model returned no text.)", instructions, sample: body.assistant === "chat" ? "Fictional learner “Daw Sample”" : "Built-in Google Maps lesson, step 3, answered No" });
  } catch {
    return json({ error: "The preview could not be completed. Please try again." }, 503);
  }
}
