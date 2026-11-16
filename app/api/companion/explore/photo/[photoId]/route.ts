import { measure, withServerTiming } from "@/lib/server-timing";
import { createCompanionDisplayWebp } from "@/lib/companion-image-server";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { loadCompanionReferencePhoto } from "@/lib/companion-reference-photo";
import { getAppSettings, featureDisabledResponse } from "@/lib/app-settings";
import { cachedDisplayCopy, clientHasVersion, photoVersionTag, rememberDisplayCopy } from "@/lib/companion-photo-cache";

export const runtime = "nodejs";
const unavailable = () => Response.json({ error: "Photo unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });
// The browser may keep the image but must ask again every time (access is re-checked on each
// request); an unchanged photo then costs a tiny 304 reply instead of the image.
const imageHeaders = (tag: string) => ({ "Cache-Control": "private, no-cache", ETag: tag, "X-Content-Type-Options": "nosniff" });

/** A display-sized WebP of one of the parent's own photos that is ticked "Use in lessons". */
export const GET = withServerTiming(async function GET(request: Request, context: { params: Promise<{ photoId: string }> }) {
  if (!(await getAppSettings()).features.lessonPhotos) return featureDisabledResponse();
  try {
    const { photoId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(photoId)) return unavailable();
    const access = await measure("auth", resolveCompanionAccess());
    if (!access.ok || access.mode !== "end-user") return unavailable();
    const [person, allowed] = await measure("db", Promise.all([
      access.supabase.from("profiles").select("lesson_photos").eq("id", access.profile.id).maybeSingle(),
      access.supabase.from("reference_photos").select("id, storage_path")
        .eq("id", photoId).eq("user_id", access.profile.id).eq("use_in_lessons", true).maybeSingle(),
    ]));
    if (person.error || person.data?.lesson_photos !== true) return unavailable();
    if (allowed.error || !allowed.data || typeof allowed.data.storage_path !== "string") return unavailable();
    const tag = photoVersionTag(photoId, allowed.data.storage_path);
    if (clientHasVersion(request, tag)) return new Response(null, { status: 304, headers: imageHeaders(tag) });
    let image = cachedDisplayCopy(tag);
    if (!image) {
      const photo = await measure("storage", loadCompanionReferencePhoto(access.supabase, access.profile.id, photoId));
      if (!photo) return unavailable();
      image = await measure("image", createCompanionDisplayWebp(photo.bytes, photo.mime, { validated: true }));
      rememberDisplayCopy(photoVersionTag(photoId, photo.storagePath), image);
    }
    return new Response(new Uint8Array(image), { headers: { ...imageHeaders(tag), "Content-Type": "image/webp", "Content-Length": String(image.length) } });
  } catch {
    return unavailable();
  }
});
