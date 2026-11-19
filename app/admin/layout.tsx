import Link from 'next/link';
import { resolveExploreAdmin } from '@/lib/explore-admin';
import AdminNav from './admin-nav';
import '@/app/assistant/parent-chat.css';
import './explore/lesson-cms.css';
import './admin.css';

export default async function AdministrationLayout({ children }: { children: React.ReactNode }) {
  const admin = await resolveExploreAdmin();
  if (!admin) {
    return (
      <div className="administration-shell light-app-shell">
        <main className="lesson-cms">
          <h1>Administrator access required</h1>
          <p>This area is only for Care Companion administrators. If you are a caregiver, your own pages are on the dashboard. If you think you should have access, sign in with your administrator account.</p>
          <p className="cms-row-actions"><Link href="/dashboard" className="cc-btn cc-btn-primary">Go to my dashboard</Link> <Link href="/?next=%2Fadmin" className="cc-btn">Sign in as administrator</Link></p>
        </main>
      </div>
    );
  }
  return (
    <div className="administration-shell light-app-shell admin-shell">
      <AdminNav email={admin.user?.email ?? ''} />
      <div className="admin-main">
        <main className="lesson-cms admin-content">{children}</main>
      </div>
    </div>
  );
}
