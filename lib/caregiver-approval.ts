import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Session-bound identity only. Errors deny access without exposing details. */
export async function isApprovedCaregiver(session: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await session.rpc("is_approved_caregiver");
    return !error && data === true;
  } catch {
    return false;
  }
}
