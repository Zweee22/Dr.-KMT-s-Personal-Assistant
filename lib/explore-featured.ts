import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { approvedPublishedLesson, selectPublishedLesson } from './explore-published';
import { curatedLessons } from './explore-curated';

/** One lesson shown on the parent Home screen. `task` is the exact request that starts that lesson (an alias). */
export type FeaturedLesson = { id: string; title: string; task: string; steps: number };

// Built-in lessons start from the request the Explore screen already suggests (verified to route to them).
const builtInTasks: Record<string, string> = { 'google-maps-directions': 'How do I use Google Maps?', 'google-translate-text': 'How do I use Google Translate?' };

/**
 * The newest published lessons (Explore CMS), up to `limit`, for the Home screen. A lesson is shown only if a parent could
 * open it right now: valid, media reviewed, not past its review date, and with a matching request (alias) to start it.
 * When fewer than `limit` are published, the built-in lessons fill the rest (English only). Never throws; returns [] if unavailable.
 */
export async function featuredLessons(language: 'en' | 'my', supabase: SupabaseClient, limit = 3): Promise<FeaturedLesson[]> {
  const found: FeaturedLesson[] = [];
  try {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await supabase.from('explore_lesson_editions').select('lesson_id,language,version,content,published_at')
      .eq('language', language).order('published_at', { ascending: false }).order('version', { ascending: false }).limit(100).abortSignal(AbortSignal.timeout(3000));
    if (!rows.error) {
      const seen = new Set<string>();
      for (const row of rows.data ?? []) {
        if (found.length >= limit) break;
        if (seen.has(row.lesson_id)) continue; // newest edition of each lesson only
        seen.add(row.lesson_id);
        const lesson = approvedPublishedLesson(row, today);
        const task = lesson?.aliases[0];
        if (!lesson || !task || lesson.language !== language) continue;
        found.push({ id: lesson.id, title: lesson.guide.title, task, steps: lesson.guide.steps.length });
      }
    }
  } catch { /* the built-in lessons below still show */ }
  if (language === 'en') {
    const today = new Date().toISOString().slice(0, 10);
    for (const lesson of curatedLessons) {
      if (found.length >= limit) break;
      const task = builtInTasks[lesson.id];
      if (found.some(entry => entry.id === lesson.id) || lesson.reviewedOn > today || lesson.reviewDue < today || !task) continue;
      const override = await selectPublishedLesson({ task, device: 'unknown', country: '', clarification: '' }, language, supabase);
      if (override && found.some(entry => entry.id === override.provenance.id)) continue;
      found.push(override
        ? { id: override.provenance.id, title: override.guide.title, task, steps: override.guide.steps.length }
        : { id: lesson.id, title: lesson.guide.title, task, steps: lesson.guide.steps.length });
    }
  }
  return found;
}
