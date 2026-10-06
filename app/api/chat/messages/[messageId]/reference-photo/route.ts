import { resolveCompanionAccess } from "@/lib/companion-authorization";
import { loadCompanionReferencePhoto } from "@/lib/companion-reference-photo";

function unavailable() {
  return Response.json({ error: "Photo unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, context: { params: Promise<{ messageId: string }> }) {
  try {
    const { messageId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(messageId)) return unavailable();
    const access = await resolveCompanionAccess(new URL(request.url).searchParams.get("profileId"));
    if (!access.ok) return unavailable();
    const { data: message, error } = await access.supabase.from("messages")
      .select("reference_photo_id").eq("id", messageId).eq("user_id", access.profile.id)
      .eq("role", "assistant").maybeSingle();
    if (error || !message?.reference_photo_id) return unavailable();
    // The association is authoritative. Client photo IDs/paths never select an image.
    const photo = await loadCompanionReferencePhoto(access.supabase, access.profile.id, message.reference_photo_id);
    if (!photo) return unavailable();
    return Response.json({ referencePhoto: { dataUrl: photo.dataUrl, name: photo.name } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch { return unavailable(); }
}
