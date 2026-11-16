import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpCaregiver } from "@/lib/help-access";

/** Number of conversations with unread parent messages, per owned profile (dashboard badge). */
export async function GET() {
  const caregiver = await requireHelpCaregiver();
  if ("response" in caregiver) return caregiver.response;
  if (!caregiver.profileIds.length) return helpJson({ unread: 0, byProfile: {} });
  try {
    const threads = await createPrivilegedSupabaseClient().from("help_threads")
      .select("profile_id,last_message_at,caregiver_read_at").in("profile_id", caregiver.profileIds).limit(1000);
    if (threads.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const byProfile: Record<string, number> = {};
    for (const row of threads.data ?? []) {
      if (!row.caregiver_read_at || row.caregiver_read_at < row.last_message_at) byProfile[row.profile_id] = (byProfile[row.profile_id] ?? 0) + 1;
    }
    return helpJson({ unread: Object.values(byProfile).reduce((sum, value) => sum + value, 0), byProfile });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
}
