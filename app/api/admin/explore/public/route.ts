import { resolveExploreAdmin } from "@/lib/explore-admin";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { findCourseEdition, parseEditionKey } from "@/lib/explore-recommendations";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { readJsonBody } from "@/lib/help-threads";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  try {
    if (!await resolveExploreAdmin()) return json({ error: "Administrator access required." }, 403);
    const query = new URL(request.url).searchParams;
    const language = query.get("language");
    const lessonId = query.get("lessonId");
    if (!parseEditionKey({ lessonId, version: 1 }) || (language !== "en" && language !== "my")) return json({ error: "Invalid lesson." }, 400);
    const result = await createPrivilegedSupabaseClient().from("explore_public_editions").select("version,withdrawn_at")
      .eq("lesson_id", lessonId!).eq("language", language).maybeSingle();
    if (result.error) return json({ error: "Public status is unavailable." }, 503);
    return json({ version: result.data?.withdrawn_at === null ? result.data.version : null });
  } catch { return json({ error: "Public status is unavailable." }, 503); }
}

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid origin." }, 403);
  try {
    const access = await resolveExploreAdmin();
    if (!access) return json({ error: "Administrator access required." }, 403);
    const raw = await readJsonBody(request, 1024) as { language?: unknown; action?: unknown; reviewed?: unknown } | undefined;
    const key = parseEditionKey(raw);
    if (!key || (raw?.language !== "en" && raw?.language !== "my") || (raw.action !== "approve" && raw.action !== "withdraw")) {
      return json({ error: "Invalid lesson or action." }, 400);
    }
    const makePublic = raw.action === "approve";
    if (makePublic && (raw.reviewed !== true || !await findCourseEdition(createPrivilegedSupabaseClient(), raw.language, key))) {
      return json({ error: "Confirm review of this edition and its illustrations. The edition must be valid and current." }, 409);
    }
    const result = await access.supabase.rpc("set_explore_public_edition", {
      p_lesson_id: key.lessonId, p_language: raw.language, p_version: key.version,
      p_make_public: makePublic, p_review_confirmed: raw.reviewed === true,
    });
    if (result.error) return json({ error: "Public status could not be updated." }, 503);
    return result.data === true ? json({ ok: true }) : json({ error: "This edition is no longer eligible for that change." }, 409);
  } catch { return json({ error: "Public status could not be updated." }, 503); }
}
