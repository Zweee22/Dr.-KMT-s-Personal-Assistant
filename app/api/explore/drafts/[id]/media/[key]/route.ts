import { caregiverDraftSession, DRAFT_BUCKET, draftMediaPath, getCaregiverDraft, sourceImages } from "@/lib/caregiver-drafts-server";
import { draftMediaPattern } from "@/lib/caregiver-draft-content";
import { LESSON_MEDIA_BUCKET, LESSON_MEDIA_BYTES } from "@/lib/explore-media-server";
import { PRIVATE_EDITION_BUCKET } from "@/lib/explore-private";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const unavailable = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; key: string }> }) {
  try {
    const { id, key } = await params;
    if (!draftMediaPattern.test(key)) return unavailable();
    const access = await caregiverDraftSession();
    if (!access) return unavailable();
    const draft = await getCaregiverDraft(access.session, access.owner, id);
    if (!draft?.content.guide.steps.some(step => step.media?.key === key)) return unavailable();
    const db = createPrivilegedSupabaseClient();
    const owned = draft.owned_media.includes(key);
    if (!owned && !(await sourceImages(db, draft)).has(key)) return unavailable();
    const { data, error } = await db.storage.from(owned ? DRAFT_BUCKET : draft.private_base_id ? PRIVATE_EDITION_BUCKET : LESSON_MEDIA_BUCKET)
      .download(owned ? draftMediaPath(access.owner, id, key) : draft.private_base_id ? `${draft.private_base_id}/${key}` : key);
    if (error || !data || data.size < 12 || data.size > LESSON_MEDIA_BYTES) return unavailable();
    const header = Buffer.from(await data.slice(0, 12).arrayBuffer());
    if (header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WEBP") return unavailable();
    return new Response(data, { headers: {
      "Content-Type": "image/webp", "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
    } });
  } catch { return unavailable(); }
}
