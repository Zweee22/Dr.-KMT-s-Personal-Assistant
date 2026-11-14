import { exploreSessionScope } from "@/lib/explore-session-server";
import { createHash } from "node:crypto";
import type { Metadata, Viewport } from "next";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import AssistantClient from "@/app/assistant/assistant-client";
import InstallInstructions from "../install-instructions";
import CompanionPinForm from "./pin-form";
import { getAppSettings } from "@/lib/app-settings";
import { toPublicSettings } from "@/lib/app-settings-schema";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f4f7f5" };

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
    return <AssistantClient publicSettings={publicSettings} key={exploreSessionScope(access.profile.id, access.user.id)} exploreScope={exploreSessionScope(access.profile.id, access.user.id)} learnerProgressId={createHash("sha256").update(`card-game-v1:${access.profile.id}`).digest("hex")} mode="end-user" profileLanguage={access.profile.language} profileName={access.profile.preferred_name || access.profile.name || "there"} />;
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-[#f4f7f5] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] text-stone-900">
      <section className="w-full max-w-md rounded-3xl border border-stone-200 bg-white px-6 py-8 shadow-sm" aria-labelledby="companion-heading">
        <CompanionPinForm pairingId={pairingId} />
        <InstallInstructions />
      </section>
    </main>
  );
}
