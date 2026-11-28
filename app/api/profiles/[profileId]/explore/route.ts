import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { materializeCmsLesson } from "@/lib/explore-cms";
import { courseLibrary, findCourseEdition, listRecommendations, parseEditionKey, recommendationTitle } from "@/lib/explore-recommendations";
import { isUuid, readJsonBody } from "@/lib/help-threads";

type Context = { params: Promise<{ profileId: string }> };
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request, { params }: Context) {
  try {
    const access = await resolveCompanionAccess((await params).profileId);
    if (!access.ok || access.mode !== "caregiver") return json({ code: "access" }, 403);
    const db = createPrivilegedSupabaseClient();
    const language = exploreLanguage(access.profile.language);
    const query = new URL(request.url).searchParams;
    if (query.has("lessonId") || query.has("version")) {
      const key = parseEditionKey({ lessonId: query.get("lessonId"), version: Number(query.get("version")) });
      if (!key) return json({ code: "input" }, 400);
      const lesson = await findCourseEdition(db, language, key);
      return lesson ? json({ guide: materializeCmsLesson(lesson), language }) : json({ code: "missing" }, 404);
    }
    const [courses, recommendations] = await Promise.all([
      courseLibrary(db, language), listRecommendations(db, access.profile.id),
    ]);
    return json({ courses, recommendations: recommendations.flatMap(({ id, edition }) => edition ? [{
      id, lessonId: edition.lesson_id, version: edition.version, language: edition.language,
      title: recommendationTitle(edition),
    }] : []) });
  } catch { return json({ code: "unavailable" }, 503); }
}

export async function POST(request: Request, { params }: Context) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess((await params).profileId);
    if (!access.ok || access.mode !== "caregiver") return json({ code: "access" }, 403);
    const key = parseEditionKey(await readJsonBody(request, 1024));
    if (!key) return json({ code: "input" }, 400);
    const language = exploreLanguage(access.profile.language);
    if (!await findCourseEdition(createPrivilegedSupabaseClient(), language, key)) return json({ code: "missing" }, 404);
    const result = await access.supabase.rpc("share_explore_edition", {
      p_profile_id: access.profile.id, p_lesson_id: key.lessonId, p_language: language, p_version: key.version,
    });
    if (result.error) return json({ code: "unavailable" }, 503);
    return result.data ? json({ id: result.data }) : json({ code: "missing" }, 404);
  } catch { return json({ code: "unavailable" }, 503); }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess((await params).profileId);
    if (!access.ok || access.mode !== "caregiver") return json({ code: "access" }, 403);
    const body = await readJsonBody(request, 1024) as { id?: unknown } | undefined;
    if (!isUuid(body?.id)) return json({ code: "input" }, 400);
    const result = await access.supabase.rpc("withdraw_explore_recommendation", { p_profile_id: access.profile.id, p_id: body.id });
    if (result.error) return json({ code: "unavailable" }, 503);
    return result.data ? json({ ok: true }) : json({ code: "missing" }, 404);
  } catch { return json({ code: "unavailable" }, 503); }
}
