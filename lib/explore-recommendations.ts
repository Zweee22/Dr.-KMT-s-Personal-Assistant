import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { approvedPublishedLesson } from "./explore-published";

export type EditionKey = { lessonId: string; version: number };
type Edition = { lesson_id: string; version: number; language: string; content: unknown };
type Recommendation = { id: string; private_edition_id?: string | null; edition: Edition | null };
const editionColumns = "lesson_id,language,version,content";
const recommendationColumns = `id,private_edition_id,edition:explore_lesson_editions(${editionColumns})`;
// The service grant intentionally excludes the generated title column.
export function recommendationTitle(edition: Edition): string {
  const title = (edition.content as { guide?: { title?: unknown } } | null)?.guide?.title;
  return typeof title === "string" && title.length <= 180 ? title : edition.lesson_id;
}

export function parseEditionKey(value: unknown): EditionKey | null {
  if (!value || typeof value !== "object") return null;
  const { lessonId, version } = value as EditionKey;
  return typeof lessonId === "string" && /^[a-z][a-z0-9-]{0,79}$/.test(lessonId)
    && Number.isInteger(version) && version > 0 && version <= 2147483647 ? { lessonId, version } : null;
}

export async function findCourseEdition(db: SupabaseClient, language: "en" | "my", key: EditionKey) {
  const { data, error } = await db.from("explore_lesson_editions").select(editionColumns)
    .eq("language", language).eq("lesson_id", key.lessonId).eq("version", key.version)
    .abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) throw error;
  return data && approvedPublishedLesson(data);
}

export async function courseLibrary(db: SupabaseClient, language: "en" | "my") {
  const deadline = AbortSignal.timeout(3000);
  const latest = new Set<string>();
  const courses = [];
  for (let offset = 0;; offset += 100) {
    const { data, error } = await db.from("explore_lesson_editions").select(editionColumns)
      .eq("language", language).order("lesson_id").order("version", { ascending: false })
      .range(offset, offset + 99).abortSignal(deadline);
    if (error) throw error;
    for (const row of data ?? []) {
      if (latest.has(row.lesson_id)) continue;
      latest.add(row.lesson_id);
      const lesson = approvedPublishedLesson(row);
      if (lesson) courses.push({ lessonId: lesson.id, version: row.version, title: lesson.guide.title, topic: lesson.topic.replaceAll("-", " ") });
    }
    if (!data || data.length < 100) return courses;
  }
}

export async function listRecommendations(db: SupabaseClient, profileId: string) {
  const recommendations: Recommendation[] = [];
  const deadline = AbortSignal.timeout(3000);
  for (let offset = 0;; offset += 100) {
    const { data, error } = await db.from("explore_recommendations").select(recommendationColumns)
      .eq("profile_id", profileId).order("shared_at", { ascending: false }).order("id")
      .range(offset, offset + 99).abortSignal(deadline);
    if (error) throw error;
    recommendations.push(...(data ?? []) as unknown as Recommendation[]);
    if (!data || data.length < 100) return recommendations;
  }
}

export async function findRecommendation(db: SupabaseClient, profileId: string, language: "en" | "my", id: string) {
  const { data, error } = await db.from("explore_recommendations").select(recommendationColumns)
    .eq("profile_id", profileId).eq("id", id).abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) throw error;
  const edition = (data as unknown as Recommendation | null)?.edition;
  if (edition?.language !== language) return null;
  const lesson = approvedPublishedLesson(edition);
  return lesson && { ...lesson, version: edition.version };
}
