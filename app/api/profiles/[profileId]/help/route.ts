import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpCaregiver } from "@/lib/help-access";
import { MESSAGE_COLUMNS, THREAD_COLUMNS, toThreadView, type MessageRow, type ThreadRow } from "@/lib/help-threads";

/** Help conversations for one profile owned by the signed-in caregiver. */
export async function GET(_request: Request, context: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await context.params;
  const caregiver = await requireHelpCaregiver(profileId);
  if ("response" in caregiver) return caregiver.response;
  try {
    const db = createPrivilegedSupabaseClient();
    const threads = await db.from("help_threads").select(THREAD_COLUMNS).eq("profile_id", profileId).order("last_message_at", { ascending: false }).limit(30);
    if (threads.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const rows = (threads.data ?? []) as ThreadRow[];
    const messages = rows.length
      ? await db.from("help_messages").select(MESSAGE_COLUMNS).in("thread_id", rows.map(row => row.id)).order("created_at", { ascending: true }).limit(1000)
      : { data: [], error: null };
    if (messages.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const views = rows.map(row => toThreadView(row, (messages.data ?? []) as MessageRow[], "caregiver"));
    return helpJson({ threads: views, unread: views.filter(view => view.unread).length });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
}
