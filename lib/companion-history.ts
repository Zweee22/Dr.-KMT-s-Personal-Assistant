import "server-only";
import type { createServerSupabaseClient } from "@/lib/supabase/server";

export const PARENT_HISTORY_PAGE_SIZE = 20;

/** Cursor identity is resolved within the already authorized profile, never authority. */
export async function loadParentHistoryPage(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
  cursor: string | null,
) {
  let query = supabase.from("messages")
    .select("id, role, content, created_at, reference_photo_id")
    .eq("user_id", profileId);
  if (cursor !== null) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cursor)) {
      throw new Error("Invalid history cursor.");
    }
    const anchor = await supabase.from("messages").select("id, role, created_at")
      .eq("user_id", profileId).eq("id", cursor).maybeSingle();
    if (anchor.error || !anchor.data) throw new Error("Unavailable history cursor.");
    const { created_at: time, role, id } = anchor.data;
    // Preserve database microseconds; do not round through JavaScript Date.
    if (!/^[0-9T:.+Z -]+$/.test(time) || !["user", "assistant"].includes(role)) {
      throw new Error("Invalid history boundary.");
    }
    query = query.or(`created_at.lt.${time},and(created_at.eq.${time},role.gt.${role}),and(created_at.eq.${time},role.eq.${role},id.lt.${id})`);
  }
  const { data, error } = await query.order("created_at", { ascending: false })
    .order("role", { ascending: true }).order("id", { ascending: false })
    .limit(PARENT_HISTORY_PAGE_SIZE + 1);
  if (error) throw new Error("Could not load history.");
  const rows = data || [];
  const hasEarlier = rows.length > PARENT_HISTORY_PAGE_SIZE;
  const history = rows.slice(0, PARENT_HISTORY_PAGE_SIZE).reverse();
  return { history, nextCursor: hasEarlier ? history[0]?.id ?? null : null };
}

