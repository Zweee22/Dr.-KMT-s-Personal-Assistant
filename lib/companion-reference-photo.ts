import "server-only";

import { validateCompanionImage } from "./companion-image-server";
import type { CompanionAccess } from "@/lib/companion-authorization";

/** Used by live tool retrieval and historical attachments; never returns paths. */
export async function loadCompanionReferencePhoto(
  supabase: CompanionAccess["supabase"], profileId: string, photoId: string,
) {
  try {
    const { data: photo, error } = await supabase.from("reference_photos")
      .select("id, user_id, name, description, location, storage_path")
      .eq("id", photoId).eq("user_id", profileId).maybeSingle();
    if (error || !photo || photo.user_id !== profileId
        || typeof photo.storage_path !== "string"
        || !/^[^/]+\/[^/]+$/.test(photo.storage_path)
        || photo.storage_path.split("/")[0] !== profileId) return null;
    const { data: image, error: storageError } = await supabase.storage
      .from("care-companion-reference-photos").download(photo.storage_path);
    if (storageError || !image || image.size > 5 * 1024 * 1024) return null;
    const mime = image.type.toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return null;
    const bytes = Buffer.from(await image.arrayBuffer());
    await validateCompanionImage(bytes, mime);
    return {
      bytes, mime,
      id: photo.id as string,
      name: photo.name as string,
      description: photo.description as string | null,
      location: photo.location as string | null,
      storagePath: photo.storage_path as string,
      /** Base64 of the original is built only when a caller needs it (vision input), not per view. */
      get dataUrl() { return `data:${mime};base64,${bytes.toString("base64")}`; },
    };
  } catch { return null; }
}
