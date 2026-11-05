import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { parseSavedSnapshot, readSavedBody, signSavedSnapshot, verifySavedGuide } from "@/lib/explore-saved-server";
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
    const raw = verifySavedGuide(body.envelope, access.profile.id);
    const snapshot = raw && parseSavedSnapshot(raw);
    if (!snapshot) return json({ code: "input" }, 400);
    return json({ snapshot, saveEnvelope: signSavedSnapshot(snapshot, access.profile.id) });
  } catch { return json({ code: "unavailable" }, 503); }
}
