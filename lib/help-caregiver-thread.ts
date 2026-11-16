import "server-only";
import { createPrivilegedSupabaseClient } from "./supabase/admin";
import { helpJson, requireHelpCaregiver } from "./help-access";
import { isUuid } from "./help-threads";
import { isSameOriginCompanionRequest } from "./companion-request-origin";

/** Shared guard for caregiver thread actions: origin, approval, ownership, and thread ∈ profile. */
export async function caregiverThreadGuard(request: Request, params: Promise<{ profileId: string; threadId: string }>) {
  if (!isSameOriginCompanionRequest(request)) return { response: helpJson({ error: "Invalid request origin." }, 403) };
  const { profileId, threadId } = await params;
  if (!isUuid(threadId)) return { response: helpJson({ error: "Invalid conversation." }, 400) };
  const caregiver = await requireHelpCaregiver(profileId);
  if ("response" in caregiver) return { response: caregiver.response };
  const db = createPrivilegedSupabaseClient();
  const thread = await db.from("help_threads").select("profile_id").eq("id", threadId).maybeSingle();
  if (thread.error) return { response: helpJson({ error: "Messages are unavailable right now." }, 503) };
  if (!thread.data || thread.data.profile_id !== profileId) return { response: helpJson({ error: "This conversation was not found." }, 404) };
  return { db, profileId, threadId, userId: caregiver.userId };
}
