import { resolveExploreAdmin } from "@/lib/explore-admin";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { draftIdPattern } from "@/lib/caregiver-draft-content";
import { readJsonBody } from "@/lib/help-threads";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
type Row = { course_id: string; language: string; author_name: string; published_at: string; edition: { content: { guide?: { title?: string } } } | null };

/** Caregiver lessons currently in the public catalogue (newest first). */
export async function GET() {
  try {
    if (!await resolveExploreAdmin()) return json({ error: "Administrator access required." }, 403);
    const { data, error } = await createPrivilegedSupabaseClient().from("explore_caregiver_public_editions")
      .select("course_id,language,author_name,published_at,edition:explore_private_editions(content)")
      .is("withdrawn_at", null).order("published_at", { ascending: false }).limit(200);
    if (error) return json({ error: "Caregiver public lessons are unavailable." }, 503);
    return json({ items: (data as unknown as Row[]).map(row => ({ courseId: row.course_id, language: row.language,
      title: row.edition?.content?.guide?.title ?? "Untitled lesson", author: row.author_name, publishedAt: row.published_at })) });
  } catch { return json({ error: "Caregiver public lessons are unavailable." }, 503); }
}

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid origin." }, 403);
  try {
    const access = await resolveExploreAdmin();
    if (!access) return json({ error: "Administrator access required." }, 403);
    const raw = await readJsonBody(request, 1024) as { courseId?: unknown } | undefined;
    if (typeof raw?.courseId !== "string" || !draftIdPattern.test(raw.courseId)) return json({ error: "Invalid lesson." }, 400);
    const result = await access.supabase.rpc("withdraw_caregiver_public_edition", { p_course: raw.courseId });
    if (result.error) return json({ error: "Public status could not be updated." }, 503);
    return result.data === true ? json({ ok: true }) : json({ error: "This lesson is no longer public." }, 409);
  } catch { return json({ error: "Public status could not be updated." }, 503); }
}
