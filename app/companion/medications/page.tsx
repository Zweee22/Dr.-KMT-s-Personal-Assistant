import Link from 'next/link';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import MedicationHistory from '@/app/medication-history';
import { Brand, PortalPage } from '@/app/ui/portal/kit';
import { ArrowLeft } from '@/app/ui/portal/line-art';
import { getAppSettings } from '@/lib/app-settings';
import { companionUiLanguage } from '@/lib/companion-ui-language';
export const dynamic = 'force-dynamic';
function Frame({ children }: { children: React.ReactNode }) {
  return <PortalPage learner narrow header={<header className="pt-header"><Brand href="/companion" /></header>}><h1 className="pt-sr">Medications</h1>{children}</PortalPage>;
}
export default async function ParentMedications() {
  const access = await resolveCompanionAccess();
  if (access.ok && access.mode === 'end-user' && !(await getAppSettings()).features.medications) {
    return <Frame><p className="pt-text">This section is not available right now.</p><Link href="/companion" className="pt-btn is-primary is-block">Home</Link></Frame>;
  }
  if (!access.ok || access.mode !== 'end-user') return <Frame><p className="pt-text">Open your family member’s pairing link to connect. If you cannot connect, ask them to help you.</p><Link href="/companion" className="pt-btn is-primary is-block">Connect to Care Companion</Link></Frame>;
  return <Frame>
    <Link href="/companion" className="pt-back"><ArrowLeft />{/^(my|burmese|myanmar|မြန်မာ)/i.test(companionUiLanguage(access.profile.language) || "") ? "လေ့လာရန် ပင်မစာမျက်နှာ" : "Back to Home"}</Link>
    <MedicationHistory mode="parent" />
  </Frame>;
}
