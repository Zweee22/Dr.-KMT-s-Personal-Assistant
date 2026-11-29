import { getAppSettings } from "@/lib/app-settings";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { approvedPublishedLesson } from "@/lib/explore-published";
import { resolvePrivateGrant } from "@/lib/explore-private";
import { listRecommendations } from "@/lib/explore-recommendations";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  try {
    if (!(await getAppSettings()).features.explore) return json({ recommendations: [] });
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const language = exploreLanguage(access.profile.language);
    const db = createPrivilegedSupabaseClient();
    const rows = await listRecommendations(db, access.profile.id);
    const recommendations = await Promise.all(rows.map(async ({ id, edition, private_edition_id }) => {
      const lesson = private_edition_id ? (await resolvePrivateGrant(db, access.profile.id, id, language))?.lesson : edition?.language === language ? approvedPublishedLesson(edition) : null;
      return lesson ? { id, title: lesson.guide.title } : null;
    }));
    return json({ recommendations: recommendations.filter(Boolean) });
  } catch { return json({ code: "unavailable" }, 503); }
}
