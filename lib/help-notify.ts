import "server-only";
import { after } from "next/server";
import { getAppSettings } from "./app-settings";
import { pushConfig, sendPush, type PushTarget } from "./push";
import { createPrivilegedSupabaseClient } from "./supabase/admin";

export type HelpNotification = { profileId: string; from: "parent" | "caregiver" };

/**
 * Called after a help message is committed. Sends push notifications after the response is
 * sent (next/server `after`), so a slow push service never delays the parent or caregiver.
 * Parent message → owning caregiver's devices; caregiver reply → the parent's devices.
 */
export function notifyHelpMessage(notification: HelpNotification): void {
  after(() => deliverHelpPush(notification));
}

export async function deliverHelpPush({ profileId, from }: HelpNotification): Promise<number> {
  try {
    if (!(await getAppSettings()).features.pushNotifications) return 0;
    const config = pushConfig();
    if (!config) return 0;
    const db = createPrivilegedSupabaseClient();
    const recipient = from === "parent" ? "caregiver" : "parent";
    const targets = await db.rpc("push_targets", { p_profile_id: profileId, p_role: recipient });
    if (targets.error || !Array.isArray(targets.data) || !targets.data.length) return 0;
    let lang: "en" | "my" = "en";
    if (recipient === "parent") {
      const profile = await db.from("profiles").select("language").eq("id", profileId).maybeSingle();
      lang = /^(my|burmese|myanmar|မြန်မာ)/i.test(String(profile.data?.language ?? "")) ? "my" : "en";
    }
    const results = await sendPush(targets.data as PushTarget[], from === "parent" ? "help-request" : "help-reply", config, lang);
    await Promise.all(results.map(result => db.rpc("record_push_result", { p_endpoint: result.endpoint, p_outcome: result.outcome })));
    return results.filter(result => result.outcome === "ok").length;
  } catch {
    console.warn("help-notify: push delivery failed"); // no identifiers or content
    return 0;
  }
}
