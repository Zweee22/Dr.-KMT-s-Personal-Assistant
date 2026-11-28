import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isApprovedCaregiver, caregiverAccessMessage } from "@/lib/caregiver-approval";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import { signInHref } from "@/lib/session-draft";
import CaregiverAccessStatus from "./access-status";
import DashboardClient from "./dashboard-client";
import { getAppSettings } from "@/lib/app-settings";
import { toPublicSettings } from "@/lib/app-settings-schema";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ library?: string }> }) {
  const library = (await searchParams).library === "1";
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  const caregiverId = data.user?.id;

  if (error || typeof caregiverId !== "string" || data.user?.is_anonymous !== false) {
    redirect(signInHref(library ? "/dashboard?library=1" : "/dashboard"));
  }

  // Independent checks run together (each is a database round trip).
  const [approved, administrator, settings] = await Promise.all([isApprovedCaregiver(supabase), resolveExploreAdmin(), getAppSettings()]);
  if (!approved) {
    return <CaregiverAccessStatus message={await caregiverAccessMessage(supabase)} />;
  }

  const { notice, features } = toPublicSettings(settings, "caregivers");
  return <DashboardClient key={library ? "library" : "people"} initialLibrary={library} caregiverId={caregiverId} administrator={!!administrator} notice={notice.enabled ? notice.message : ""} caregiverHelp={features.caregiverHelp} />;
}
