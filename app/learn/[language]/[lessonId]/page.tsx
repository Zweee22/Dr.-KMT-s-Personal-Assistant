import { notFound } from "next/navigation";
import Link from "next/link";
import DraftStart from "@/app/courses/draft-start";
import CaregiverHeader from "@/app/ui/caregiver-header";
import { PortalPage, PublicHeader, Strip } from "@/app/ui/portal/kit";
import { ArrowLeft, TopicArt, topicSlug } from "@/app/ui/portal/line-art";
import HouseholdShare from "./household-share";
import { resolveCourseLibraryCaregiver } from "@/lib/caregiver-approval";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PublicLessonViewer from "./public-lesson-viewer";
import LessonQr from "./lesson-qr";
import { publicCourseIdentity, publicLesson } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function PublicLessonPage({ params }: { params: Promise<{ language: string; lessonId: string }> }) {
  const { language, lessonId } = await params;
  if (!publicCourseIdentity(language, lessonId)) notFound();
  const edition = await publicLesson(createPrivilegedSupabaseClient(), language, lessonId);
  if (!edition) notFound();
  const caregiver = await resolveCourseLibraryCaregiver(await createServerSupabaseClient()).catch(() => null);
  const burmese = language === "my";
  const topic = edition.topic ?? "";
  const steps = edition.guide.steps?.length ?? 0;
  return <PortalPage narrow header={caregiver ? <CaregiverHeader active="explore" /> : <PublicHeader />}>
    <div className="pt-stack">
      <Link href="/learn" className="pt-back" lang={language}><ArrowLeft />{burmese ? "သင်ခန်းစာများ" : "Browse lessons"}</Link>
      <section className="pt-lesson-hero is-snapshot" aria-labelledby="lesson-title">
        <div className="pt-pic" data-topic={topicSlug(topic)}><TopicArt topic={topic} /></div>
        <div className="pt-stack is-tight">
          <h1 className="pt-h1" id="lesson-title" lang={language}>{edition.guide.title}</h1>
          {steps > 0 && <p className="pt-meta">{steps} checkpoints · {burmese ? "Burmese" : "English"}</p>}
          {edition.author && <p className="pt-meta" lang={language}>{language === "my" ? `${edition.author} ရေးသားသည်` : `By ${edition.author}`}</p>}
          {steps > 0 && <Strip total={steps} />}
        </div>
      </section>
    </div>
    <PublicLessonViewer key={edition.version} language={language} lessonId={lessonId} lesson={edition.guide}>
      <LessonQr path={`/learn/${language}/${lessonId}`} title={edition.guide.title} language={language} lessonId={lessonId} />
      {caregiver && !edition.author && <DraftStart source={{ lessonId, version: edition.version, language }} />}
    </PublicLessonViewer>
    {/* Copy and household share only work with admin editions. */}
    {caregiver && !edition.author && <HouseholdShare key={edition.version} lessonId={lessonId} version={edition.version} language={language} />}
  </PortalPage>;
}
