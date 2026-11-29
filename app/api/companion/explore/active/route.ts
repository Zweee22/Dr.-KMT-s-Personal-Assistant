import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { approvedSnapshot, exploreLanguage } from "@/lib/explore-approved-server";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { issueSavedGuide, readSavedBody, signSavedSnapshot, validSavedId, verifySavedGuide } from "@/lib/explore-saved-server";
import { resolvePrivateGrant } from "@/lib/explore-private";
import { materializeCmsLesson } from "@/lib/explore-cms";
import { exploreSessionScope } from "@/lib/explore-session-server";
export const runtime = "nodejs";
function json(body: object, status = 200) { return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } }); }
// Validation only: no AI, admission, saved-guide writes, or source refetching.
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ code: "origin" }, 403);
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return json({ code: "access" }, 403);
    const body = await readSavedBody(request);
    if (body?.scope !== exploreSessionScope(access.profile.id, access.user.id)) return json({ code: "access" }, 403);
    if (body.privateGrant !== undefined) {
      if (!validSavedId(body.privateGrant)) return json({ code: "input" }, 400);
      const db = createPrivilegedSupabaseClient();
      const language = exploreLanguage(access.profile.language);
      if (body.savedId !== null && body.savedId !== undefined) {
        if (!validSavedId(body.savedId)) return json({ code: "input" }, 400);
        const rows = await db.rpc("read_explore_guides", { p_profile_id: access.profile.id, p_auth_user_id: access.user.id, p_id: body.savedId });
        if (rows.error) throw rows.error;
        const saved = rows.data?.[0] && await approvedSnapshot(rows.data[0].guide, db, language, access.profile.id);
        if (saved?.curated?.privateGrant !== body.privateGrant) return json({ code: "input" }, 400);
        return json({ snapshot: saved, saveEnvelope: signSavedSnapshot(saved, access.profile.id) });
      }
      const resolved = await resolvePrivateGrant(db, access.profile.id, body.privateGrant, language);
      if (!resolved) return json({ code: "input" }, 400);
      const saveEnvelope = issueSavedGuide(materializeCmsLesson(resolved.lesson), access.profile.id, language, "unknown", {
        id: resolved.edition.course_id, version: resolved.edition.version, startingPoint: "beginning", privateGrant: body.privateGrant,
      });
      return json({ snapshot: saveEnvelope.snapshot, saveEnvelope });
    }
    const raw = verifySavedGuide(body.envelope, access.profile.id);
    const snapshot = raw && await approvedSnapshot(raw, createPrivilegedSupabaseClient(), exploreLanguage(access.profile.language), access.profile.id);
    if (!snapshot) return json({ code: "input" }, 400);
    return json({ snapshot, saveEnvelope: signSavedSnapshot(snapshot, access.profile.id) });
  } catch { return json({ code: "unavailable" }, 503); }
}
