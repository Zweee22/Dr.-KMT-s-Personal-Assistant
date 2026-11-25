import { exploreSessionScope } from "@/lib/explore-session-server";
import { createHash } from "node:crypto";
import type { Metadata, Viewport } from "next";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import AssistantClient from "@/app/assistant/assistant-client";
import InstallInstructions from "../install-instructions";
import CompanionPinForm from "./pin-form";
import CaregiverSignedIn from "./caregiver-signed-in";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import { hasPermanentSession } from "@/lib/companion-session-kind";
import { getAppSettings } from "@/lib/app-settings";
import { companionUiLanguage } from "@/lib/companion-ui-language";
import { toPublicSettings } from "@/lib/app-settings-schema";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f1f1f1" };

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Care Companion",
  description: "Connect to Care Companion with the PIN your family provided.",
  robots: { index: false, follow: false },
};

export default async function CompanionPage({ params }: { params: Promise<{ pairingId: string }> }) {
  const { pairingId } = await params;
  const access = await resolveCompanionAccess(null, pairingId);
  if (access.ok && access.mode === "end-user") {
    const publicSettings = toPublicSettings(await getAppSettings(), "parents");
    return <AssistantClient publicSettings={publicSettings} key={exploreSessionScope(access.profile.id, access.user.id)} exploreScope={exploreSessionScope(access.profile.id, access.user.id)} learnerProgressId={createHash("sha256").update(`card-game-v1:${access.profile.id}`).digest("hex")} mode="end-user" profileLanguage={companionUiLanguage(access.profile.language)} profileName={access.profile.preferred_name || access.profile.name || "there"} />;
  }

  // A caregiver login on this browser makes every PIN fail; explain that instead (guidance only).
  const caregiverHere = !access.ok && access.status === 403 && await hasPermanentSession();
  return (
    <EntryPage large>
      {caregiverHere ? <CaregiverSignedIn /> : <VStack gap={5}><CompanionPinForm pairingId={pairingId} /><InstallInstructions /></VStack>}
    </EntryPage>
  );
}
