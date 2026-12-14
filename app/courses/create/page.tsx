import Link from "next/link";
import { getAppSettings } from "@/lib/app-settings";
import { authoringTopics } from "@/lib/explore-authoring-input";
import { caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { signInHref } from "@/lib/session-draft";
import { PortalGate } from "@/app/ui/portal/kit";
import { ArrowLeft } from "@/app/ui/portal/line-art";
import CourseFrame from "../course-frame";
import LessonCreation from "./lesson-creation";

export const dynamic = "force-dynamic";

export default async function CreateLessonPage() {
  const access = await caregiverDraftSession();
  if (!access) return <PortalGate title="Caregiver access" href={signInHref("/courses/create")}>An approved caregiver account is required to create a lesson.</PortalGate>;
  const [profiles, { lessonAuthoring }] = await Promise.all([
    access.session.from("profiles").select("id,name,preferred_name").eq("caregiver_id", access.owner), getAppSettings(),
  ]);
  const topics = lessonAuthoring.dailyPerCaregiver
    ? authoringTopics.filter(topic => lessonAuthoring.categories[topic.value as keyof typeof lessonAuthoring.categories]) : [];
  return <CourseFrame>
    <div className="pt-stack">
      <Link href="/courses" className="pt-back"><ArrowLeft />My courses</Link>
      <div className="pt-stack is-tight">
        <h1 className="pt-h1">Create a lesson</h1>
        <p className="pt-lede">Each lesson is a short run of Yes/No checkpoints. Choose how you’d like to start.</p>
      </div>
    </div>
    <LessonCreation people={(profiles.data ?? []).map(person => ({
      value: person.id, label: person.preferred_name || person.name || "Household member",
    }))} topics={topics} />
  </CourseFrame>;
}
