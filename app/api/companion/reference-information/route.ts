import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { HOME_REFERENCE_FIELDS, HEALTH_REFERENCE_FIELDS, HEALTHCARE_REFERENCE_FIELDS, EMERGENCY_REFERENCE_FIELDS, buildHomeReference, buildHealthReference } from "@/lib/learner-reference";

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}
export async function GET(request: Request) {
  try {
    const access = await resolveCompanionAccess();
    if (!access.ok) return json({ error: "Reference information unavailable." }, access.status);
    if (access.mode !== "end-user") return json({ error: "Reference information unavailable." }, 403);
    const params = new URL(request.url).searchParams;
    const kind = params.get("section");
    // No profile IDs, paths, or client-selected user identities are accepted.
    if (params.getAll("section").length !== 1 || [...params.keys()].some(key => key !== "section") || !["health", "home"].includes(kind || "")) {
      return json({ error: "Invalid reference request." }, 400);
    }
    const { supabase, profile } = access;
    if (kind === "home") {
      const result = await supabase.from("home_services").select(HOME_REFERENCE_FIELDS).eq("user_id", profile.id).maybeSingle();
      if (result.error) return json({ error: "Reference information unavailable." }, 503);
      return json({ groups: buildHomeReference(result.data) });
    }
    const [health, healthcare, emergency] = await Promise.all([
      supabase.from("health_info").select(HEALTH_REFERENCE_FIELDS).eq("user_id", profile.id).maybeSingle(),
      supabase.from("healthcare_contacts").select(HEALTHCARE_REFERENCE_FIELDS).eq("user_id", profile.id).order("created_at", { ascending: true }),
      supabase.from("emergency_contacts").select(EMERGENCY_REFERENCE_FIELDS).eq("user_id", profile.id).order("created_at", { ascending: true }),
    ]);
    if (health.error || healthcare.error || emergency.error) return json({ error: "Reference information unavailable." }, 503);
    return json({ groups: buildHealthReference(health.data, healthcare.data || [], emergency.data || []) });
  } catch {
    return json({ error: "Reference information unavailable." }, 503);
  }
}
