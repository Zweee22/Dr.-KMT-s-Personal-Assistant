import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isApprovedCaregiver, caregiverAccessMessage } from "@/lib/caregiver-approval";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import CaregiverAccessStatus from "./access-status";
import DashboardClient from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  const caregiverId = data.user?.id;

  if (error || typeof caregiverId !== "string" || data.user?.is_anonymous !== false) {
    redirect("/");
  }

  if (!(await isApprovedCaregiver(supabase))) {
    return <CaregiverAccessStatus message={await caregiverAccessMessage(supabase)} />;
  }

  const administrator=await resolveExploreAdmin();
  return <DashboardClient caregiverId={caregiverId} administrator={!!administrator} />;
}
