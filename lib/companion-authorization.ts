import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

import { isApprovedCaregiver } from "@/lib/caregiver-approval";

export type CompanionAccessMode = "caregiver" | "end-user";

/** UI mode and requested IDs never establish authorization. */
export async function resolveCompanionAccess(requestedProfileId: unknown = null, pairingId?: string) {
  try {
    const supabase = await createServerSupabaseClient();
    // The project signs sessions with an asymmetric key (ES256), so getClaims() verifies the
    // token locally instead of a round trip to the Auth server on every request. Authorization
    // never rests on the token alone: the profile mapping, pairing and caregiver approval below
    // are re-checked in the database on every call, so revoked parents and suspended caregivers
    // are still refused immediately.
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || !claims || typeof claims.sub !== "string" || !claims.sub) return { ok: false as const, status: 401 };
    const user = { id: claims.sub, is_anonymous: claims.is_anonymous };
    if (user.is_anonymous !== true && user.is_anonymous !== false) {
      return { ok: false as const, status: 403 };
    }
    const mode: CompanionAccessMode = user.is_anonymous ? "end-user" : "caregiver";
    let query = supabase.from("profiles")
      .select("id, caregiver_id, name, preferred_name, date_of_birth, gender, language, notes, timezone");
    let approved: Promise<boolean> = Promise.resolve(true);
    if (mode === "caregiver") {
      if (pairingId !== undefined || typeof requestedProfileId !== "string" || !requestedProfileId) {
        return { ok: false as const, status: 403 };
      }
      approved = isApprovedCaregiver(supabase);
      query = query.eq("id", requestedProfileId).eq("caregiver_id", user.id);
    } else {
      query = query.eq("end_user_auth_id", user.id);
    }
    // Approval and the profile lookup are independent: run them together.
    const [isApproved, { data: profile, error: profileError }] = await Promise.all([approved, query.maybeSingle()]);
    if (!isApproved) return { ok: false as const, status: 403 };
    if (profileError) return { ok: false as const, status: 503 };
    if (!profile || (mode === "end-user" && requestedProfileId !== null
        && requestedProfileId !== undefined && requestedProfileId !== profile.id)) {
      return { ok: false as const, status: 403 };
    }
    if (pairingId !== undefined) {
      const access = await createPrivilegedSupabaseClient().from("companion_access_codes")
        .select("profile_id").eq("profile_id", profile.id).eq("pairing_id", pairingId).maybeSingle();
      if (access.error) return { ok: false as const, status: 503 };
      if (!access.data) return { ok: false as const, status: 403 };
    }
    return { ok: true as const, mode, user, supabase, profile };
  } catch {
    return { ok: false as const, status: 503 };
  }
}

export type CompanionAccess = Extract<Awaited<ReturnType<typeof resolveCompanionAccess>>, { ok: true }>;
