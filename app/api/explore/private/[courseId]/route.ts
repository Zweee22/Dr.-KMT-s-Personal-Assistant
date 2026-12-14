import { randomUUID } from "node:crypto";
import { caregiverDraftSession, DRAFT_BUCKET, draftMediaPath, getCaregiverDraft } from "@/lib/caregiver-drafts-server";
import { draftIdPattern } from "@/lib/caregiver-draft-content";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { readCmsBody, validateCmsLesson } from "@/lib/explore-cms";
import { PRIVATE_EDITION_BUCKET, privateEdition, privateEditionLesson, type PrivateEdition } from "@/lib/explore-private";
import { validSavedId } from "@/lib/explore-saved-server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Access denied." }, 403);
  try {
    const access = await caregiverDraftSession();
    if (!access) return json({ error: "Caregiver approval required." }, 403);
    const { courseId } = await params;
    const body = await readCmsBody(request);
    if (!body || !draftIdPattern.test(courseId)) return json({ error: "Course not found." }, 404);
    const db = createPrivilegedSupabaseClient();
    const manage = async (action: string, args: object) => {
      const result = await db.rpc("manage_explore_private_edition", { p_owner: access.owner, p_action: action, p_course: courseId, ...args });
      if (result.error) throw result.error;
      return result.data;
    };
    if (body.action === "public" || body.action === "unpublic") {
      if (!validSavedId(body.edition)) return json({ error: "Choose a course action." }, 400);
      const result = await db.rpc("set_caregiver_public_edition", {
        p_owner: access.owner, p_course: courseId, p_edition: body.edition, p_public: body.action === "public" });
      if (result.error) throw result.error;
      if (result.data === true) return json({ ok: true });
      return json({ error: body.action === "public" ? "This edition can’t be made public. Reload and try again." : "Public status changed. Reload and try again." }, 409);
    }
    if (body.action !== "publish") {
      if (!["archive", "share", "withdraw", "revise"].includes(body.action) || !validSavedId(body.edition)) return json({ error: "Choose a course action." }, 400);
      if (body.action === "share") {
        const edition = await privateEdition(db, body.edition, access.owner);
        if (!edition || edition.course_id !== courseId || !privateEditionLesson(edition)) return json({ error: "This edition is unavailable." }, 404);
      }
      const result = await manage(body.action, {
        p_edition: body.edition,
        p_profile: typeof body.profile === "string" ? body.profile : null,
        p_grant: validSavedId(body.grant) ? body.grant : null,
      });
      return result ? json({ ok: true }) : json({ error: "Access or course state changed. Reload and try again." }, 409);
    }
    const draft = await getCaregiverDraft(access.session, access.owner, courseId);
    if (!draft) return json({ error: "Draft not found." }, 404);
    if (body.reviewed !== true || body.revision !== draft.revision) return json({ error: "Review the saved draft before publishing." }, 409);
    await manage("sweep", {});
    const abandoned = await db.from("explore_private_editions").select("id,content").eq("owner_id", access.owner)
      .eq("course_id", courseId).eq("state", "failed").order("version", { ascending: false }).limit(10);
    if (!abandoned.error) {
      const keys = (abandoned.data as Pick<PrivateEdition, "id" | "content">[]).flatMap(row => {
        const { lesson } = validateCmsLesson(row.content);
        return lesson?.guide.steps.flatMap(step => step.media ? [`${row.id}/${step.media.key}`] : []) ?? [];
      });
      if (keys.length) await db.storage.from(PRIVATE_EDITION_BUCKET).remove([...new Set(keys)]);
    }
    const reviewDue = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
    const checked = validateCmsLesson({ ...draft.content, reviewDue });
    if (!checked.lesson) return json({ error: checked.errors.join(" ") }, 400);
    const lesson = checked.lesson;
    const base = draft.private_base_id ? await privateEdition(db, draft.private_base_id, access.owner) : null;
    const copies = new Map<string,{ bucket: string; path: string; key: string }>();
    for (const step of lesson.guide.steps) {
      if (!step.media) continue;
      const sourceKey = step.media.key;
      const owned = draft.owned_media.includes(sourceKey);
      const prior = base && base.course_id === courseId && privateEditionLesson(base, true)?.guide.steps.some(s => s.media?.key === sourceKey);
      if (!owned && !prior) return json({ error: "Replace or remove the original course’s uploaded illustrations before publishing. Their reuse permission cannot be verified." }, 400);
      const copy = copies.get(sourceKey) ?? {
        bucket: owned ? DRAFT_BUCKET : PRIVATE_EDITION_BUCKET,
        path: owned ? draftMediaPath(access.owner, courseId, sourceKey) : `${base!.id}/${sourceKey}`,
        key: `${randomUUID()}.webp`,
      };
      copies.set(sourceKey, copy);
      step.media = { ...step.media, key: copy.key, reviewed: true };
    }
    const id = randomUUID();
    if (!await manage("stage", { p_edition: id, p_revision: draft.revision, p_content: lesson,
      p_provenance: { source: draft.source_id, language: draft.source_language, version: draft.source_version,
        base: draft.private_base_id, illustrations: [...copies].map(([source, copy]) => ({ source, key: copy.key })) } })) {
      return json({ error: "This draft changed, is already published, or has a publication in progress." }, 409);
    }
    try {
      for (const copy of copies.values()) {
        const { data, error } = await db.storage.from(copy.bucket).download(copy.path);
        if (error || !data || data.size < 12 || data.size > 5 * 1024 * 1024) throw Error();
        const header = Buffer.from(await data.slice(0, 12).arrayBuffer());
        if (header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WEBP") throw Error();
        const stored = await db.storage.from(PRIVATE_EDITION_BUCKET).upload(`${id}/${copy.key}`, data, { contentType: "image/webp", upsert: false });
        if (stored.error) throw stored.error;
      }
      if (!await manage("activate", { p_edition: id })) throw Error();
      return json({ id }, 201);
    } catch {
      // A lost activation response must not delete active edition objects.
      const current = await privateEdition(db, id, access.owner);
      if (current?.state === "active") return json({ id }, 201);
      if (current?.state === "failed" || await manage("fail", { p_edition: id })) {
        if (copies.size) await db.storage.from(PRIVATE_EDITION_BUCKET).remove([...copies.values()].map(copy => `${id}/${copy.key}`));
      }
      return json({ error: "Publication did not complete. Check the draft and try again." }, 503);
    }
  } catch { return json({ error: "The course action could not be completed." }, 503); }
}
