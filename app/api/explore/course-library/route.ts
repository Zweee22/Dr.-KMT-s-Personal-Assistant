import { resolveCourseLibraryCaregiver } from "@/lib/caregiver-approval";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { materializeCmsLesson } from "@/lib/explore-cms";
import { courseLibrary, findCourseEdition, listRecommendations, parseEditionKey, recommendationTitle } from "@/lib/explore-recommendations";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  try {
    const session = await createServerSupabaseClient();
    const caregiver = await resolveCourseLibraryCaregiver(session);
    if (!caregiver) return json({ code: "access" }, 403);
    const query = new URL(request.url).searchParams;
    const db = createPrivilegedSupabaseClient();
    if (query.has("lessonId") || query.has("version")) {
      const key = parseEditionKey({ lessonId: query.get("lessonId"), version: Number(query.get("version")) });
      const language = query.get("language");
      if (!key || (language !== "en" && language !== "my")) return json({ code: "input" }, 400);
      const lesson = await findCourseEdition(db, language, key);
      return lesson ? json({ guide: materializeCmsLesson(lesson), language }) : json({ code: "missing" }, 404);
    }
    const [en, my, profiles] = await Promise.all([
      courseLibrary(db, "en"), courseLibrary(db, "my"),
      session.from("profiles").select("id,name,preferred_name,language").eq("caregiver_id", caregiver.id).order("name"),
    ]);
    if (profiles.error) throw profiles.error;
    const recipients = (profiles.data ?? []).map(profile => ({
      id: profile.id, name: profile.preferred_name || profile.name || "Unnamed person", language: exploreLanguage(profile.language),
    }));
    const recommendations = await Promise.all(recipients.map(async recipient => {
      const rows = await listRecommendations(db, recipient.id);
      return rows.flatMap(({ id, edition }) => edition ? [{
        id, profileId: recipient.id, recipient: recipient.name, version: edition.version, title: recommendationTitle(edition),
      }] : []);
    }));
    return json({ courses: [...en.map(course => ({ ...course, language: "en" })), ...my.map(course => ({ ...course, language: "my" }))],
      recipients, recommendations: recommendations.flat() });
  } catch { return json({ code: "unavailable" }, 503); }
}
