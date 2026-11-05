import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { signSavedSnapshot, parseSavedSnapshot, readSavedBody, validSavedId, verifySavedGuide } from "@/lib/explore-saved-server";
export const runtime = "nodejs";
function json(body: object, status = 200) { return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }); }
export async function GET(request: Request) {
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some(key => key !== "id") || params.getAll("id").length > 1) return json({ code: "input" }, 400);
    const id = params.get("id");
    if (id !== null) {
      if (!validSavedId(id)) return json({ code: "input" }, 400);
      const row = await access.supabase.from("explore_saved_guides").select("guide").eq("profile_id", access.profile.id).eq("id", id).maybeSingle();
      if (row.error) return json({ code: "unavailable" }, 503);
      if (!row.data) return json({ code: "missing" }, 404);
      const snapshot = parseSavedSnapshot(row.data.guide);
      return snapshot ? json({ snapshot, saveEnvelope: signSavedSnapshot(snapshot, access.profile.id) }) : json({ code: "unavailable" }, 503);
    }
    const rows = await access.supabase.from("explore_saved_guides").select("id,title,language,saved_at").eq("profile_id", access.profile.id).order("saved_at", { ascending: false }).limit(30);
    return rows.error ? json({ code: "unavailable" }, 503) : json({ guides: rows.data });
  } catch { return json({ code: "unavailable" }, 503); }
}
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const snapshot = verifySavedGuide(await readSavedBody(request), access.profile.id);
    if (!snapshot) return json({ code: "input" }, 400);
    const saved = await createPrivilegedSupabaseClient().rpc("save_explore_guide", { p_profile_id: access.profile.id, p_auth_user_id: access.user.id, p_guide: snapshot });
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
    const removed = await access.supabase.from("explore_saved_guides").delete().eq("profile_id", access.profile.id).eq("id", body.id);
    return removed.error ? json({ code: "unavailable" }, 503) : json({ ok: true });
  } catch { return json({ code: "unavailable" }, 503); }
}
