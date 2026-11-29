import { caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { draftMediaPattern } from "@/lib/caregiver-draft-content";
import { PRIVATE_EDITION_BUCKET, privateEdition, privateEditionLesson } from "@/lib/explore-private";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export async function GET(_request: Request, { params }: { params: Promise<{ edition: string; key: string }> }) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  const missing = () => new Response(null, { status: 404, headers });
  try {
    const { edition: id, key } = await params;
    if (!draftMediaPattern.test(key)) return missing();
    const access = await caregiverDraftSession();
    if (!access) return missing();
    const db = createPrivilegedSupabaseClient();
    const edition = await privateEdition(db, id, access.owner);
    if (!edition || !["active", "archived"].includes(edition.state)
      || !privateEditionLesson(edition, true)?.guide.steps.some(step => step.media?.key === key)) return missing();
    const { data, error } = await db.storage.from(PRIVATE_EDITION_BUCKET).download(`${edition.id}/${key}`);
    if (error || !data || data.size < 12 || data.size > 5242880) return missing();
    const magic = Buffer.from(await data.slice(0, 12).arrayBuffer());
    if (magic.toString("ascii", 0, 4) !== "RIFF" || magic.toString("ascii", 8, 12) !== "WEBP") return missing();
    return new Response(data, { headers: { ...headers, "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  } catch { return missing(); }
}
