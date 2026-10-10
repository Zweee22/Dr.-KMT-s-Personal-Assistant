import { redirect } from "next/navigation";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import CompanionLogo from "@/app/companion-logo";
import InstallInstructions from "./install-instructions";
import OpenPairingLink from "./open-pairing-link";

export const dynamic = "force-dynamic";

export default async function CompanionLaunch() {
  const access = await resolveCompanionAccess();
  let destination: string | undefined;
  if (access.ok && access.mode === "end-user") {
    try {
      const row = await createPrivilegedSupabaseClient().from("companion_access_codes")
        .select("pairing_id").eq("profile_id", access.profile.id).maybeSingle();
      const pairingId = row.data?.pairing_id;
      if (!row.error && typeof pairingId === "string" && /^[A-Za-z0-9_-]{43}$/.test(pairingId)) {
        destination = `/companion/${pairingId}`;
      }
    } catch { /* Show non-identifying recovery guidance; never create or remap a session. */ }
  }
  // Keep redirect outside the catch: Next.js uses a thrown redirect signal.
  if (destination) redirect(destination);
  return <main className="flex flex-1 items-center justify-center bg-[#f7f1e6] px-5 py-8 text-stone-900">
    <section className="w-full max-w-md rounded-3xl bg-white p-6" aria-labelledby="launch-heading">
      <CompanionLogo className="mx-auto h-24 w-24" />
      <h1 id="launch-heading" className="mt-3 text-center text-2xl font-semibold">Care Companion</h1>
      <p className="mt-5 text-lg leading-relaxed">To connect, use the pairing link your caregiver gave you. You will need your PIN.</p>
      <OpenPairingLink />
      <p className="mt-4 text-lg leading-relaxed">If you were connected before and cannot reconnect, ask your caregiver to use Change PIN, then help you pair again. Do not log out of Safari after copying an active session to this app unless you intend to disconnect it.</p>
      <InstallInstructions />
    </section>
  </main>;
}
