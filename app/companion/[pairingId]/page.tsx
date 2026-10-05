import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isOwnCompanion } from "@/lib/companion-pairing-session";
import CompanionPinForm from "./pin-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Care Companion",
  description: "Connect to Care Companion with the PIN your family provided.",
  robots: { index: false, follow: false },
};

export default async function CompanionPage({ params }: { params: Promise<{ pairingId: string }> }) {
  const { pairingId } = await params;
  let paired = false;
  try {
    paired = await isOwnCompanion(pairingId, await createServerSupabaseClient());
  } catch { /* An unavailable check reveals no target information. */ }

  return (
    <main className="flex flex-1 items-center justify-center bg-stone-50 px-5 py-12 text-stone-900">
      <section className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm" aria-labelledby="companion-heading">
        <p className="mb-6 text-lg font-semibold">Care Companion</p>
        {paired ? (
          <>
            <h1 id="companion-heading" className="text-3xl font-semibold leading-tight">Care Companion is ready</h1>
            <p className="mt-5 text-xl leading-relaxed text-stone-600">You’re connected.</p>
          </>
        ) : <CompanionPinForm pairingId={pairingId} />}
      </section>
    </main>
  );
}
