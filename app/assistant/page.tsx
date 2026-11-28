import { redirect } from "next/navigation";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import AssistantClient from "./assistant-client";
import { getAppSettings } from "@/lib/app-settings";
import { toPublicSettings } from "@/lib/app-settings-schema";

type AssistantPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function AssistantPage({ searchParams }: AssistantPageProps) {
  const { profileId } = await searchParams;
  if (typeof profileId !== "string" || !profileId) redirect("/dashboard");

  const access = await resolveCompanionAccess(profileId);
  if (!access.ok) redirect(access.status === 401 ? "/login" : "/dashboard");
  if (access.mode !== "caregiver") redirect("/");
  const profile = access.profile;
  const publicSettings = toPublicSettings(await getAppSettings(), "caregivers");

  return (
    <AssistantClient
      mode="caregiver"
      publicSettings={publicSettings}
      profileId={profile.id}
      profileName={profile.preferred_name || profile.name}
    />
  );
}
