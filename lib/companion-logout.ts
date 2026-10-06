import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { createCompanionPairingSession } from "@/lib/companion-pairing-session";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

function failure(status = 503) {
  return NextResponse.json({ error: "Could not log out. Please try again." }, {
    status, headers: { "Cache-Control": "no-store" },
  });
}

export async function logoutCompanion(request: NextRequest) {
  try {
    // Use only the existing session; never call the pairing resolver or signup.
    const cookies = createCompanionPairingSession(request);
    const session = cookies.session;
    const { data, error } = await session.auth.getUser();
    if (error || !data.user || data.user.is_anonymous !== true) return failure(400);
    const uid = data.user.id;
    const currentMapping = () => session.from("profiles").select("id")
      .eq("end_user_auth_id", uid).maybeSingle();
    const mapped = await currentMapping();
    if (mapped.error || !mapped.data) {
      const response = failure(mapped.error ? 503 : 400);
      cookies.applyCookies(response);
      return response;
    }

    const released = await createPrivilegedSupabaseClient().rpc("release_companion_access", {
      p_end_user_auth_id: uid,
    });
    if (released.error || released.data !== true) {
      // An ambiguous RPC response may follow a committed release. Only a
      // successful authoritative read proving our mapping absent permits cleanup.
      const remaining = await currentMapping();
      if (remaining.error || remaining.data) {
        const response = failure();
        cookies.applyCookies(response); // Preserve legitimate session refreshes.
        return response;
      }
    }

    // Mapping is gone before local sign-out. Remote revocation can fail without
    // authorizing further Companion requests; cookie expiration is independent.
    try { await session.auth.signOut({ scope: "local" }); }
    catch { /* Never expose provider errors or leave staged tokens published. */ }
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    cookies.clearAuthCookies(response);
    return response;
  } catch { return failure(); }
}
