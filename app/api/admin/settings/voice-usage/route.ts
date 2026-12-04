import { resolveExploreAdmin } from "@/lib/explore-admin";
import { VOICE_PRICES_CHECKED } from "@/lib/lesson-voice";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** This month's lesson-voice spend for the admin settings card. */
export async function GET() {
  const admin = await resolveExploreAdmin();
  if (!admin) return json({ error: "Administrator access required." }, 403);
  try {
    const { data, error } = await createPrivilegedSupabaseClient().rpc("lesson_voice_month_summary");
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) return json({ error: "Spend is not available." }, 503);
    // PostgREST may return numeric/bigint columns as strings.
    return json({
      clips: Number(row.clips), minutes: Math.round(Number(row.seconds) / 6) / 10,
      estCostUsd: Number(row.est_cost_usd), plays: Number(row.plays), pricesChecked: VOICE_PRICES_CHECKED,
    });
  } catch {
    return json({ error: "Spend is not available." }, 503);
  }
}
