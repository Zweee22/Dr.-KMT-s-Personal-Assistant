import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import DashboardClient from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  const caregiverId = data?.claims?.sub;

  if (error || typeof caregiverId !== "string") {
    redirect("/");
  }

  return <DashboardClient caregiverId={caregiverId} />;
}
