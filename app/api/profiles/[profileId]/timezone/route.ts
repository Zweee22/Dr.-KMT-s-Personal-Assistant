import { isApprovedCaregiver } from "@/lib/caregiver-approval";
import { resolveCompanionTimezone } from "@/lib/companion-time";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request, context: { params: Promise<{ profileId: string }> }) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Could not save timezone." }, 403);
  try {
    const session = await createServerSupabaseClient();
    const { data, error } = await session.auth.getUser();
    if (error || !data.user) return json({ error: "Please sign in again." }, 401);
    if (data.user.is_anonymous !== false || !(await isApprovedCaregiver(session))) return json({ error: "Caregiver approval is required." }, 403);
    let timezone: string;
    try {
      const body = await request.json();
      if (typeof body?.timezone !== "string" || body.timezone.length > 100) throw new Error();
      timezone = resolveCompanionTimezone(body.timezone);
    } catch { return json({ error: "Choose a valid timezone from the suggestions." }, 400); }
    const { profileId } = await context.params;
    const owned = await session.from("profiles").select("id").eq("id", profileId).eq("caregiver_id", data.user.id).maybeSingle();
    if (owned.error) return json({ error: "Could not verify profile access." }, 503);
    if (!owned.data) return json({ error: "Profile not found." }, 404);
    // Browser UPDATE grants intentionally exclude timezone. Recheck ownership
    // in the trusted write and update this column only, never a client object.
    const result = await createPrivilegedSupabaseClient().from("profiles").update({ timezone })
      .eq("id", profileId).eq("caregiver_id", data.user.id).select("timezone").maybeSingle();
    if (result.error) return json({ error: "Could not save timezone. Please try again." }, 503);
    if (!result.data) return json({ error: "Profile not found." }, 404);
    return json({ timezone: result.data.timezone });
  } catch { return json({ error: "Could not save timezone. Please try again." }, 503); }
}
