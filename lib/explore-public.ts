import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { materializeCmsLesson } from "./explore-cms";
import { approvedPublishedLesson } from "./explore-published";
import { privateEditionLesson, type PrivateEdition } from "./explore-private";
import { draftIdPattern } from "./caregiver-draft-content";

export type PublicLanguage = "en" | "my";
type Edition = { lesson_id: string; language: string; version: number; content: unknown };
type PublicRow = { lesson_id: string; language: string; version: number; withdrawn_at: string | null; edition: Edition | null };
type CaregiverRow = { course_id: string; language: string; author_name: string; withdrawn_at: string | null; edition: PrivateEdition | null };
type Lesson = NonNullable<ReturnType<typeof approvedPublishedLesson>>;
const columns = "lesson_id,language,version,withdrawn_at,edition:explore_lesson_editions(lesson_id,language,version,content)";
const caregiverColumns = "course_id,language,author_name,withdrawn_at,edition:explore_private_editions(id,course_id,owner_id,language,version,content,state,created_at,draft_revision)";
const PAGE_SIZE = 24;

export function publicCourseIdentity(language: string, lessonId: string): language is PublicLanguage {
  return (language === "en" || language === "my") && /^[a-z][a-z0-9-]{0,79}$/.test(lessonId);
}

function eligible(row: PublicRow, language: string, id: string) {
  if (row.withdrawn_at !== null || !row.edition || row.lesson_id !== id || row.language !== language
    || row.edition.lesson_id !== id || row.edition.language !== language || row.edition.version !== row.version) return null;
  return approvedPublishedLesson(row.edition);
}

/** Caregiver lessons are public only while their pinned edition is still active and eligible. */
function eligibleCaregiver(row: CaregiverRow, language: string, id: string) {
  const edition = row.edition;
  if (row.withdrawn_at !== null || !edition || row.course_id !== id || row.language !== language
    || edition.course_id !== id || edition.language !== language || edition.state !== "active") return null;
  return privateEditionLesson(edition);
}

const view = (lesson: Lesson) => {
  const guide = materializeCmsLesson(lesson);
  return { ...guide, steps: guide.steps.map(step => ({ ...step, photoKeywords: undefined })) };
};

async function caregiverLesson(db: SupabaseClient, language: string, courseId: string) {
  const { data, error } = await db.from("explore_caregiver_public_editions").select(caregiverColumns)
    .eq("course_id", courseId).eq("language", language).is("withdrawn_at", null)
    .abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) return null; // shortcut: an unmigrated table reads as "not public"; remove once the migration is live everywhere.
  const row = data as unknown as CaregiverRow | null;
  const lesson = row && eligibleCaregiver(row, language, courseId);
  if (!lesson || !row?.edition) return null;
  return { version: row.edition.version, topic: lesson.topic, guide: view(lesson), author: row.author_name, editionId: row.edition.id };
}

export async function publicLesson(db: SupabaseClient, language: string, lessonId: string) {
  if (!publicCourseIdentity(language, lessonId)) return null;
  if (draftIdPattern.test(lessonId)) return caregiverLesson(db, language, lessonId);
  const { data, error } = await db.from("explore_public_editions").select(columns)
    .eq("lesson_id", lessonId).eq("language", language).is("withdrawn_at", null)
    .abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) throw error;
  const row = data as unknown as PublicRow | null;
  const lesson = row && eligible(row, language, lessonId);
  if (!lesson || !row) return null;
  return { version: row.version, topic: lesson.topic, guide: view(lesson) } as {
    version: number; topic: string; guide: ReturnType<typeof view>; author?: string; editionId?: string };
}

type Item = { id: string; language: PublicLanguage; title: string; topic: string; steps: number; author?: string };

/** Admin lessons first (by id), then caregiver lessons (newest first). */
async function* publicItems(db: SupabaseClient, language: string, deadline: AbortSignal): AsyncGenerator<Item> {
  const filtered = language === "en" || language === "my";
  for (let offset = 0; ; offset += 100) {
    let query = db.from("explore_public_editions").select(columns).is("withdrawn_at", null);
    if (filtered) query = query.eq("language", language);
    const { data, error } = await query.order("lesson_id").order("language").range(offset, offset + 99).abortSignal(deadline);
    if (error) throw error;
    const rows = (data ?? []) as unknown as PublicRow[];
    for (const row of rows) {
      if (!publicCourseIdentity(row.language, row.lesson_id)) continue;
      const lesson = eligible(row, row.language, row.lesson_id);
      if (lesson) yield { id: row.lesson_id, language: row.language, title: lesson.guide.title, topic: lesson.topic, steps: lesson.guide.steps.length };
    }
    if (rows.length < 100) break;
  }
  for (let offset = 0; ; offset += 100) {
    let query = db.from("explore_caregiver_public_editions").select(caregiverColumns).is("withdrawn_at", null);
    if (filtered) query = query.eq("language", language);
    const { data, error } = await query.order("published_at", { ascending: false }).range(offset, offset + 99).abortSignal(deadline);
    if (error) return; // shortcut: see caregiverLesson
    const rows = (data ?? []) as unknown as CaregiverRow[];
    for (const row of rows) {
      if (!publicCourseIdentity(row.language, row.course_id)) continue;
      const lesson = eligibleCaregiver(row, row.language, row.course_id);
      if (lesson) yield { id: row.course_id, language: row.language, title: lesson.guide.title, topic: lesson.topic,
        steps: lesson.guide.steps.length, author: row.author_name };
    }
    if (rows.length < 100) return;
  }
}

export async function publicCourses(db: SupabaseClient, search: string, language: string, page: number) {
  const items: Item[] = [];
  const needle = search.trim().slice(0, 120).toLowerCase();
  let skipped = 0;
  for await (const item of publicItems(db, language, AbortSignal.timeout(3000))) {
    if (!`${item.title} ${item.topic.replaceAll("-", " ")}`.toLowerCase().includes(needle)) continue;
    if (skipped < page * PAGE_SIZE) { skipped++; continue; }
    if (items.length === PAGE_SIZE) return { items, more: true };
    items.push({ ...item, topic: item.topic.replaceAll("-", " ") });
  }
  return { items, more: false };
}
