import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import AdminPage from './admin-page';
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

  const stats: { label: string; value: string; detail: string; href: string }[] = [
    { label: 'Pending approvals', value: show(pending), detail: pending ? 'Caregivers waiting for review' : 'Nothing waiting', href: '/admin/users' },
    { label: 'Lesson drafts', value: show(drafts, 999), detail: 'Unpublished Explore lessons', href: '/admin/explore/drafts' },
    { label: 'Features on', value: `${featuresOn}/${features.length}`, detail: featuresOn === features.length ? 'Everything available' : 'Some features are switched off', href: '/admin/settings' },
    { label: 'Notice banner', value: settings.notice.enabled ? 'On' : 'Off', detail: settings.notice.enabled ? `Shown to ${settings.notice.audience === 'all' ? 'everyone' : settings.notice.audience}` : 'No message shown', href: '/admin/settings' },
    { label: 'Chat model', value: settings.ai.chat.model, detail: `Replies up to ${settings.ai.chat.maxOutputTokens} tokens`, href: '/admin/settings' },
    { label: 'Daily AI limit', value: String(settings.limits.dailyAiMessagesPerProfile), detail: 'Messages per parent per day', href: '/admin/settings' },
  ];
  const sections = [
    { title: 'Explore Lessons', detail: 'Create, review and publish step-by-step lessons.', href: '/admin/explore' },
    { title: 'User Management', detail: 'Approve, suspend or reactivate caregiver accounts.', href: '/admin/users' },
    { title: 'Settings', detail: 'Feature switches, AI models, usage limits and AI instructions.', href: '/admin/settings' },
  ];

  return (
    <AdminPage>
      <VStack gap={6}>
        <VStack gap={1}>
          <Heading level={1}>Overview</Heading>
          <Text color="secondary">Status of Care Companion at a glance.</Text>
        </VStack>

        <Grid columns={{ minWidth: 220 }} gap={4}>
          {stats.map(stat => (
            <ClickableCard key={stat.label} href={stat.href} label={`${stat.label}: ${stat.value}. ${stat.detail}`} padding={5}>
              <VStack gap={1}>
                <Text type="supporting" color="secondary">{stat.label}</Text>
                <Heading level={2}>{stat.value}</Heading>
                <Text type="supporting" color="secondary">{stat.detail}</Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>

        <List hasDividers edge="flush" header={<Heading level={2}>Administration sections</Heading>}>
          {sections.map(section => <ListItem key={section.href} href={section.href} label={section.title} description={section.detail} endContent={<Icon icon="chevronRight" />} />)}
        </List>
      </VStack>
    </AdminPage>
  );
}
