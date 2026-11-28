import { resolveCompanionAccess } from '@/lib/companion-authorization';
import { resolveExploreAdmin } from '@/lib/explore-admin';
import { exploreLanguage } from '@/lib/explore-approved-server';
import { canOpenPublishedMedia } from '@/lib/explore-published';
import { createPrivilegedSupabaseClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const unavailable = () => Response.json({ error: 'Image unavailable.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  try {
    const { key } = await context.params;
    if (!/^[a-f0-9-]{36}\.webp$/.test(key)) return unavailable();
    const profileId = new URL(request.url).searchParams.get("profileId");
    const access = await resolveCompanionAccess(profileId);
    let db;
    if (access.ok && (access.mode === 'end-user' || (access.mode === 'caregiver' && profileId))) {
      db = createPrivilegedSupabaseClient();
      if (!await canOpenPublishedMedia(key, exploreLanguage(access.profile.language), db)) return unavailable();
    } else {
      const admin = await resolveExploreAdmin();
      if (!admin) return unavailable();
      db = admin.supabase;
    }
    const result = await db.storage.from('explore-lesson-media').download(key);
    if (result.error || !result.data || result.data.size > 5 * 1024 * 1024) return unavailable();
    return new Response(await result.data.arrayBuffer(), {
      headers: {
        'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch { return unavailable(); }
}
