import "server-only";
import { resolveCompanionAccess } from "./companion-authorization";
import { isApprovedCaregiver } from "./caregiver-approval";
import { createServerSupabaseClient } from "./supabase/server";
import { getAppSettings, featureDisabledResponse } from "./app-settings";
import { getLearnerCopy } from "./learner-copy";

export const helpJson = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The paired parent (anonymous identity mapped to a profile), when the feature is on. */
export async function requireHelpParent() {
  if (!(await getAppSettings()).features.caregiverHelp) return { response: featureDisabledResponse() };
  const access = await resolveCompanionAccess();
  if (!access.ok || access.mode !== "end-user") return { response: helpJson({ error: "Please reconnect to Care Companion." }, 403) };
  const language: "en" | "my" = getLearnerCopy(access.profile.language).lang === "my" ? "my" : "en";
  return { profileId: access.profile.id as string, userId: access.user.id as string, language };
}

/** An approved, non-anonymous caregiver. With `profileId`, also requires ownership of that profile. */
export async function requireHelpCaregiver(profileId?: string) {
  if (!(await getAppSettings()).features.caregiverHelp) return { response: featureDisabledResponse() };
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { response: helpJson({ error: "Sign in is required." }, 401) };
  if (data.user.is_anonymous !== false || !(await isApprovedCaregiver(supabase))) {
    return { response: helpJson({ error: "Caregiver approval is required." }, 403) };
  }
  const owned = await supabase.from("profiles").select("id").eq("caregiver_id", data.user.id);
  if (owned.error) return { response: helpJson({ error: "Could not verify profile access." }, 503) };
  const profileIds = (owned.data ?? []).map(row => row.id as string);
  if (profileId !== undefined && !profileIds.includes(profileId)) return { response: helpJson({ error: "Profile not found." }, 404) };
  return { userId: data.user.id, profileIds };
}
