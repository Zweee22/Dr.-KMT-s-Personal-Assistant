import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { isApprovedCaregiver } from "@/lib/caregiver-approval";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { getAppSettings, featureDisabledResponse } from "@/lib/app-settings";
import { pushConfig, validateSubscription } from "@/lib/push";
import { helpJson } from "@/lib/help-access";
import { readJsonBody } from "@/lib/help-threads";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024;

/** Whether push is available here, and the public VAPID key browsers need to subscribe. */
export async function GET() {
  const settings = await getAppSettings();
  const config = pushConfig();
  if (!settings.features.pushNotifications || !settings.features.caregiverHelp || !config) return helpJson({ enabled: false });
  return helpJson({ enabled: true, publicKey: config.publicKey });
}

/** Resolves who is subscribing: the mapped parent of a profile, or an approved caregiver. */
async function subscriber() {
  const settings = await getAppSettings();
  if (!settings.features.pushNotifications || !settings.features.caregiverHelp || !pushConfig()) return { response: featureDisabledResponse() };
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { response: helpJson({ error: "Please sign in again." }, 401) };
  if (data.user.is_anonymous === true) {
    const access = await resolveCompanionAccess();
    if (!access.ok || access.mode !== "end-user") return { response: helpJson({ error: "Please reconnect to Care Companion." }, 403) };
    return { userId: access.user.id as string, role: "parent" as const, profileId: access.profile.id as string };
  }
  if (data.user.is_anonymous === false && await isApprovedCaregiver(supabase)) return { userId: data.user.id, role: "caregiver" as const, profileId: null };
  return { response: helpJson({ error: "Caregiver approval is required." }, 403) };
}

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return helpJson({ error: "Invalid request origin." }, 403);
  const who = await subscriber();
  if ("response" in who) return who.response;
  const subscription = validateSubscription(await readJsonBody(request, MAX_BYTES));
  if (!subscription) return helpJson({ error: "This browser's notification subscription is not supported." }, 400);
  try {
    const saved = await createPrivilegedSupabaseClient().rpc("save_push_subscription", {
      p_auth_user_id: who.userId, p_role: who.role, p_profile_id: who.profileId,
      p_endpoint: subscription.endpoint, p_p256dh: subscription.p256dh, p_auth: subscription.auth,
    });
    if (saved.error) return helpJson({ error: "Could not turn on notifications. Please try again." }, saved.error.code === "42501" ? 403 : 503);
    return helpJson({ ok: true });
  } catch {
    return helpJson({ error: "Could not turn on notifications. Please try again." }, 503);
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return helpJson({ error: "Invalid request origin." }, 403);
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return helpJson({ error: "Please sign in again." }, 401);
  const body = (await readJsonBody(request, MAX_BYTES)) as { endpoint?: unknown } | undefined;
  if (typeof body?.endpoint !== "string" || body.endpoint.length > 2048) return helpJson({ error: "Invalid request." }, 400);
  try {
    const removed = await createPrivilegedSupabaseClient().rpc("delete_push_subscription", { p_auth_user_id: data.user.id, p_endpoint: body.endpoint });
    if (removed.error) return helpJson({ error: "Could not turn off notifications." }, 503);
    return helpJson({ ok: true });
  } catch {
    return helpJson({ error: "Could not turn off notifications." }, 503);
  }
}
