import { randomUUID } from "node:crypto";
import { draftContent } from "@/lib/caregiver-draft-content";
import { caregiverDraftSession, cleanupDraftMedia, DRAFT_BUCKET, draftMediaPath, getCaregiverDraft, sourceImages } from "@/lib/caregiver-drafts-server";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { materializeCmsLesson, readCmsBody, validateCmsLesson, type CmsLesson } from "@/lib/explore-cms";
import { LESSON_MEDIA_BYTES, normalizeLessonImage } from "@/lib/explore-media-server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request, context: Context) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Access denied." }, 403);
  try {
    const access = await caregiverDraftSession();
    if (!access) return json({ error: "Caregiver approval required." }, 403);
    const { id } = await context.params;
    const current = await getCaregiverDraft(access.session, access.owner, id);
    if (!current) return json({ error: "Draft not found." }, 404);
    const url = new URL(request.url);
    const uploading = url.searchParams.has("step");
    const body = uploading ? null : await readCmsBody(request);
    const revision = uploading ? Number(url.searchParams.get("revision")) : body?.revision;
    if (revision !== current.revision) return json({ error: "This draft changed. Reopen it before continuing." }, 409);
    const db = createPrivilegedSupabaseClient();
    let content: CmsLesson | null = null;
    let upload: string | undefined;
    if (uploading) {
      const rawStep = url.searchParams.get("step")!;
      const index = Number(rawStep);
      const mime = request.headers.get("content-type") ?? "";
      if (!/^[0-9]$/.test(rawStep) || !current.content.guide.steps[index]
        || !["image/png", "image/jpeg", "image/webp"].includes(mime) || !request.body) {
        return json({ error: "Choose a PNG, JPEG or WebP for an existing step." }, 400);
      }
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.length;
          if (length > LESSON_MEDIA_BYTES) {
            await reader.cancel();
            return json({ error: "Choose an image up to 5 MiB." }, 413);
          }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      const image = await normalizeLessonImage(Buffer.concat(chunks), mime).catch(() => null);
      if (!image) return json({ error: "This image could not be opened." }, 400);
      upload = `${randomUUID()}.webp`;
      const path = draftMediaPath(access.owner, id, upload);
      const stored = await db.storage.from(DRAFT_BUCKET).upload(path, image.data, { contentType: "image/webp", upsert: false });
      if (stored.error) throw stored.error;
      content = structuredClone(current.content);
      content.guide.steps[index].media = {
        key: upload, width: image.width, height: image.height, alt: "Instructional illustration",
        attribution: "Caregiver supplied", reviewed: false,
      };
    } else if (body?.action === "save" || body?.action === "preview") {
      try { content = draftContent(body.lesson, current.content); }
      catch { return json({ error: "Check the text, steps and illustrations." }, 400); }
      if (body.action === "preview") {
        const allowed = await sourceImages(db, current).catch(() => new Set<string>());
        const missing = content.guide.steps.flatMap((step, index) => {
          if (!step.media || current.owned_media.includes(step.media.key) || allowed.has(step.media.key)) return [];
          delete step.media;
          return [index + 1];
        });
        const checked = validateCmsLesson(content);
        if (!checked.lesson) return json({ error: "Complete the lesson before previewing.", details: checked.errors }, 400);
        return json({ preview: materializeCmsLesson(checked.lesson), missing });
      }
    } else if (body?.action !== "delete") {
      return json({ error: "Choose a draft action." }, 400);
    }
    const result = await db.rpc("write_explore_caregiver_draft", {
      p_owner: access.owner, p_id: id, p_revision: revision, p_content: content,
      ...(upload ? { p_upload: upload } : {}),
    });
    if (!result.data && !result.error && upload) await db.storage.from(DRAFT_BUCKET).remove([draftMediaPath(access.owner, id, upload)]);
    if (result.error) throw result.error;
    if (!result.data) return json({ error: "This draft changed. Reopen it before continuing." }, 409);
    await cleanupDraftMedia(db, access.owner, id).catch(() => {});
    return json({ revision: result.data, lesson: content });
  } catch {
    return json({ error: "Could not complete the draft action. Reopen it before trying again." }, 503);
  }
}
