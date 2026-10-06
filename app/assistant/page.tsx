import { redirect } from "next/navigation";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import AssistantClient from "./assistant-client";

type AssistantPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function AssistantPage({ searchParams }: AssistantPageProps) {
  const { profileId } = await searchParams;
  if (typeof profileId !== "string" || !profileId) redirect("/dashboard");

  const access = await resolveCompanionAccess(profileId);
  if (!access.ok) redirect(access.status === 401 ? "/" : "/dashboard");
  if (access.mode !== "caregiver") redirect("/");
  const profile = access.profile;

  return (
    <AssistantClient
      mode="caregiver"
      profileId={profile.id}
      profileName={profile.preferred_name || profile.name}
    />
  );
}
