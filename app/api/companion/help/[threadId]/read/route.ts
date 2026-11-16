import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { helpJson, requireHelpParent } from "@/lib/help-access";
import { helpRpcError, isUuid } from "@/lib/help-threads";

export async function POST(request: Request, context: { params: Promise<{ threadId: string }> }) {
  if (!isSameOriginCompanionRequest(request)) return helpJson({ error: "Invalid request origin." }, 403);
  const parent = await requireHelpParent();
  if ("response" in parent) return parent.response;
  const { threadId } = await context.params;
  if (!isUuid(threadId)) return helpJson({ error: "Invalid conversation." }, 400);
  try {
    const result = await createPrivilegedSupabaseClient().rpc("mark_help_read", { p_thread_id: threadId, p_auth_user_id: parent.userId });
    if (result.error) {
      const failure = helpRpcError(result.error.code);
      return helpJson({ error: failure.error }, failure.status);
    }
    return helpJson({ ok: true });
  } catch {
    return helpJson({ error: "Messages are unavailable right now." }, 503);
  }
}
