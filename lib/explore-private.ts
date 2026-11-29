import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { approvedPublishedLesson } from "./explore-published";
import { validSavedId } from "./explore-saved-server";

export const PRIVATE_EDITION_BUCKET = "explore-private-edition-media";
export const privateEditionColumns = "id,course_id,owner_id,language,version,content,state,created_at,draft_revision";
export type PrivateEdition = {
  id: string; course_id: string; owner_id: string; language: "en" | "my"; version: number;
  content: unknown; state: "staging" | "active" | "archived" | "failed"; created_at: string; draft_revision: number;
};

export async function privateEdition(db: SupabaseClient, id: string, owner?: string) {
  if (!validSavedId(id)) return null;
  let query = db.from("explore_private_editions").select(privateEditionColumns).eq("id", id);
  if (owner) query = query.eq("owner_id", owner);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data as PrivateEdition | null;
}

export function privateEditionLesson(edition: PrivateEdition, ownerPreview = false) {
  return approvedPublishedLesson({ ...edition, lesson_id: edition.course_id }, ownerPreview ? "0000-01-01" : undefined);
}

export async function resolvePrivateGrant(db: SupabaseClient, profile: string, grant: string, language: string) {
  if (!validSavedId(grant)) return null;
  const { data, error } = await db.rpc("private_explore_grant", { p_profile: profile, p_grant: grant });
  if (error) throw error;
  const edition = typeof data === "string" && await privateEdition(db, data);
  if (!edition || edition.state !== "active" || edition.language !== language) return null;
  const lesson = privateEditionLesson(edition);
  return lesson ? { edition, lesson } : null;
}
