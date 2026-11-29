import { Center } from "@astryxdesign/core/Center";
import { VStack } from "@astryxdesign/core/VStack";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import CaregiverHeader from "@/app/ui/caregiver-header";

export default async function CourseFrame({ children }: { children: React.ReactNode }) {
  const administrator = await resolveExploreAdmin();
  return <Center axis="horizontal">
    <VStack width="100%" maxWidth={960} padding={4} gap={5}>
      <CaregiverHeader active="courses" administrator={!!administrator} />
      <VStack as="main" gap={5}>{children}</VStack>
    </VStack>
  </Center>;
}
