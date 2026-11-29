import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import { caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { signInHref } from "@/lib/session-draft";
import CourseFrame from "../course-frame";
import LessonCreation from "./lesson-creation";

export const dynamic = "force-dynamic";

export default async function CreateLessonPage() {
  const access = await caregiverDraftSession();
  if (!access) return <EntryPage><VStack gap={3}>
    <Heading level={1}>Caregiver access</Heading>
    <Text>An approved caregiver account is required to create a lesson.</Text>
    <Button href={signInHref("/courses/create")} label="Sign in" />
  </VStack></EntryPage>;
  const profiles = await access.session.from("profiles").select("id,name,preferred_name").eq("caregiver_id", access.owner);
  return <CourseFrame>
    <Heading level={1}>Create a lesson</Heading>
    <LessonCreation people={(profiles.data ?? []).map(person => ({
      value: person.id, label: person.preferred_name || person.name || "Household member",
    }))} />
  </CourseFrame>;
}
