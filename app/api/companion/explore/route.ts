import { resolvePrivateGrant } from "@/lib/explore-private";
import { findRecommendation } from "@/lib/explore-recommendations";
import { materializeCmsLesson } from "@/lib/explore-cms";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { measure, withServerTiming } from "@/lib/server-timing";
import { selectPublishedLesson } from '@/lib/explore-published';
import { selectCuratedLesson } from '@/lib/explore-curated';
import { issueSavedGuide, validSavedId } from "@/lib/explore-saved-server";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { getAppSettings } from "@/lib/app-settings";
import { clarificationAnswers, hasClarificationTurns } from "@/lib/explore-clarification";
import { getLearnerCopy } from "@/lib/learner-copy";
import { parseExploreRequest, parseGuide } from "@/lib/explore";
import { validExploreVisualId, matchGeneratedExploreVisual } from "@/lib/explore-visual-matching";
import { savedSourceReferences } from "@/lib/explore-sources";

export const runtime = "nodejs";
function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export const POST = withServerTiming(async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  const settings = await getAppSettings();
  if (!settings.features.explore) return json({ code: "feature_disabled" }, 503);
  try {
    const access = await measure("auth", resolveCompanionAccess());
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    if (!request.headers.get("content-type")?.includes("application/json") || !request.body) return json({ code: "input" }, 400);
    const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > 16_000) { await reader.cancel(); return json({ code: "input" }, 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    let input;
    let recommendationId: unknown;
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      recommendationId = body?.recommendationId;
      input = parseExploreRequest(body);
    }
    catch { return json({ code: "input" }, 400); }
    if (!input || (recommendationId !== undefined && !validSavedId(recommendationId))) return json({ code: "input" }, 400);
    // Only learner answers enter lexical heuristics; model questions/alternatives are not facts.
    const routingInput = { ...input, clarification: clarificationAnswers(input.clarification) };
    // Explicit learner answers can supply the device after a clarification round.
    if (input.device === "unknown") {
      const details = `${routingInput.task} ${routingInput.clarification}`;
      const iphone = /\b(?:iphone|ipad|ios)\b/i.test(details);
      const android = /\bandroid\b/i.test(details);
      if (iphone !== android) input.device = iphone ? "iphone" : "android";
    }
    routingInput.device = input.device;
    const { lang } = getLearnerCopy(access.profile.language);
    const guideLanguage = lang === "my" ? "my" : "en";
    // Old clarification transcripts cannot establish a new approved match.
    const db = createPrivilegedSupabaseClient();
    const shared = typeof recommendationId === "string"
      ? await findRecommendation(db, access.profile.id, guideLanguage, recommendationId) : null;
    const privateShare = !shared && typeof recommendationId === "string"
      ? await resolvePrivateGrant(db, access.profile.id, recommendationId, guideLanguage) : null;
    if (recommendationId !== undefined && !shared && !privateShare) return json({ code: "missing" }, 404);
    const curated = privateShare && typeof recommendationId === "string"
      ? { guide: materializeCmsLesson(privateShare.lesson), provenance: {
          id: privateShare.edition.course_id, version: privateShare.edition.version, startingPoint: "beginning" as const, privateGrant: recommendationId,
        } }
      : shared
      ? { guide: materializeCmsLesson(shared), provenance: { id: shared.id, version: shared.version, startingPoint: "beginning" as const } }
      : hasClarificationTurns(input.clarification) ? null
        : await selectPublishedLesson(routingInput, guideLanguage, db) ?? selectCuratedLesson(routingInput, guideLanguage);
    if (curated) {
      const ids = [...new Set(curated.guide.steps.flatMap(step => step.sourceIds))];
      const parsed = parseGuide(curated.guide, savedSourceReferences.map(source => source.id));
      if (!parsed || parsed.kind !== 'guide') return json({ code: 'unavailable' }, 503);
      const sources = savedSourceReferences.filter(source => ids.includes(source.id)).map(({ id, label, url }) => ({ id, label, url, checkedAt: '2026-11-09T00:00:00.000Z' }));
      const result = { ...parsed, sources, steps: parsed.steps.map((entry,index) => { const step={...entry,visualId:curated.guide.steps[index].visualId}; return ({ ...step, visualId: step.visualId === null ? null : step.visualId ? validExploreVisualId(step.visualId,step.action ?? 'none',{application:step.application ?? 'other',device:input.device,visualIntent:step.visualIntent}) : matchGeneratedExploreVisual(step.action ?? 'none', { application: step.application ?? 'other', device: input.device, visualIntent: step.visualIntent, instruction: `${step.heading} ${step.instruction}` }) }); }) };
      return json({ ...result, saveEnvelope: issueSavedGuide(result, access.profile.id, guideLanguage, input.device, curated.provenance) });
    }
    return json({
      kind: "unavailable", title: "Explore", notice: "", steps: [], sources: [],
      question: guideLanguage === "my"
        ? "ဒီအကြောင်းအရာအတွက် သင်ခန်းစာ မတွေ့သေးပါ။ အခြားစကားလုံးနဲ့ ရှာကြည့်ပါ။"
        : "We couldn’t find a lesson for that topic. Try different words or search for another topic.",
    });
  } catch { return json({ code: "unavailable" }, 503); }
});
