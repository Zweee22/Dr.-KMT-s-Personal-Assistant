import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { measure, withServerTiming } from "@/lib/server-timing";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { getAppSettings, featureDisabledResponse } from "@/lib/app-settings";
import { readSavedBody, verifySavedGuide } from "@/lib/explore-saved-server";
import { approvedSnapshot, exploreLanguage } from "@/lib/explore-approved-server";
import { cleanPhotoKeywords, matchStepPhotos, type MatchStep, type MatchPhoto } from "@/lib/lesson-photo-match";

export const runtime = "nodejs";
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Which of the parent's reference photos (ticked "Use in lessons") belong to which step of
 * a lesson. The lesson must be an approved lesson issued to this profile. Read with the parent's own session (RLS). No AI, no quota, nothing stored.
 */
export const POST = withServerTiming(async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "access" }, 403);
  if (!(await getAppSettings()).features.lessonPhotos) return featureDisabledResponse();
  try {
    const access = await measure("auth", resolveCompanionAccess());
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const body = await readSavedBody(request) as { envelope?: unknown } | null;
    if (!body || typeof body !== "object") return json({ code: "input" }, 400);

    const signed = verifySavedGuide(body.envelope, access.profile.id);
    const snapshot = signed && await approvedSnapshot(signed, createPrivilegedSupabaseClient(), exploreLanguage(access.profile.language), access.profile.id);
    if (!snapshot) return json({ code: "input" }, 400);
    const steps: MatchStep[] = snapshot.guide.steps.map(step => ({
      heading: step.heading, instruction: step.instruction, photoKeywords: cleanPhotoKeywords(step.photoKeywords),
    }));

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
