import { caregiverThreadGuard } from "@/lib/help-caregiver-thread";
import { helpJson } from "@/lib/help-access";
import { cleanBody, HELP_REPLY_MAX_BYTES, helpRpcError, isUuid, readJsonBody } from "@/lib/help-threads";
import { notifyHelpMessage } from "@/lib/help-notify";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ profileId: string; threadId: string }> }) {
  const guard = await caregiverThreadGuard(request, context.params);
  if ("response" in guard) return guard.response;
  const body = (await readJsonBody(request, HELP_REPLY_MAX_BYTES)) as { message?: unknown; requestId?: unknown } | undefined;
  const message = cleanBody(body?.message);
  if (!message || !isUuid(body?.requestId)) return helpJson({ error: "Write a short reply (up to 1000 characters) and try again." }, 400);
  try {
    const result = await guard.db.rpc("post_help_message", { p_thread_id: guard.threadId, p_auth_user_id: guard.userId, p_body: message, p_request_id: body!.requestId });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error }, failure.status);
    }
    const saved = result.data as { message_id: string; created_at: string; duplicate: boolean };
    if (!saved.duplicate) notifyHelpMessage({ profileId: guard.profileId, from: "caregiver" });
    return helpJson({ messageId: saved.message_id, createdAt: saved.created_at });
  } catch {
    return helpJson({ error: "Messages are unavailable right now. Please try again." }, 503);
  }
}
