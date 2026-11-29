import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { exploreLanguage } from "@/lib/explore-approved-server";
import { resolvePrivateGrant } from "@/lib/explore-private";
import { listRecommendations } from "@/lib/explore-recommendations";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export type PrivateSharedLesson = { grant: string; profileId: string; person: string; courseId: string; title: string; version: number };

export async function privateSharedLessons(session: SupabaseClient, owner: string): Promise<PrivateSharedLesson[]> {
  // Start with the same session-owned profiles as the existing recommendation library.
  const profiles = await session.from("profiles").select("id,name,preferred_name,language").eq("caregiver_id", owner);
  if (profiles.error) throw profiles.error;
  const db = createPrivilegedSupabaseClient();
  const grouped = await Promise.all((profiles.data ?? []).map(async person => {
    const recommendations = await listRecommendations(db, person.id);
    const results = await Promise.all(recommendations.filter(item => item.private_edition_id).map(async ({ id }) => {
      const resolved = await resolvePrivateGrant(db, person.id, id, exploreLanguage(person.language));
      if (!resolved || resolved.edition.owner_id !== owner) return null;
      return { grant: id, profileId: person.id, person: person.preferred_name || person.name || "Household member",
        courseId: resolved.edition.course_id, title: resolved.lesson.guide.title, version: resolved.edition.version };
    }));
    return results.filter(item => item !== null);
  }));
  return grouped.flat();
}
