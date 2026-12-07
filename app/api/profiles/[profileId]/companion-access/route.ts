import { isApprovedCaregiver } from "@/lib/caregiver-approval";
import { createCompanionPinVerifier, isValidCompanionPin } from "@/lib/companion-access-pin";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { PRODUCTION_ORIGIN } from "@/lib/production-origin";

const MAX_PIN_BODY_BYTES = 1024;

type RouteContext = { params: Promise<{ profileId: string }> };

function json(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function authorizeCaregiver(profileId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { response: json({ error: "Sign in is required." }, 401) };

  if (authData.user.is_anonymous !== false || !(await isApprovedCaregiver(supabase))) {
    return { response: json({ error: "Caregiver approval is required." }, 403) };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", profileId)
    .eq("caregiver_id", authData.user.id)
    .maybeSingle();

  if (profileError) return { response: json({ error: "Could not verify profile access." }, 500) };
  if (!profile) return { response: json({ error: "Profile not found." }, 404) };

  return { authorized: true };
}

/** Reads at most `limit` bytes; returns null when the body is larger. */
async function readBoundedText(request: Request, limit: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}

type AuthorizedCaregiver = Awaited<ReturnType<typeof authorizeCaregiver>>;
function isDenied(result: AuthorizedCaregiver): result is { response: Response } {
  return "response" in result;
}

export async function GET(_request: Request, context: RouteContext) {
  const { profileId } = await context.params;
  const authorization = await authorizeCaregiver(profileId);
  if (isDenied(authorization)) return authorization.response;

  try {
    const admin = createPrivilegedSupabaseClient();
    const { data, error } = await admin
      .from("companion_access_codes")
      .select("pairing_id")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (error) return json({ error: "Could not load Companion access status." }, 500);
    // Every Production alias hands out the one public address (slow-tech.net).
    // Preview and local development deliberately retain their current origin.
    const pairingOrigin = process.env.VERCEL_ENV === "production" ? PRODUCTION_ORIGIN : null;
    return json({ hasAccessCode: Boolean(data), pairingId: data?.pairing_id ?? null, pairingOrigin });
  } catch {
    return json({ error: "Could not load Companion access status." }, 500);
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  const { profileId } = await context.params;
  const authorization = await authorizeCaregiver(profileId);
  if (isDenied(authorization)) return authorization.response;

  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: "Use a JSON request." }, 400);
  }
  let body: unknown;
  try {
    const text = await readBoundedText(request, MAX_PIN_BODY_BYTES);
    if (text === null) return json({ error: "Request too large." }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: "Enter a valid PIN and confirmation." }, 400);
  }

  const pin = body && typeof body === "object" && "pin" in body ? body.pin : undefined;
  const confirmation = body && typeof body === "object" && "confirmation" in body ? body.confirmation : undefined;
  if (!isValidCompanionPin(pin)) {
    return json({ error: "PIN must contain 4 to 6 numbers." }, 400);
  }
  if (pin !== confirmation) return json({ error: "PINs do not match." }, 400);

  try {
    const verifier = createCompanionPinVerifier(pin);
    const admin = createPrivilegedSupabaseClient();
    const { error } = await admin.rpc("set_companion_access_pin", {
      p_profile_id: profileId,
      p_code_verifier: verifier,
    });

    if (error) return json({ error: "Could not save Companion access. Please try again." }, 500);
    return json({ ok: true, hasAccessCode: true });
  } catch {
    return json({ error: "Could not save Companion access. Please try again." }, 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  const { profileId } = await context.params;
  const authorization = await authorizeCaregiver(profileId);
  if (isDenied(authorization)) return authorization.response;

  try {
    const admin = createPrivilegedSupabaseClient();
    const { error } = await admin.rpc("revoke_companion_access", {
      p_profile_id: profileId,
    });

    if (error) return json({ error: "Could not revoke Companion access. Please try again." }, 500);
    return json({ ok: true, hasAccessCode: false });
  } catch {
    return json({ error: "Could not revoke Companion access. Please try again." }, 500);
  }
}
