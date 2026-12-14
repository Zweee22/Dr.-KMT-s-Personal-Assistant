import { publicLesson } from "@/lib/explore-public";
import { PRIVATE_EDITION_BUCKET } from "@/lib/explore-private";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const imageLimit = 5 * 1024 * 1024;
const unavailable = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, context: { params: Promise<{ language: string; lessonId: string; key: string }> }) {
  try {
    const { language, lessonId, key } = await context.params;
    if (!/^[a-f0-9-]{36}\.webp$/.test(key)) return unavailable();
    const db = createPrivilegedSupabaseClient();
    const edition = await publicLesson(db, language, lessonId);
    if (!edition?.guide.steps.some(step => step.media?.key === key && step.media.reviewed)) return unavailable();
    // Caregiver lessons keep images in their pinned edition's folder.
    const { data, error } = edition.editionId
      ? await db.storage.from(PRIVATE_EDITION_BUCKET).download(`${edition.editionId}/${key}`)
      : await db.storage.from("explore-lesson-media").download(key);
    if (error || !data || data.size < 12 || data.size > imageLimit) return unavailable();
    const bytes = Buffer.from(await data.arrayBuffer());
    if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return unavailable();
    return new Response(data, { headers: {
      "Content-Type": "image/webp", "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
    } });
  } catch { return unavailable(); }
}
