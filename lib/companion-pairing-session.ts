import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type NextRequest, type NextResponse } from "next/server";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

/** No profile fields or internal identifiers leave this server-only check. */
export async function isOwnCompanion(pairingId: string, session: SupabaseClient): Promise<boolean> {
  const { data, error } = await session.auth.getUser();
  if (error || !data.user || data.user.is_anonymous !== true) return false;
  const profile = await session.from("profiles").select("id").eq("end_user_auth_id", data.user.id).maybeSingle();
  if (profile.error) throw new Error("Could not check Companion session.");
  if (!profile.data) return false;

  const access = await createPrivilegedSupabaseClient().from("companion_access_codes")
    .select("profile_id").eq("profile_id", profile.data.id).eq("pairing_id", pairingId).maybeSingle();
  if (access.error) throw new Error("Could not check Companion session.");
  return Boolean(access.data);
}

/** Request-specific SSR storage; Auth cookies are staged until the route decides. */
export function createCompanionPairingSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Companion session is unavailable.");
  const hadAuthCookies = request.cookies.getAll().some(cookie =>
    /^sb-.+-auth-token(?:\.[0-9]+)?$/.test(cookie.name) && cookie.value.length > 0);
  const pending = new Map<string, { name: string; value: string; options: CookieOptions }>();
  const session = createServerClient(url, key, {
    cookies: {
      getAll() {
        const values = new Map(request.cookies.getAll().map(cookie => [cookie.name, cookie.value]));
        pending.forEach(cookie => values.set(cookie.name, cookie.value));
        return Array.from(values, ([name, value]) => ({ name, value }));
      },
      setAll(cookies) { cookies.forEach(cookie => pending.set(cookie.name, cookie)); },
    },
  });
  let createdUserId: string | undefined;
  let verifiedExistingSession = false;

  return {
    session,
    // Called exclusively by redeemCompanion after admission AND PIN precheck.
    async resolveSession() {
      const current = await session.auth.getUser();
      if (!current.error && current.data.user) {
        verifiedExistingSession = true;
        // Permanent users are preserved; redeemCompanion rejects them.
        return session;
      }
      // An unverifiable/expired session is not permission to replace it.
      if (hadAuthCookies || (current.error && current.error.name !== "AuthSessionMissingError")) {
        throw new Error("Could not verify Companion session.");
      }
      const result = await session.auth.signInAnonymously();
      if (result.error || !result.data.user || result.data.user.is_anonymous !== true) {
        throw new Error("Could not establish Companion session.");
      }
      createdUserId = result.data.user.id;
      return session;
    },
    get createdUserId() { return createdUserId; },
    applyCookies(response: NextResponse) {
      pending.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    },
    /** Call only after confirmed release; also handles provider sign-out failure. */
    clearAuthCookies(response: NextResponse) {
      const key = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
      const roots = [key, `${key}-code-verifier`, `${key}-user`];
      const names = new Set([
        ...roots,
        ...request.cookies.getAll().map(cookie => cookie.name),
        ...pending.keys(),
      ]);
      for (const name of names) {
        if (roots.some(root => name === root || (name.startsWith(`${root}.`)
            && /^[0-9]+$/.test(name.slice(root.length + 1))))) {
          response.cookies.set(name, "", { path: "/", sameSite: "lax", maxAge: 0, expires: new Date(0) });
        }
      }
    },
    get verifiedExistingSession() { return verifiedExistingSession; },
    async discardNewIdentity() {
      if (!createdUserId) return;
      // This request's new identity only, never an existing browser identity.
      // A failed/ambiguous claim must not leave an unpublished identity behind.
      const { error } = await createPrivilegedSupabaseClient().auth.admin.deleteUser(createdUserId);
      if (error) throw new Error("Could not clean up Companion session.");
    },
  };
}
