import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import AssistantClient from "./assistant-client";

type AssistantPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function AssistantPage({ searchParams }: AssistantPageProps) {
  const { profileId } = await searchParams;
  if (typeof profileId !== "string" || !profileId) redirect("/dashboard");

  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, name, preferred_name")
    .eq("id", profileId)
    .eq("caregiver_id", authData.user.id)
    .maybeSingle();

  if (profileError || !profile) redirect("/dashboard");

  return (
    <AssistantClient
      profileId={profile.id}
      profileName={profile.preferred_name || profile.name}
    />
  );
}
