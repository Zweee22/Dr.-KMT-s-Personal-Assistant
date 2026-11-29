import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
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
  const [profiles, shares, draft] = await Promise.all([
    access.session.from("profiles").select("id,name,preferred_name,language").eq("caregiver_id", access.owner),
    db.from("explore_recommendations").select("id,profile_id,private_edition_id").eq("shared_by", access.owner)
      .in("private_edition_id", editions.map(edition => edition.id)),
    getCaregiverDraft(access.session, access.owner, courseId),
  ]);
  if (profiles.error || shares.error) return <CourseFrame section="mine"><Text role="alert">Could not load household access.</Text></CourseFrame>;
  const recipients = profiles.data.map(person => {
    const share = shares.data.find(row => row.profile_id === person.id);
    return { id: person.id as string, name: person.preferred_name || person.name || "Household member",
      language: exploreLanguage(person.language), grant: share?.id ?? null, editionId: share?.private_edition_id ?? null };
  });
  return <CourseFrame section="mine">
    <Heading level={1}>{editions[0].title}</Heading>
    <PublishedCourse courseId={courseId} editions={editions} recipients={recipients} hasDraft={!!draft} />
  </CourseFrame>;
}
