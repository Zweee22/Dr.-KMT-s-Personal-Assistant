import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { getAppSettings } from "@/lib/app-settings";
import { getLearnerCopy } from "@/lib/learner-copy";
import { featuredLessons } from "@/lib/explore-featured";
export const runtime = "nodejs";
function json(body: object, status = 200) { return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }); }
/** The Home screen's featured lessons: the newest published Explore lessons the signed-in parent can open. Read only. */
export async function GET() {
  try {
    const settings = await getAppSettings();
    if (!settings.features.explore) return json({ lessons: [] });
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const { lang } = getLearnerCopy(access.profile.language);
    return json({ lessons: await featuredLessons(lang === "my" ? "my" : "en", createPrivilegedSupabaseClient()) });
  } catch { return json({ lessons: [] }); }
}
