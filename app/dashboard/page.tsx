import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isApprovedCaregiver } from "@/lib/caregiver-approval";
import DashboardClient from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  const caregiverId = data.user?.id;

  if (error || typeof caregiverId !== "string" || data.user?.is_anonymous !== false) {
    redirect("/");
  }

  if (!(await isApprovedCaregiver(supabase))) {
    return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl font-bold">Caregiver approval required</h1><p className="mt-4">Your account is awaiting study approval, or approval could not be verified. Please contact the study administrator and try again after approval.</p></main>;
  }

  return <DashboardClient caregiverId={caregiverId} />;
}
