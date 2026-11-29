import { approvedSnapshot, exploreLanguage } from "@/lib/explore-approved-server";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { signSavedSnapshot, readSavedBody, validSavedId, verifySavedGuide } from "@/lib/explore-saved-server";
export const runtime = "nodejs";
function json(body: object, status = 200) { return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }); }
export async function GET(request: Request) {
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some(key => key !== "id") || params.getAll("id").length > 1) return json({ code: "input" }, 400);
    const id = params.get("id");
    if (id !== null && !validSavedId(id)) return json({ code: "input" }, 400);
    const db = createPrivilegedSupabaseClient();
    const rows = await db.rpc("read_explore_guides", {
      p_profile_id: access.profile.id, p_auth_user_id: access.user.id, p_id: id,
    });
    if (rows.error) return json({ code: "unavailable" }, 503);
    const language = exploreLanguage(access.profile.language);
    const entries = (rows.data ?? []) as { id: string; saved_at: string; guide: unknown }[];
    if (id !== null) {
      const row = entries[0];
      const snapshot = row && await approvedSnapshot(row.guide, db, language, access.profile.id);
      return snapshot ? json({ snapshot, saveEnvelope: signSavedSnapshot(snapshot, access.profile.id) }) : json({ code: "missing" }, 404);
    }
    const guides = await Promise.all(entries.map(async row => {
      const snapshot = await approvedSnapshot(row.guide, db, language, access.profile.id);
      return snapshot ? { id: row.id, title: snapshot.guide.title, language: snapshot.language, saved_at: row.saved_at } : null;
    }));
    return json({ guides: guides.filter(Boolean) });
  } catch { return json({ code: "unavailable" }, 503); }
}
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const raw = verifySavedGuide(await readSavedBody(request), access.profile.id);
    const db = createPrivilegedSupabaseClient();
    const snapshot = raw && await approvedSnapshot(raw, db, exploreLanguage(access.profile.language), access.profile.id);
    if (!snapshot) return json({ code: "input" }, 400);
    const saved = await db.rpc("save_explore_guide", { p_profile_id: access.profile.id, p_auth_user_id: access.user.id, p_guide: snapshot });
    if (saved.error) return json({ code: "unavailable" }, 503);
    if (saved.data === "limit") return json({ code: "limit" }, 409);
    if (saved.data !== "saved") return json({ code: "access" }, 403);
    return json({ id: snapshot.id });
  } catch { return json({ code: "unavailable" }, 503); }
}
export async function DELETE(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const body = await readSavedBody(request);
    if (!validSavedId(body?.id)) return json({ code: "input" }, 400);
    const removed = await createPrivilegedSupabaseClient().rpc("remove_explore_guide", {
      p_profile_id: access.profile.id, p_auth_user_id: access.user.id, p_id: body.id,
    });
    if (removed.error) return json({ code: "unavailable" }, 503);
    if (removed.data !== true) return json({ code: "access" }, 403);
    return json({ ok: true });
  } catch { return json({ code: "unavailable" }, 503); }
}
