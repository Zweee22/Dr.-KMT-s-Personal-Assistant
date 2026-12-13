import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { VStack } from '@astryxdesign/core/VStack';
import AdminPage from '../admin-page';
import CaregiverPublicList from './caregiver-public-list';

export default function ExploreAdminPage() {
 return <AdminPage><VStack gap={5}>
  <Button href="/admin" variant="ghost" label="Administration" icon={<Icon icon="chevronLeft" />} />
  <Heading level={1}>Explore lessons</Heading>
  <List hasDividers edge="flush" header={<Heading level={2} accessibilityLevel={2}>Lesson management</Heading>}>
   <ListItem href="/admin/explore/create" label="Create Lessons" description="Start a new lesson or import one." endContent={<Icon icon="chevronRight" />} />
   <ListItem href="/admin/explore/edit" label="Edit Lessons" description="Review published editions and make a draft from one." endContent={<Icon icon="chevronRight" />} />
   <ListItem href="/admin/explore/drafts" label="Review Drafts" description="Continue, preview or delete unpublished drafts." endContent={<Icon icon="chevronRight" />} />
   <ListItem href="/admin/explore/library" label="Course Library" description="Browse, preview and share published lessons." endContent={<Icon icon="chevronRight" />} />
  </List>
  <CaregiverPublicList />
 </VStack></AdminPage>;
}
