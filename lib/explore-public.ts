import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { materializeCmsLesson } from "./explore-cms";
import { approvedPublishedLesson } from "./explore-published";

export type PublicLanguage = "en" | "my";
type Edition = { lesson_id: string; language: string; version: number; content: unknown };
type PublicRow = { lesson_id: string; language: string; version: number; withdrawn_at: string | null; edition: Edition | null };
const columns = "lesson_id,language,version,withdrawn_at,edition:explore_lesson_editions(lesson_id,language,version,content)";
const PAGE_SIZE = 24;

export function publicCourseIdentity(language: string, lessonId: string): language is PublicLanguage {
  return (language === "en" || language === "my") && /^[a-z][a-z0-9-]{0,79}$/.test(lessonId);
}

function eligible(row: PublicRow, language: string, id: string) {
  if (row.withdrawn_at !== null || !row.edition || row.lesson_id !== id || row.language !== language
    || row.edition.lesson_id !== id || row.edition.language !== language || row.edition.version !== row.version) return null;
  return approvedPublishedLesson(row.edition);
}

export async function publicLesson(db: SupabaseClient, language: string, lessonId: string) {
  if (!publicCourseIdentity(language, lessonId)) return null;
  const { data, error } = await db.from("explore_public_editions").select(columns)
    .eq("lesson_id", lessonId).eq("language", language).is("withdrawn_at", null)
    .abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) throw error;
  const row = data as unknown as PublicRow | null;
  const lesson = row && eligible(row, language, lessonId);
  if (!lesson || !row) return null;
  const guide = materializeCmsLesson(lesson);
  return { version: row.version, topic: lesson.topic, guide: {
    ...guide, steps: guide.steps.map(step => ({ ...step, photoKeywords: undefined })),
  } };
}

export async function publicCourses(db: SupabaseClient, search: string, language: string, page: number) {
  const deadline = AbortSignal.timeout(3000);
  const items: { id: string; language: PublicLanguage; title: string; topic: string; steps: number }[] = [];
  const needle = search.trim().slice(0, 120).toLowerCase();
  let skipped = 0;
  for (let offset = 0; ; offset += 100) {
    let query = db.from("explore_public_editions").select(columns).is("withdrawn_at", null);
    if (language === "en" || language === "my") query = query.eq("language", language);
    const { data, error } = await query.order("lesson_id").order("language")
      .range(offset, offset + 99).abortSignal(deadline);
    if (error) throw error;
    const rows = (data ?? []) as unknown as PublicRow[];
    for (const row of rows) {
      if (!publicCourseIdentity(row.language, row.lesson_id)) continue;
      const lesson = eligible(row, row.language, row.lesson_id);
      if (!lesson) continue;
      const topic = lesson.topic.replaceAll("-", " ");
      if (!`${lesson.guide.title} ${topic}`.toLowerCase().includes(needle)) continue;
      if (skipped < page * PAGE_SIZE) { skipped++; continue; }
      if (items.length === PAGE_SIZE) return { items, more: true };
      items.push({ id: row.lesson_id, language: row.language, title: lesson.guide.title, topic, steps: lesson.guide.steps.length });
    }
    if (rows.length < 100) return { items, more: false };
  }
}
