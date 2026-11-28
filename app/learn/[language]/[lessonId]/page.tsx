import { notFound } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import PublicLessonViewer from "./public-lesson-viewer";
import { publicCourseIdentity, publicLesson } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function PublicLessonPage({ params }: { params: Promise<{ language: string; lessonId: string }> }) {
  const { language, lessonId } = await params;
  if (!publicCourseIdentity(language, lessonId)) notFound();
  const edition = await publicLesson(createPrivilegedSupabaseClient(), language, lessonId);
  if (!edition) notFound();
  return <EntryPage large><VStack gap={4}>
    <Button href="/learn" variant="ghost" label={language === "my" ? "သင်ခန်းစာများ" : "Browse lessons"} />
    <Heading level={1}>{edition.guide.title}</Heading>
    <PublicLessonViewer key={edition.version} language={language} lessonId={lessonId} lesson={edition.guide} />
  </VStack></EntryPage>;
}
