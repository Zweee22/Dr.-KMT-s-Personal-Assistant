import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpParent } from "@/lib/help-access";
import { cleanBody, HELP_REPLY_MAX_BYTES, helpRpcError, isUuid, readJsonBody } from "@/lib/help-threads";
import { notifyHelpMessage } from "@/lib/help-notify";

export const runtime = "nodejs";

/** Parent replies in one of their own threads (ownership re-checked inside the RPC). */
export async function POST(request: Request, context: { params: Promise<{ threadId: string }> }) {
  if (!isSameOriginCompanionRequest(request)) return helpJson({ error: "Invalid request origin." }, 403);
  const parent = await requireHelpParent();
  if ("response" in parent) return parent.response;
  const { threadId } = await context.params;
  const body = (await readJsonBody(request, HELP_REPLY_MAX_BYTES)) as { message?: unknown; requestId?: unknown } | undefined;
  const message = cleanBody(body?.message);
  if (!isUuid(threadId) || !message || !isUuid(body?.requestId)) return helpJson({ error: "Write a short message (up to 1000 characters) and try again." }, 400);
  try {
    const result = await createPrivilegedSupabaseClient().rpc("post_help_message", {
      p_thread_id: threadId, p_auth_user_id: parent.userId, p_body: message, p_request_id: body!.requestId,
    });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error, ...(failure.code ? { code: failure.code } : {}) }, failure.status);
    }
    const saved = result.data as { message_id: string; created_at: string; duplicate: boolean };
    if (!saved.duplicate) notifyHelpMessage({ profileId: parent.profileId, from: "parent" });
    return helpJson({ messageId: saved.message_id, createdAt: saved.created_at });
  } catch {
    return helpJson({ error: "Messages are unavailable right now. Please try again." }, 503);
  }
}
