import Link from 'next/link';
import { resolveExploreAdmin } from '@/lib/explore-admin';
import { getAppSettings } from '@/lib/app-settings';

export const dynamic = 'force-dynamic';

type Count = number | null;

async function pendingApprovals(supabase: NonNullable<Awaited<ReturnType<typeof resolveExploreAdmin>>>['supabase']): Promise<Count> {
  try {
    const result = await supabase.rpc('admin_list_caregivers', { p_page: 0, p_status: 'pending' });
    return result.error ? null : (result.data ?? []).length;
  } catch { return null; }
}

async function draftLessons(supabase: NonNullable<Awaited<ReturnType<typeof resolveExploreAdmin>>>['supabase']): Promise<Count> {
  try {
    const result = await supabase.from('explore_lesson_drafts').select('lesson_id', { count: 'exact', head: true });
    return result.error ? null : result.count ?? 0;
  } catch { return null; }
}

const show = (count: Count, cap = 20) => count === null ? '—' : count > cap ? `${cap}+` : String(count);

export default async function AdministrationPage() {
  const admin = await resolveExploreAdmin();
  if (!admin) return null; // The layout explains that administrator access is required.
  const [settings, pending, drafts] = await Promise.all([getAppSettings(), pendingApprovals(admin.supabase), draftLessons(admin.supabase)]);
  const features = Object.values(settings.features);
  const featuresOn = features.filter(Boolean).length;

  return (
    <>
      <header className="admin-page-header">
        <div>
          <h1>Overview</h1>
          <p>Status of Care Companion at a glance.</p>
        </div>
      </header>

      <section className="admin-stats" aria-label="Status">
        <Link className="admin-card admin-stat" href="/admin/users">
          <span className="admin-stat-label">Pending approvals</span>
          <span className="admin-stat-value">{show(pending)}</span>
          <span className="admin-stat-detail">{pending ? 'Caregivers waiting for review' : 'Nothing waiting'}</span>
        </Link>
        <Link className="admin-card admin-stat" href="/admin/explore/drafts">
          <span className="admin-stat-label">Lesson drafts</span>
          <span className="admin-stat-value">{show(drafts, 999)}</span>
          <span className="admin-stat-detail">Unpublished Explore lessons</span>
        </Link>
        <Link className="admin-card admin-stat" href="/admin/settings">
          <span className="admin-stat-label">Features on</span>
          <span className="admin-stat-value">{featuresOn}/{features.length}</span>
          <span className="admin-stat-detail">{featuresOn === features.length ? 'Everything available' : 'Some features are switched off'}</span>
        </Link>
        <Link className="admin-card admin-stat" href="/admin/settings">
          <span className="admin-stat-label">Notice banner</span>
          <span className="admin-stat-value">{settings.notice.enabled ? 'On' : 'Off'}</span>
          <span className="admin-stat-detail">{settings.notice.enabled ? `Shown to ${settings.notice.audience === 'all' ? 'everyone' : settings.notice.audience}` : 'No message shown'}</span>
        </Link>
        <Link className="admin-card admin-stat" href="/admin/settings">
          <span className="admin-stat-label">Chat model</span>
          <span className="admin-stat-value" style={{ fontSize: '1.35rem' }}>{settings.ai.chat.model}</span>
          <span className="admin-stat-detail">Replies up to {settings.ai.chat.maxOutputTokens} tokens</span>
        </Link>
        <Link className="admin-card admin-stat" href="/admin/settings">
          <span className="admin-stat-label">Daily AI limit</span>
          <span className="admin-stat-value">{settings.limits.dailyAiMessagesPerProfile}</span>
          <span className="admin-stat-detail">Messages per parent per day</span>
        </Link>
      </section>

      <nav className="admin-sections" aria-label="Administration sections">
        <Link className="admin-card admin-section-link" href="/admin/explore">
          <strong>Explore Lessons</strong>
          <span>Create, review and publish step-by-step lessons.</span>
        </Link>
        <Link className="admin-card admin-section-link" href="/admin/users">
          <strong>User Management</strong>
          <span>Approve, suspend or reactivate caregiver accounts.</span>
        </Link>
        <Link className="admin-card admin-section-link" href="/admin/settings">
          <strong>Settings</strong>
          <span>Feature switches, AI models, usage limits and AI instructions.</span>
        </Link>
      </nav>
    </>
  );
}
