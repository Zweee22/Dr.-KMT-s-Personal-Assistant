import { measure, withServerTiming } from "@/lib/server-timing";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { getAppSettings, featureDisabledResponse } from "@/lib/app-settings";
import { readSavedBody, verifySavedGuide } from "@/lib/explore-saved-server";
import { adaptiveCheckpoints } from "@/lib/explore-adaptive";
import { getLearnerCopy } from "@/lib/learner-copy";
import { cleanPhotoKeywords, matchStepPhotos, type MatchStep, type MatchPhoto } from "@/lib/lesson-photo-match";

export const runtime = "nodejs";
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Which of the parent's reference photos (ticked "Use in lessons") belong to which step of
 * a lesson. The lesson must be a signed lesson issued to this profile, or the built-in Maps
 * lesson. Read with the parent's own session (RLS). No AI, no quota, nothing stored.
 */
export const POST = withServerTiming(async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "access" }, 403);
  if (!(await getAppSettings()).features.lessonPhotos) return featureDisabledResponse();
  try {
    const access = await measure("auth", resolveCompanionAccess());
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const body = await readSavedBody(request) as { envelope?: unknown; builtIn?: unknown } | null;
    if (!body || typeof body !== "object") return json({ code: "input" }, 400);

    let steps: MatchStep[];
    if (body.builtIn === "google-maps") {
      const language = getLearnerCopy(access.profile.language).lang === "my" ? "my" : "en";
      steps = adaptiveCheckpoints(language).map(c => ({ heading: c.question, instruction: `${c.yes} ${c.no}` }));
    } else {
      const snapshot = verifySavedGuide(body.envelope, access.profile.id);
      const raw = snapshot?.guide?.steps;
      if (!snapshot || !Array.isArray(raw)) return json({ code: "input" }, 400);
      steps = raw.map(step => ({
        heading: typeof step.heading === "string" ? step.heading : "",
        instruction: `${typeof step.instruction === "string" ? step.instruction : ""} ${typeof step.checkpoint?.noInstruction === "string" ? step.checkpoint.noInstruction : ""}`,
        photoKeywords: cleanPhotoKeywords((step as { photoKeywords?: unknown }).photoKeywords),
      }));
    }

    // The caregiver's per-person switch (Migration H): photos stay out of this person's lessons.
    const person = await measure("db", access.supabase.from("profiles").select("lesson_photos").eq("id", access.profile.id).maybeSingle());
    if (person.error || !person.data) return json({ code: "unavailable" }, 503);
    if (person.data.lesson_photos === false) return json({ matches: [] });

    const photos = await measure("db", access.supabase.from("reference_photos")
      .select("id, name, description, location, created_at")
      .eq("user_id", access.profile.id).eq("use_in_lessons", true).limit(20));
    if (photos.error) return json({ code: "unavailable" }, 503);
    const candidates: MatchPhoto[] = (photos.data ?? []).map(photo => ({
      id: photo.id as string, name: String(photo.name ?? ""), description: photo.description as string | null,
      location: photo.location as string | null, createdAt: photo.created_at as string | null,
    }));
    return json({ matches: matchStepPhotos(steps, candidates) });
  } catch {
    return json({ code: "unavailable" }, 503);
  }
});
