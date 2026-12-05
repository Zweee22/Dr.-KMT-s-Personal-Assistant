import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isApprovedCaregiver, caregiverAccessMessage } from "@/lib/caregiver-approval";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import { signInHref } from "@/lib/session-draft";
import CaregiverAccessStatus from "./access-status";
import { privateSharedLessons } from "./private-shares";
import DashboardClient from "./dashboard-client";
import { getAppSettings } from "@/lib/app-settings";
import { toPublicSettings } from "@/lib/app-settings-schema";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ library?: string; view?: string; profile?: string }> }) {
  const params = await searchParams;
  const library = params.library === "1";
  const shared = !library && params.view === "shared";
  const profile = typeof params.profile === "string" && params.profile.length <= 80 ? params.profile : undefined;
  const query = new URLSearchParams();
  if (library) query.set("library", "1");
  if (shared) query.set("view", "shared");
  if (profile) query.set("profile", profile);
  const path = `/dashboard${query.size ? `?${query}` : ""}`;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  const caregiverId = data.user?.id;

  if (error || typeof caregiverId !== "string" || data.user?.is_anonymous !== false) {
    redirect(signInHref(path));
  }

  // Independent checks run together (each is a database round trip).
  const [approved, administrator, settings] = await Promise.all([isApprovedCaregiver(supabase), resolveExploreAdmin(), getAppSettings()]);
  if (!approved) {
    return <CaregiverAccessStatus message={await caregiverAccessMessage(supabase)} />;
  }

  const { notice, features, voiceEnabled } = toPublicSettings(settings, "caregivers");
  const privateShares = library ? [] : await privateSharedLessons(supabase, caregiverId).catch(() => null);
  return <DashboardClient key={path} initialLibrary={library} sharedOverview={shared} initialProfileId={profile} privateShares={privateShares} caregiverId={caregiverId} administrator={!!administrator} notice={notice.enabled ? notice.message : ""} caregiverHelp={features.caregiverHelp} voiceEnabled={voiceEnabled} />;
}
