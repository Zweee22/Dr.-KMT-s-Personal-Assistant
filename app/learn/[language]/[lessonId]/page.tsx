import { notFound } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import DraftStart from "@/app/courses/draft-start";
import HouseholdShare from "./household-share";
import { resolveCourseLibraryCaregiver } from "@/lib/caregiver-approval";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PublicLessonViewer from "./public-lesson-viewer";
import { publicCourseIdentity, publicLesson } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function PublicLessonPage({ params }: { params: Promise<{ language: string; lessonId: string }> }) {
  const { language, lessonId } = await params;
  if (!publicCourseIdentity(language, lessonId)) notFound();
  const edition = await publicLesson(createPrivilegedSupabaseClient(), language, lessonId);
  if (!edition) notFound();
  const caregiver = await resolveCourseLibraryCaregiver(await createServerSupabaseClient()).catch(() => null);
  return <EntryPage large><VStack gap={4}>
    <Button href="/learn" variant="ghost" label={language === "my" ? "သင်ခန်းစာများ" : "Browse lessons"} />
    <Heading level={1}>{edition.guide.title}</Heading>
    {caregiver && <HouseholdShare key={edition.version} lessonId={lessonId} version={edition.version} language={language} />}
    {caregiver && <DraftStart source={{ lessonId, version: edition.version, language }} />}
    <PublicLessonViewer key={edition.version} language={language} lessonId={lessonId} lesson={edition.guide} />
  </VStack></EntryPage>;
}
