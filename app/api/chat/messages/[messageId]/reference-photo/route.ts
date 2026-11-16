import { measure, withServerTiming } from "@/lib/server-timing";
import { createCompanionDisplayWebp } from "@/lib/companion-image-server";
import { cachedDisplayCopy, photoVersionTag, rememberDisplayCopy } from "@/lib/companion-photo-cache";
import { IMAGE_PAYLOAD_BYTES } from "@/lib/companion-image-limits";
import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { loadCompanionReferencePhoto } from "@/lib/companion-reference-photo";

function unavailable() {
  return Response.json({ error: "Photo unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export const GET = withServerTiming(async function GET(request: Request, context: { params: Promise<{ messageId: string }> }) {
  try {
    const { messageId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(messageId)) return unavailable();
    const access = await measure("auth", resolveCompanionAccess(new URL(request.url).searchParams.get("profileId")));
    if (!access.ok) return unavailable();
    const { data: message, error } = await access.supabase.from("messages")
      .select("reference_photo_id").eq("id", messageId).eq("user_id", access.profile.id)
      .eq("role", "assistant").maybeSingle();
    if (error || !message?.reference_photo_id) return unavailable();
    // The association is authoritative. Client photo IDs/paths never select an image.
    const { data: row, error: rowError } = await access.supabase.from("reference_photos")
      .select("name, storage_path").eq("id", message.reference_photo_id).eq("user_id", access.profile.id).maybeSingle();
    if (rowError || !row || typeof row.storage_path !== "string") return unavailable();
    let image = cachedDisplayCopy(photoVersionTag(message.reference_photo_id, row.storage_path));
    let name = String(row.name ?? "");
    if (!image) {
      const photo = await measure("storage", loadCompanionReferencePhoto(access.supabase, access.profile.id, message.reference_photo_id));
      if (!photo) return unavailable();
      image = await measure("image", createCompanionDisplayWebp(photo.bytes, photo.mime, { validated: true }));
      rememberDisplayCopy(photoVersionTag(message.reference_photo_id, photo.storagePath), image);
      name = photo.name;
    }
    const payload = { referencePhoto: { dataUrl: `data:image/webp;base64,${image.toString("base64")}`, name: name.slice(0, 1024) } };
    if (Buffer.byteLength(JSON.stringify(payload)) > IMAGE_PAYLOAD_BYTES) return unavailable();
    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch { return unavailable(); }
});
