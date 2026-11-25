import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * True when this browser holds a verified, permanent (caregiver/administrator) login.
 * Guidance only: it chooses which message the pairing page shows and never grants access.
 * A permanent login cannot redeem a parent PIN (see lib/companion-redemption.ts), so the
 * page explains that instead of letting the PIN fail with a misleading message.
 */
export async function hasPermanentSession(): Promise<boolean> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    return !error && !!claims && typeof claims.sub === "string" && claims.sub.length > 0 && claims.is_anonymous === false;
  } catch {
    return false;
  }
}
