import type { Metadata } from "next";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import AssistantClient from "@/app/assistant/assistant-client";
import CompanionPinForm from "./pin-form";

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
    return <AssistantClient mode="end-user" profileName={access.profile.preferred_name || access.profile.name || "there"} />;
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-stone-50 px-5 py-12 text-stone-900">
      <section className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm" aria-labelledby="companion-heading">
        <p className="mb-6 text-lg font-semibold">Care Companion</p>
        <CompanionPinForm pairingId={pairingId} />
      </section>
    </main>
  );
}
