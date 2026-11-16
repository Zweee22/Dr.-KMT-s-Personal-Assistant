import { measure, withServerTiming } from "@/lib/server-timing";
import { createCompanionDisplayImage } from "@/lib/companion-image-server";
import { IMAGE_PAYLOAD_BYTES } from "@/lib/companion-image-limits";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { loadCompanionReferencePhoto } from "@/lib/companion-reference-photo";
import { getAppSettings, featureDisabledResponse } from "@/lib/app-settings";

export const runtime = "nodejs";
const unavailable = () => Response.json({ error: "Photo unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });

/** A display-sized copy of one of the parent's own photos that is ticked "Use in lessons". */
export const GET = withServerTiming(async function GET(_request: Request, context: { params: Promise<{ photoId: string }> }) {
  if (!(await getAppSettings()).features.lessonPhotos) return featureDisabledResponse();
  try {
    const { photoId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(photoId)) return unavailable();
    const access = await measure("auth", resolveCompanionAccess());
    if (!access.ok || access.mode !== "end-user") return unavailable();
    const person = await measure("db", access.supabase.from("profiles").select("lesson_photos").eq("id", access.profile.id).maybeSingle());
    if (person.error || person.data?.lesson_photos !== true) return unavailable();
    const allowed = await measure("db", access.supabase.from("reference_photos").select("id")
      .eq("id", photoId).eq("user_id", access.profile.id).eq("use_in_lessons", true).maybeSingle());
    if (allowed.error || !allowed.data) return unavailable();
    const photo = await measure("storage", loadCompanionReferencePhoto(access.supabase, access.profile.id, photoId));
    if (!photo) return unavailable();
    const payload = { photo: { dataUrl: await measure("image", createCompanionDisplayImage(photo.bytes, photo.mime)), name: photo.name.slice(0, 200) } };
    if (Buffer.byteLength(JSON.stringify(payload)) > IMAGE_PAYLOAD_BYTES) return unavailable();
    return Response.json(payload, { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return unavailable();
  }
});
