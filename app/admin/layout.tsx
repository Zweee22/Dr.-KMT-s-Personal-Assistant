import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { resolveExploreAdmin } from '@/lib/explore-admin';
import EntryPage from '@/app/ui/entry-page';
import AdminNav from './admin-nav';

export default async function AdministrationLayout({ children }: { children: React.ReactNode }) {
  const admin = await resolveExploreAdmin();
  if (!admin) {
    return (
      <EntryPage>
        <VStack gap={5}>
          <VStack gap={2}>
            <Heading level={1}>Administrator access required</Heading>
            <Text color="secondary">This area is only for Care Companion administrators. If you are a caregiver, your own pages are on the dashboard. If you think you should have access, sign in with your administrator account.</Text>
          </VStack>
          <VStack gap={2}>
            <Button href="/dashboard" variant="primary" size="lg" width="100%" label="Go to my dashboard" />
            <Button href="/login?next=%2Fadmin" size="lg" width="100%" label="Sign in as administrator" />
          </VStack>
        </VStack>
      </EntryPage>
    );
  }
  return (
    <AppShell contentPadding={0} sideNav={<AdminNav email={admin.user?.email ?? ''} />}>
      {children}
    </AppShell>
  );
}
