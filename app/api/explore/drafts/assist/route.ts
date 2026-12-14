import { createHmac, randomUUID } from "node:crypto";
import { getAppSettings } from "@/lib/app-settings";
import { caregiverDraftSession, getCaregiverDraft } from "@/lib/caregiver-drafts-server";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { devices, isAuthoringTopic, paces, safeAuthoringText, safeLessonText, startingPoints, stepText, suggestionModes } from "@/lib/explore-authoring-input";
import { aiDraft, authoringLimits, suggestExploreStep } from "@/lib/explore-authoring-server";
import { validateCmsLesson } from "@/lib/explore-cms";
import { generateExploreDraft } from "@/lib/explore-draft-server";
import { serviceLocationQuestion } from "@/lib/explore-reliability";
import { validSavedId } from "@/lib/explore-saved-server";
import { readJsonBody } from "@/lib/help-threads";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const maxDuration = 90;
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

function namedTopic(task: string) {
  if (/\bgoogle\s+maps\b/i.test(task)) return "google-maps";
  if (/\bgoogle\s+translate\b/i.test(task)) return "google-translate";
  // Grab Food and Uber Eats are food ordering, not ride booking.
  if (/\bgrab\b(?!\s*food)/i.test(task)) return "grab";
  if (/\buber\b(?!\s*eats)/i.test(task)) return "uber";
  return null;
}

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Access denied." }, 403);
  try {
    const access = await caregiverDraftSession();
    if (!access) return json({ error: "Caregiver approval required." }, 403);
    const raw = await readJsonBody(request, 8192);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return json({ error: "Check your request." }, 400);
    const body = raw as Record<string, unknown>;
    const settings = await getAppSettings();
    const { action, requestId } = body;
    if ((action !== "generate" && action !== "suggest") || !validSavedId(requestId)) return json({ error: "Check your request." }, 400);
    let generation;
    let suggestion;
    if (action === "generate") {
      const { topic, language, profileId } = body;
      const task = safeAuthoringText(body.task, 1200);
      const guidance = safeAuthoringText(body.guidance ?? "", 800);
      if (!isAuthoringTopic(topic) || (language !== "en" && language !== "my") || !task || guidance === null) {
        return json({ error: "Choose a supported topic and language. Use plain text without contact details, credentials or links." }, 400);
      }
      if (namedTopic(task) && namedTopic(task) !== topic) return json({ error: "Choose the category that matches the app you want to teach." }, 400);
      if (!settings.lessonAuthoring.categories[topic]) return json({ error: "An administrator has turned off AI drafting for this category. You can continue manually." }, 403);
      const preferences: Record<string, string> = {};
      const iphone = /\biphone\b/i.test(task);
      const android = /\bandroid\b/i.test(task);
      let device: "iphone" | "android" | "unknown" = iphone === android ? "unknown" : iphone ? "iphone" : "android";
      if (profileId !== undefined) {
        if (typeof profileId !== "string" || !profileId || profileId.length > 80) return json({ error: "Choose your household member." }, 400);
        const { data, error } = await access.session.from("profiles").select("id").eq("id", profileId).eq("caregiver_id", access.owner).maybeSingle();
        if (error || !data) return json({ error: "Household access could not be confirmed." }, 403);
        const requestedDevice = devices.find(option => option.value === body.device)?.value;
        const pace = paces.find(option => option.value === body.pace)?.value;
        const startingPoint = startingPoints.find(option => option.value === body.startingPoint)?.value;
        if (!requestedDevice || !pace || !startingPoint || body.confirmPreferences !== true) return json({ error: "Confirm the teaching preferences to send." }, 400);
        device = requestedDevice === "iphone" || requestedDevice === "android" ? requestedDevice : "unknown";
        Object.assign(preferences, { device, pace, startingPoint });
      }
      const previous = safeAuthoringText(body.question ?? "", 300);
      const answer = safeAuthoringText(body.answer ?? "", 400);
      if (previous === null || answer === null || Boolean(previous) !== Boolean(answer)) return json({ error: "Answer the clarification without personal details." }, 400);
      const initial = { task, device, country: "", clarification: "" };
      const location = serviceLocationQuestion(initial, language);
      if (location && !answer) return json({ question: location });
      const input = { ...initial, country: location ? answer : "", clarification: answer ? JSON.stringify({ turns: [{ question: previous, answer }] }) : "" };
      if (location && serviceLocationQuestion({ ...initial, country: answer }, language)) {
        return json({ error: "There is not enough location information for a reliable lesson. You can continue manually." }, 422);
      }
      const { allowedTopics, blockedTopics, blockedReply } = settings.lessonAuthoring;
      generation = { topic, language: language === "my" ? "my" as const : "en" as const, input, guidance, preferences, answered: !!answer,
        scope: { allowedTopics, blockedTopics, blockedReply } };
    } else {
      const { draftId, revision, stepIndex, mode } = body;
      const selectedMode = suggestionModes.find(option => option.value === mode);
      if (typeof draftId !== "string" || typeof stepIndex !== "number" || !Number.isInteger(stepIndex) || stepIndex < 0 || !selectedMode) return json({ error: "Choose a saved step to improve." }, 400);
      const draft = await getCaregiverDraft(access.session, access.owner, draftId);
      if (!draft) return json({ error: "Draft not found." }, 404);
      if (draft.revision !== revision) return json({ error: "This draft changed. Reopen it before asking for a suggestion." }, 409);
      const step = draft.content.guide.steps[stepIndex];
      if (!step || !safeAuthoringText(step.heading, 180) || !safeAuthoringText(step.instruction, 700) || !safeAuthoringText(step.checkpoint?.noInstruction, 700)) {
        return json({ error: "Complete the selected step and remove any personal details before asking for a suggestion." }, 400);
      }
      suggestion = { draft, step, index: stepIndex, mode: selectedMode };
    }

    const limits = authoringLimits(settings);
    if (!limits.owner) return json({ error: "AI drafting is turned off by an administrator. You can continue manually." }, 503);
    const secret = process.env.COMPANION_ACCESS_CODE_HMAC_KEY;
    if (!limits.owner || !limits.global || !process.env.OPENAI_API_KEY || !secret || Buffer.byteLength(secret) < 32) {
      return json({ error: "AI assistance is unavailable. You can continue manually." }, 503);
    }
    const capped = { ...settings, ai: { ...settings.ai, explore: { ...settings.ai.explore,
      timeoutSeconds: Math.min(settings.ai.explore.timeoutSeconds, 65),
      maxOutputTokens: Math.min(settings.ai.explore.maxOutputTokens, 6500),
    } } };
    const fingerprint = createHmac("sha256", secret).update(JSON.stringify([
      "caregiver-authoring-v1", access.owner, action,
      generation ?? [suggestion!.draft.id, suggestion!.draft.revision, suggestion!.index, suggestion!.mode.value],
    ])).digest("hex");
    const db = createPrivilegedSupabaseClient();
    const args = { p_owner: access.owner, p_request: requestId };
    const admission = await db.rpc("admit_explore_authoring", { ...args, p_kind: action,
      p_fingerprint: fingerprint, p_owner_limit: limits.owner, p_global_limit: limits.global });
    if (admission.error) throw admission.error;
    const state = admission.data?.state;
    if (state === "done" && validSavedId(admission.data?.draftId?.slice(6))) return json({ id: admission.data.draftId });
    if (state === "limit") return json({ error: "Today’s AI limit was reached. You can continue manually." }, 429);
    if (state === "access") return json({ error: "Caregiver approval required." }, 403);
    if (state !== "admitted") return json({ error: state === "busy" || state === "inflight"
      ? "An AI request is already running. Wait for it to finish, then check again."
      : "This request already ran or could not be resumed. Start a new attempt if needed.", retrySame: state === "busy" || state === "inflight" }, 409);
    let settled = false;
    async function finish(next: "done" | "failed" | "clarify", content?: NonNullable<ReturnType<typeof aiDraft>>) {
      const result = await db.rpc("finish_explore_authoring", { ...args, p_state: next, ...(content ? { p_content: content } : {}) });
      if (result.error || !result.data) throw Error("Could not finish authoring request");
      settled = true;
    }
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(capped.ai.explore.timeoutSeconds * 1000)]);
      if (generation) {
        const { input, topic, language, guidance, preferences, answered, scope } = generation;
        const result = await generateExploreDraft(input, input, language, capped, signal, undefined,
          { category: topic, guidance, preferences, answered, scope });
        const question = result?.kind === "clarification" && !answered ? safeAuthoringText(result.question, 300) : null;
        if (question) { await finish("clarify"); return json({ question }); }
        const id = `draft-${randomUUID()}`;
        const lesson = result && aiDraft(id, topic, language, result);
        // The admin's own blocked-topic message is shown as written; other AI reasons pass the secret/link check.
        const blockedReply = settings.lessonAuthoring.blockedReply.trim();
        if (result?.kind === "unavailable" && blockedReply && result.question.trim() === blockedReply) return json({ error: blockedReply }, 422);
        const reason = result?.kind === "unavailable" ? safeLessonText(result.question, 300) : null;
        if (!lesson) return json({ error: reason ? `AI didn’t draft this lesson: ${reason}` : "AI could not produce a complete, reliable draft for this task. Revise the request or continue manually." }, 422);
        await finish("done", lesson);
        return json({ id }, 201);
      }
      if (suggestion) {
        const { draft, step, index, mode } = suggestion;
        const text = await suggestExploreStep(draft.content, step, mode, capped, signal);
        if (!text) return json({ error: "No suitable suggestion was available. Your step was left as it was." }, 422);
        const changed = mode.field === "noInstruction"
          ? { ...step, checkpoint: { ...step.checkpoint!, noInstruction: text } } : { ...step, [mode.field]: text };
        const proposed = { ...draft.content, guide: { ...draft.content.guide,
          steps: draft.content.guide.steps.map((item, i) => i === index ? changed : item) } };
        if (!validateCmsLesson(proposed).lesson) return json({ error: "The proposed wording did not pass lesson validation." }, 422);
        const fresh = await getCaregiverDraft(access.session, access.owner, draft.id);
        if (fresh?.revision !== draft.revision) return json({ error: "This draft changed while AI was working. Reopen it before asking again." }, 409);
        await finish("done");
        return json({ text, original: stepText(step, mode.field), revision: draft.revision });
      }
      return json({ error: "Check your request." }, 400);
    } finally {
      if (!settled) await finish("failed").catch(() => {});
    }
  } catch {
    return json({ error: "AI assistance could not finish. Your work is intact.", retrySame: true }, 503);
  }
}
