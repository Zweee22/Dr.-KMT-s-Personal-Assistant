import { notFound } from "next/navigation";
import Link from "next/link";
import { Notice, Strip } from "@/app/ui/portal/kit";
import { ArrowLeft, TopicArt, topicSlug } from "@/app/ui/portal/line-art";
import { caregiverDraftSession, getCaregiverDraft } from "@/lib/caregiver-drafts-server";
import { draftIdPattern } from "@/lib/caregiver-draft-content";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { materializeCmsLesson } from "@/lib/explore-cms";
import { privateEditionColumns, privateEditionLesson, type PrivateEdition } from "@/lib/explore-private";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import CourseFrame from "../../course-frame";
import PublishedCourse from "./published-course";

export default async function PublishedCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const access = await caregiverDraftSession();
  if (!access || !draftIdPattern.test(courseId)) notFound();
  const db = createPrivilegedSupabaseClient();
  const { data, error } = await db.from("explore_private_editions").select(privateEditionColumns)
    .eq("owner_id", access.owner).eq("course_id", courseId).in("state", ["active", "archived"]).order("version", { ascending: false });
  if (error) throw error;
  if (!data.length) notFound();
  const editions = (data as PrivateEdition[]).map(edition => {
    const lesson = privateEditionLesson(edition, true);
    return { id: edition.id, version: edition.version, language: edition.language, archived: edition.state === "archived", eligible: !!privateEditionLesson(edition),
      title: (edition.content as { guide: { title: string } }).guide.title, preview: lesson ? materializeCmsLesson(lesson) : null };
  });
  const [profiles, shares, draft, publicRow] = await Promise.all([
    access.session.from("profiles").select("id,name,preferred_name,language").eq("caregiver_id", access.owner),
    db.from("explore_recommendations").select("id,profile_id,private_edition_id").eq("shared_by", access.owner)
      .in("private_edition_id", editions.map(edition => edition.id)),
    getCaregiverDraft(access.session, access.owner, courseId),
    db.from("explore_caregiver_public_editions").select("edition_id").eq("course_id", courseId).eq("owner_id", access.owner)
      .is("withdrawn_at", null).maybeSingle(),
  ]);
  if (profiles.error || shares.error) return <CourseFrame><Notice tone="error" title="Could not load household access." /></CourseFrame>;
  const recipients = profiles.data.map(person => {
    const share = shares.data.find(row => row.profile_id === person.id);
    return { id: person.id as string, name: person.preferred_name || person.name || "Household member",
      language: exploreLanguage(person.language), grant: share?.id ?? null, editionId: share?.private_edition_id ?? null };
  });
  const latest = data[0] as PrivateEdition;
  const topic = (latest.content as { topic?: string }).topic ?? "";
  const steps = (latest.content as { guide?: { steps?: unknown[] } }).guide?.steps?.length ?? 0;
  return <CourseFrame>
    <div className="pt-stack">
      <Link href="/courses" className="pt-back"><ArrowLeft />My courses</Link>
      <section className="pt-lesson-hero is-snapshot" aria-labelledby="course-title">
        <div className="pt-pic" data-topic={topicSlug(topic)}><TopicArt topic={topic} /></div>
        <div className="pt-stack is-tight">
          <h1 className="pt-h1" id="course-title" lang={editions[0].language}>{editions[0].title}</h1>
          {steps > 0 && <p className="pt-meta">{steps} checkpoints · {editions[0].language === "my" ? "Burmese" : "English"}</p>}
          {steps > 0 && <Strip total={steps} />}
        </div>
      </section>
    </div>
    <PublishedCourse courseId={courseId} editions={editions} recipients={recipients} hasDraft={!!draft}
      publicEdition={publicRow.data?.edition_id ?? null} />
  </CourseFrame>;
}
