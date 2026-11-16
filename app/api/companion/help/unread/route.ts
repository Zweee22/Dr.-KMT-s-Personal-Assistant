import { withServerTiming } from "@/lib/server-timing";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpParent } from "@/lib/help-access";
import { countParentUnread } from "@/lib/help-threads";

export const runtime = "nodejs";

/**
 * Home-screen badge: number of conversations with a caregiver reply the parent hasn't read.
 * Light on purpose (polled): only threads with activity since the parent last read, and only the
 * caregiver message timestamps of those threads — never message text.
 */
export const GET = withServerTiming(async function GET() {
  const parent = await requireHelpParent();
  if ("response" in parent) return parent.response;
  try {
    const db = createPrivilegedSupabaseClient();
    const threads = await db.from("help_threads").select("id,last_message_at,parent_read_at").eq("profile_id", parent.profileId).limit(200);
    if (threads.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const active = (threads.data ?? []).filter(row => !row.parent_read_at || row.parent_read_at < row.last_message_at);
    if (!active.length) return helpJson({ unread: 0 });
    const replies = await db.from("help_messages").select("thread_id,created_at").eq("sender_role", "caregiver").in("thread_id", active.map(row => row.id)).limit(1000);
    if (replies.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    return helpJson({ unread: countParentUnread(active, replies.data ?? []) });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
});
