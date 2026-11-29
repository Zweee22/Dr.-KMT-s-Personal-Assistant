import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "./supabase/server";
import { createPrivilegedSupabaseClient } from "./supabase/admin";
import { resolveCourseLibraryCaregiver } from "./caregiver-approval";
import type { CmsLesson } from "./explore-cms";
import { publicLesson, publicCourseIdentity } from "./explore-public";
import { approvedPublishedLesson } from "./explore-published";
import { privateEdition, privateEditionLesson } from "./explore-private";
import { draftIdPattern, draftMediaPattern } from "./caregiver-draft-content";

export const DRAFT_BUCKET = "explore-caregiver-draft-media";
export const draftColumns = "id,revision,content,updated_at,source_id,source_language,source_version,source_title,owned_media,private_base_id";
export type DraftRow = {
  id: string; revision: number; content: CmsLesson; updated_at: string;
  source_id: string | null; source_language: string | null; source_version: number | null;
  source_title: string | null; owned_media: string[]; private_base_id: string | null;
};

export async function caregiverDraftSession() {
  const session = await createServerSupabaseClient();
  const caregiver = await resolveCourseLibraryCaregiver(session);
  return caregiver ? { session, owner: caregiver.id } : null;
}

export async function getCaregiverDraft(session: SupabaseClient, owner: string, id: string) {
  if (!draftIdPattern.test(id)) return null;
  const { data, error } = await session.from("explore_caregiver_drafts").select(draftColumns).eq("id", id).eq("owner_id", owner).maybeSingle();
  if (error) throw error;
  return data as DraftRow | null;
}

export async function adaptationSource(db: SupabaseClient, language: string, id: string, version: number) {
  if (!publicCourseIdentity(language, id)) return null;
  const { data, error } = await db.from("explore_lesson_editions").select("lesson_id,language,version,content")
    .eq("lesson_id", id).eq("language", language).eq("version", version).maybeSingle();
  if (error) throw error;
  const lesson = data && approvedPublishedLesson(data);
  const active = lesson && await publicLesson(db, language, id);
  return active?.version === version ? lesson : null;
}

export async function sourceImages(db: SupabaseClient, draft: DraftRow) {
  if (draft.private_base_id) {
    const edition = await privateEdition(db, draft.private_base_id);
    const lesson = edition?.course_id === draft.id && privateEditionLesson(edition, true);
    return new Set(lesson ? lesson.guide.steps.flatMap(step => step.media ? [step.media.key] : []) : []);
  }
  if (!draft.source_id || !draft.source_language || !draft.source_version) return new Set<string>();
  const edition = await publicLesson(db, draft.source_language, draft.source_id);
  if (edition?.version !== draft.source_version) return new Set<string>();
  return new Set(edition.guide.steps.flatMap(step => step.media?.reviewed ? [step.media.key] : []));
}

export function draftMediaPath(owner: string, id: string, key: string) {
  return `${owner}/${id}/${key}`;
}

export async function cleanupDraftMedia(db: ReturnType<typeof createPrivilegedSupabaseClient>, owner: string, id: string) {
  const { data } = await db.from("explore_caregiver_drafts").select("retired_media").eq("id", id).eq("owner_id", owner).maybeSingle();
  const keys = (data?.retired_media as string[] | undefined)?.filter(key => draftMediaPattern.test(key)) ?? [];
  if (!keys.length) return;
  const removed = await db.storage.from(DRAFT_BUCKET).remove(keys.map(key => draftMediaPath(owner, id, key)));
  if (!removed.error) await db.from("explore_caregiver_drafts").update({ retired_media: [] })
    .eq("id", id).eq("owner_id", owner).eq("retired_media", `{${keys.join(",")}}`);
}
