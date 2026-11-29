import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SavedSnapshot } from "./explore-saved";
import { parseSavedSnapshot } from "./explore-saved-server";
import { curatedLessons } from "./explore-curated";
import { approvedPublishedLesson } from "./explore-published";
import { materializeCmsLesson } from "./explore-cms";
import { parseGuide, type GuideContent } from "./explore";
import { savedSourceReferences } from "./explore-sources";
import { resolvePrivateGrant } from "./explore-private";
import { getLearnerCopy } from "./learner-copy";

export function exploreLanguage(language?: string | null): "en" | "my" {
  return getLearnerCopy(language).lang === "my" ? "my" : "en";
}

// Call after profile-scoped retrieval or signature verification. A signature proves origin,
// while current approval comes from the reviewed bundle or the exact accessible CMS edition.
export async function approvedSnapshot(
  raw: unknown, supabase: SupabaseClient, language: "en" | "my", profileId?: string,
): Promise<SavedSnapshot | null> {
  const snapshot = parseSavedSnapshot(raw);
  if (!snapshot?.curated || snapshot.language !== language) return null;
  const { id, version, startingPoint, privateGrant } = snapshot.curated;
  const today = new Date().toISOString().slice(0, 10);
  // The CMS publisher reserves the built-in IDs' first two version numbers.
  const builtIn = curatedLessons.find(lesson => lesson.id === id && lesson.version === version && lesson.language === language);
  let approved: GuideContent;
  if (privateGrant) {
    const resolved = profileId && await resolvePrivateGrant(supabase, profileId, privateGrant, language);
    if (!resolved || resolved.edition.course_id !== id || resolved.edition.version !== version) return null;
    approved = materializeCmsLesson(resolved.lesson);
  } else if (builtIn) {
    if (builtIn.reviewedOn > today || builtIn.reviewDue < today) return null;
    approved = builtIn.guide;
  } else {
    const row = await supabase.from("explore_lesson_editions").select("lesson_id,language,version,content")
      .eq("lesson_id", id).eq("language", language).eq("version", version)
      .abortSignal(AbortSignal.timeout(3000)).maybeSingle();
    if (row.error) throw new Error("Published lesson lookup unavailable");
    if (row.data?.version !== version) return null;
    const lesson = approvedPublishedLesson(row.data, today);
    if (!lesson) return null;
    approved = materializeCmsLesson(lesson);
  }
  if (startingPoint === "app-open") {
    if (approved.steps[0]?.visualIntent !== "open-app") return null;
    approved = { ...approved, steps: approved.steps.slice(1) };
  }

  // Confirm instructional content independently of device-specific illustration eligibility.
  const sourceIds = savedSourceReferences.map(source => source.id);
  const instruction = (guide: GuideContent) => {
    const parsed = parseGuide(guide, sourceIds);
    if (parsed?.kind !== "guide") return null;
    return {
      title: parsed.title,
      notice: parsed.notice,
      steps: parsed.steps.map(step => ({
        heading: step.heading, instruction: step.instruction, checkpoint: step.checkpoint,
        safetyNote: step.safetyNote, sourceIds: step.sourceIds, media: step.media,
      })),
    };
  };
  const expected = instruction(approved);
  return expected && JSON.stringify(instruction(snapshot.guide)) === JSON.stringify(expected) ? snapshot : null;
}
