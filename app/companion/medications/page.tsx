import Link from 'next/link';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import MedicationHistory from '@/app/medication-history';
import { getAppSettings } from '@/lib/app-settings';
export const dynamic = 'force-dynamic';
export default async function ParentMedications() {
  const access = await resolveCompanionAccess();
  if (access.ok && access.mode === 'end-user' && !(await getAppSettings()).features.medications) {
    return <main className="min-h-dvh bg-[#f4f7f5] p-6 text-stone-900"><h1 className="text-2xl font-semibold">Medications</h1><p className="mt-4 text-lg">This section is not available right now.</p><Link href="/companion" className="mt-6 inline-flex min-h-14 items-center rounded-xl border bg-white px-4 text-lg">← Home</Link></main>;
  }
  if (!access.ok || access.mode !== 'end-user') return <main className="min-h-dvh bg-[#f7f1e6] p-6 text-stone-900"><h1 className="text-2xl font-semibold">Medications</h1><p className="mt-4 text-lg">Open your family member’s pairing link to connect. If you cannot connect, ask them to help you.</p><Link href="/companion" className="mt-4 inline-block rounded-xl border p-4">Connect to Care Companion</Link></main>;
  return <main className="min-h-dvh bg-[#f4f7f5] text-gray-900 [color-scheme:light] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <h1 className="text-xl font-semibold">Medications</h1>
    </header>
    <div className="mx-auto max-w-2xl p-4"><Link href="/companion" className="mb-4 inline-flex min-h-14 items-center rounded-xl border bg-white px-4 text-lg">{/^(my|burmese|myanmar|မြန်မာ)/i.test(access.profile.language || "") ? "← လေ့လာရန် ပင်မစာမျက်နှာ" : "← Go to Learning Home"}</Link><MedicationHistory mode="parent" /></div>
  </main>;
}
