import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import MedicationHistory from '@/app/medication-history';
import ParentPage from '@/app/ui/parent-page';
import { getAppSettings } from '@/lib/app-settings';
import { companionUiLanguage } from '@/lib/companion-ui-language';
export const dynamic = 'force-dynamic';
export default async function ParentMedications() {
  const access = await resolveCompanionAccess();
  if (access.ok && access.mode === 'end-user' && !(await getAppSettings()).features.medications) {
    return <ParentPage title="Medications"><VStack gap={5}><Text>This section is not available right now.</Text><Button href="/companion" size="lg" width="100%" label="Home" /></VStack></ParentPage>;
  }
  if (!access.ok || access.mode !== 'end-user') return <ParentPage title="Medications"><VStack gap={5}><Text>Open your family member’s pairing link to connect. If you cannot connect, ask them to help you.</Text><Button href="/companion" size="lg" width="100%" label="Connect to Care Companion" /></VStack></ParentPage>;
  return <ParentPage title="Medications">
    <VStack gap={5}>
      <Button href="/companion" variant="ghost" size="lg" label={/^(my|burmese|myanmar|မြန်မာ)/i.test(companionUiLanguage(access.profile.language) || "") ? "← လေ့လာရန် ပင်မစာမျက်နှာ" : "← Go to Learning Home"} />
      <MedicationHistory mode="parent" />
    </VStack>
  </ParentPage>;
}
