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
  return <main className="cc-entry">
    <section className="cc-card cc-entry-card cc-page" aria-labelledby="launch-heading">
      <span className="cc-entry-mark"><CompanionLogo /></span>
      <h1 id="launch-heading" className="cc-entry-title">Connect</h1>
      <p className="mt-4 text-center text-lg leading-relaxed text-muted">Paste the pairing link your family member gave you, then enter your PIN.</p>
      <OpenPairingLink />
      <p className="cc-panel mt-5 text-lg leading-relaxed">If you cannot connect, ask your family member to help you.</p>
      <InstallInstructions />
    </section>
  </main>;
}
