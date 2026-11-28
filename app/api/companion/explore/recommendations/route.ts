import { getAppSettings } from "@/lib/app-settings";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { approvedPublishedLesson } from "@/lib/explore-published";
import { listRecommendations } from "@/lib/explore-recommendations";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  try {
    if (!(await getAppSettings()).features.explore) return json({ recommendations: [] });
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const language = exploreLanguage(access.profile.language);
    const rows = await listRecommendations(createPrivilegedSupabaseClient(), access.profile.id);
    return json({ recommendations: rows.flatMap(({ id, edition }) => {
      const lesson = edition?.language === language ? approvedPublishedLesson(edition) : null;
      return lesson ? [{ id, title: lesson.guide.title }] : [];
    }) });
  } catch { return json({ code: "unavailable" }, 503); }
}
