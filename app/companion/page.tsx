import { redirect } from "next/navigation";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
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
  return <EntryPage large>
    <VStack gap={5}>
      <VStack gap={2} hAlign="center">
        <Heading level={1}>Connect</Heading>
        <Text color="secondary" justify="center">Paste the pairing link your family member gave you, then enter your PIN.</Text>
      </VStack>
      <OpenPairingLink />
      <Banner status="info" title="If you cannot connect, ask your family member to help you." collapsible={false} />
      <InstallInstructions />
    </VStack>
  </EntryPage>;
}
