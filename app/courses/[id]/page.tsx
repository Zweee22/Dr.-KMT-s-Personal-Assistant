import { notFound } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { caregiverDraftSession, getCaregiverDraft, sourceImages } from "@/lib/caregiver-drafts-server";
import { cmsVisualOptions } from "@/lib/explore-cms";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { signInHref } from "@/lib/session-draft";
import EntryPage from "@/app/ui/entry-page";
import { VStack } from "@astryxdesign/core/VStack";
import CourseFrame from "../course-frame";
import DraftEditor from "./draft-editor";

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await caregiverDraftSession();
  if (!access) return <EntryPage><VStack gap={3}>
    <Heading level={1}>Caregiver access</Heading>
    <Text>An approved caregiver account is required to open drafts.</Text>
    <Button href={signInHref(`/courses/${encodeURIComponent(id)}`)} label="Sign in" />
  </VStack></EntryPage>;
  const draft = await getCaregiverDraft(access.session, access.owner, id);
  if (!draft) notFound();
  const db = createPrivilegedSupabaseClient();
  const [allowed, origin] = await Promise.all([
    sourceImages(db, draft).catch(() => new Set<string>()),
    db.rpc("explore_draft_started_with_ai", { p_owner: access.owner, p_id: draft.id }),
  ]);
  const missingImages = draft.content.guide.steps.flatMap(step =>
    step.media && !draft.owned_media.includes(step.media.key) && !allowed.has(step.media.key) ? [step.media.key] : []);
  return <CourseFrame>
    <DraftEditor initial={draft.content} initialRevision={draft.revision} visuals={cmsVisualOptions()}
      missingImages={missingImages} sourceTitle={draft.source_title} sourceVersion={draft.source_version} aiGenerated={!origin.error && origin.data === true} />
  </CourseFrame>;
}
