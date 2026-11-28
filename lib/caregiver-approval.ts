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

export async function caregiverAccessMessage(session: SupabaseClient): Promise<string> {
 try {
  const {data,error}=await session.rpc('caregiver_account_status');
  if(!error&&data==='pending')return 'Your registration is awaiting administrator approval. Please check again after approval.';
  if(!error&&data==='rejected')return 'Your registration was not approved. Contact the administrator if you think this is a mistake.';
  if(!error&&data==='suspended')return 'Your caregiver access is temporarily suspended. Contact the administrator for help.';
 } catch { /* Fail closed without exposing account metadata. */ }
 return 'Caregiver approval is required, or your access could not be verified. Please contact the administrator.';
}

/** Catalog browsing does not require a selected learner. Sharing still requires profile ownership. */
export async function resolveCourseLibraryCaregiver(session: SupabaseClient) {
  const { data, error } = await session.auth.getUser();
  const user = data?.user;
  return !error && user?.is_anonymous === false && await isApprovedCaregiver(session) ? user : null;
}
