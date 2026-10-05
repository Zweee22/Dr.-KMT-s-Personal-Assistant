import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createCompanionPinVerifier, isValidCompanionPin } from "@/lib/companion-access-pin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

const PAIRING_ID_PATTERN = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;
const PAIRING_ERROR = "Could not pair Companion. Please try again.";

// The future POST handler supplies this deferred resolver. It must establish
// or reuse a cookie-backed session and, if needed, create anonymous Auth only
// when invoked here AFTER committed admission and the PIN precheck. Never
// accept a caller-provided UID/anonymous boolean or create Auth in the browser.
type ResolveSession = () => Promise<Pick<SupabaseClient, "auth">>;

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Server-only orchestration; no public route or anonymous creation is wired yet. */
export async function redeemCompanion(input: unknown, resolveSession: ResolveSession): Promise<Response> {
  const body = input && typeof input === "object" && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const pairingId = typeof body.pairingId === "string" && PAIRING_ID_PATTERN.test(body.pairingId)
    ? body.pairingId
    : null;

  try {
    const admin = createPrivilegedSupabaseClient();
    // Separate RPC calls commit each admission, including ordinary failures.
    // Never wrap admission + precheck/claim in a transaction rolled back on failure.
    const admission = await admin.rpc("admit_companion_redemption", { p_pairing_id: pairingId });
    if (admission.error || typeof admission.data !== "boolean") {
      return json({ error: "Pairing is temporarily unavailable. Please try again." }, 503);
    }
    if (!admission.data) {
      return json({ error: "Too many pairing attempts. Please try again later." }, 429);
    }

    // Malformed PIN submissions still consume global and, for a known target,
    // target admission. Keep leading zeros: PINs are never parsed as numbers.
    if (!pairingId || !isValidCompanionPin(body.pin)) return json({ error: PAIRING_ERROR }, 400);
    const verifier = createCompanionPinVerifier(body.pin);
    const precheck = await admin.rpc("precheck_companion_redemption", {
      p_pairing_id: pairingId,
      p_code_verifier: verifier,
    });
    if (precheck.error) return json({ error: "Pairing is temporarily unavailable. Please try again." }, 503);
    if (typeof precheck.data !== "string") return json({ error: PAIRING_ERROR }, 400);

    const session = await resolveSession();
    // getUser asks Auth to verify the session; getSession's stored user object
    // and client-provided flags are not sufficient for this trust boundary.
    const { data, error } = await session.auth.getUser();
    if (error || !data.user || data.user.is_anonymous !== true) return json({ error: PAIRING_ERROR }, 400);

    const claim = await admin.rpc("redeem_companion_access", {
      p_pairing_id: pairingId,
      p_code_verifier: verifier,
      p_credential_version: precheck.data,
      p_end_user_auth_id: data.user.id,
    });
    if (claim.error) return json({ error: "Pairing is temporarily unavailable. Please try again." }, 503);
    if (claim.data !== true) return json({ error: PAIRING_ERROR }, 400);
    return json({ ok: true });
  } catch {
    // No credentials, identifiers, Auth objects, or exception bodies are logged.
    return json({ error: "Pairing is temporarily unavailable. Please try again." }, 503);
  }
}

/** Future logout must release successfully BEFORE signing out its session. */
export async function releaseCompanion(resolveSession: ResolveSession): Promise<Response> {
  try {
    const session = await resolveSession();
    const { data, error } = await session.auth.getUser();
    if (error || !data.user || data.user.is_anonymous !== true) {
      return json({ error: "Could not release Companion. Please try again." }, 400);
    }
    const admin = createPrivilegedSupabaseClient();
    const release = await admin.rpc("release_companion_access", { p_end_user_auth_id: data.user.id });
    if (release.error) return json({ error: "Release is temporarily unavailable. Please try again." }, 503);
    if (release.data !== true) return json({ error: "Could not release Companion. Please try again." }, 400);
    return json({ ok: true });
  } catch {
    return json({ error: "Release is temporarily unavailable. Please try again." }, 503);
  }
}
