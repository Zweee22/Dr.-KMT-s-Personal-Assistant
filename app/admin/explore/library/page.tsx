import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { VStack } from "@astryxdesign/core/VStack";
import CourseLibrarySection from "@/app/dashboard/course-library-section";
import { getAppSettings } from "@/lib/app-settings";
import AdminPage from "../../admin-page";

export default async function CourseLibraryPage() {
  return <AdminPage><VStack gap={5}>
    <Button href="/admin/explore" variant="ghost" label="Explore Lessons" icon={<Icon icon="chevronLeft" />} />
    <CourseLibrarySection voiceEnabled={(await getAppSettings()).voice.enabled} />
  </VStack></AdminPage>;
}
