import Link from 'next/link';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import CompanionLogo from '@/app/companion-logo';
import CompanionLogout from '@/app/assistant/companion-logout';
import MedicationHistory from '@/app/medication-history';
import PushTestControl from '../push-test-control';
export const dynamic = 'force-dynamic';
export default async function ParentMedications() {
  const access = await resolveCompanionAccess();
  if (!access.ok || access.mode !== 'end-user') return <main className="min-h-dvh bg-[#f7f1e6] p-6 text-stone-900"><h1 className="text-2xl font-semibold">Medications</h1><p className="mt-4 text-lg">Open your family member’s pairing link to connect. If you cannot connect, ask them to help you.</p><Link href="/companion" className="mt-4 inline-block rounded-xl border p-4">Connect to Care Companion</Link></main>;
  return <main className="min-h-dvh bg-[#f4f7f5] text-gray-900 [color-scheme:light] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-3"><CompanionLogo className="h-12 w-12" /><h1 className="text-xl font-semibold">Medications</h1></div><CompanionLogout />
    </header>
    <div className="mx-auto max-w-2xl p-4"><Link href="/companion" className="mb-4 inline-flex min-h-12 items-center rounded-xl border bg-white px-4 text-lg">← Back to chat</Link><PushTestControl /><MedicationHistory mode="parent" /></div>
  </main>;
}
