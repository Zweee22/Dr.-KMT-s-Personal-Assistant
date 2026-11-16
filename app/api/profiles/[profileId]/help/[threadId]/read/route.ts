import { caregiverThreadGuard } from "@/lib/help-caregiver-thread";
import { helpJson } from "@/lib/help-access";
import { helpRpcError } from "@/lib/help-threads";

export async function POST(request: Request, context: { params: Promise<{ profileId: string; threadId: string }> }) {
  const guard = await caregiverThreadGuard(request, context.params);
  if ("response" in guard) return guard.response;
  try {
    const result = await guard.db.rpc("mark_help_read", { p_thread_id: guard.threadId, p_auth_user_id: guard.userId });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error }, failure.status);
    }
    return helpJson({ ok: true });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
}
