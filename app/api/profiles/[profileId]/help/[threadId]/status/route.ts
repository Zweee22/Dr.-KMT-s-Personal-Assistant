import { caregiverThreadGuard } from "@/lib/help-caregiver-thread";
import { helpJson } from "@/lib/help-access";
import { HELP_REPLY_MAX_BYTES, helpRpcError, readJsonBody } from "@/lib/help-threads";

/** Resolve or reopen a conversation (caregiver only; checked again inside the RPC). */
export async function POST(request: Request, context: { params: Promise<{ profileId: string; threadId: string }> }) {
  const guard = await caregiverThreadGuard(request, context.params);
  if ("response" in guard) return guard.response;
  const body = (await readJsonBody(request, HELP_REPLY_MAX_BYTES)) as { status?: unknown } | undefined;
  if (body?.status !== "open" && body?.status !== "resolved") return helpJson({ error: "Invalid status." }, 400);
  try {
    const result = await guard.db.rpc("set_help_thread_status", { p_thread_id: guard.threadId, p_auth_user_id: guard.userId, p_status: body.status });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error }, failure.status);
    }
    return helpJson({ ok: true, status: body.status });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
}
