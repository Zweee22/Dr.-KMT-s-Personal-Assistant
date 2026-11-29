import { randomUUID } from "node:crypto";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { readCmsBody } from "@/lib/explore-cms";
import { isAuthoringTopic } from "@/lib/explore-authoring-input";
import { newCmsLesson } from "@/lib/explore-cms-editor";
import { adaptationSource, caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { draftContent } from "@/lib/caregiver-draft-content";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return Response.json({ error: "Access denied." }, { status: 403 });
  try {
    const access = await caregiverDraftSession();
    if (!access) return Response.json({ error: "Caregiver approval required." }, { status: 403 });
    const body = await readCmsBody(request);
    if (!body || (body.action !== "create" && body.action !== "adapt")) {
      return Response.json({ error: "Choose how to start your draft." }, { status: 400 });
    }
    const id = `draft-${randomUUID()}`;
    const blank = newCmsLesson(id);
    if (body.action === "create") {
      if (isAuthoringTopic(body.topic)) blank.topic = body.topic;
      if (body.language === "en" || body.language === "my") blank.language = body.language;
    }
    const db = createPrivilegedSupabaseClient();
    const args = { p_owner: access.owner, p_id: id, p_revision: 0, p_content: blank };
    let provenance = {};
    if (body.action === "adapt") {
      if (typeof body.lessonId !== "string" || typeof body.language !== "string" || !Number.isSafeInteger(body.version) || body.version < 1) {
        return Response.json({ error: "Choose a published lesson to adapt." }, { status: 400 });
      }
      const source = await adaptationSource(db, body.language, body.lessonId, body.version);
      if (!source) return Response.json({ error: "This edition is no longer available to adapt." }, { status: 409 });
      args.p_content = draftContent(source, { ...source, id, reviewDue: blank.reviewDue });
      provenance = { p_source_id: source.id, p_source_language: source.language, p_source_version: body.version, p_source_title: source.guide.title };
    }
    const result = await db.rpc("write_explore_caregiver_draft", { ...args, ...provenance });
    if (result.error) throw result.error;
    if (!result.data) return Response.json({ error: "Could not create the draft. Refresh and try again." }, { status: 409 });
    return Response.json({ id }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not create the draft." }, { status: 503 });
  }
}
