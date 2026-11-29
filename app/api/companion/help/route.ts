import { approvedSnapshot } from "@/lib/explore-approved-server";
import { verifySavedGuide } from "@/lib/explore-saved-server";
import { withServerTiming } from "@/lib/server-timing";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpParent } from "@/lib/help-access";
import {
  buildHelpContext, HELP_REQUEST_MAX_BYTES, helpRpcError, MESSAGE_COLUMNS, parseHelpCreate, readJsonBody, THREAD_COLUMNS,
  toThreadView, type MessageRow, type ThreadRow,
} from "@/lib/help-threads";
import { notifyHelpMessage } from "@/lib/help-notify";

export const runtime = "nodejs";

/** The parent's own conversations (profile comes from the verified pairing, never the client). */
export const GET = withServerTiming(async function GET() {
  const parent = await requireHelpParent();
  if ("response" in parent) return parent.response;
  try {
    const db = createPrivilegedSupabaseClient();
    const threads = await db.from("help_threads").select(THREAD_COLUMNS).eq("profile_id", parent.profileId).order("last_message_at", { ascending: false }).limit(20);
    if (threads.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const rows = (threads.data ?? []) as ThreadRow[];
    const messages = rows.length
      ? await db.from("help_messages").select(MESSAGE_COLUMNS).in("thread_id", rows.map(row => row.id)).order("created_at", { ascending: true }).limit(500)
      : { data: [], error: null };
    if (messages.error) return helpJson({ error: "Messages are unavailable right now." }, 503);
    const views = rows.map(row => toThreadView(row, (messages.data ?? []) as MessageRow[], "parent"));
    return helpJson({ threads: views, unread: views.filter(view => view.unread).length });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
});

/** Start a help request at a lesson step. */
export const POST = withServerTiming(async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return helpJson({ error: "Invalid request origin." }, 403);
  const parent = await requireHelpParent();
  if ("response" in parent) return parent.response;
  const input = parseHelpCreate(await readJsonBody(request, HELP_REQUEST_MAX_BYTES));
  if (!input) return helpJson({ error: "Write a short message (up to 1000 characters) and try again." }, 400);

  try {
    const snapshot = verifySavedGuide(input.envelope, parent.profileId);
    const approved = snapshot && await approvedSnapshot(snapshot, createPrivilegedSupabaseClient(), parent.language, parent.profileId);
    const context = approved && buildHelpContext(input, approved);
    if (!context) return helpJson({ error: "This lesson step could not be verified. Please reopen the lesson." }, 400);
    const result = await createPrivilegedSupabaseClient().rpc("create_help_thread", {
      p_profile_id: parent.profileId, p_auth_user_id: parent.userId, p_context: context, p_body: input.message, p_request_id: input.requestId,
    });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error, ...(failure.code ? { code: failure.code } : {}) }, failure.status);
    }
    const saved = result.data as { thread_id: string; message_id: string; created_at: string; duplicate: boolean };
    if (!saved.duplicate) notifyHelpMessage({ profileId: parent.profileId, from: "parent" });
    return helpJson({ threadId: saved.thread_id, messageId: saved.message_id, createdAt: saved.created_at });
  } catch {
    return helpJson({ error: "Messages are unavailable right now. Please try again." }, 503);
  }
});
