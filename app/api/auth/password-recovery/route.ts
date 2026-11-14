import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import {
  normalizeRecoveryEmail,
  RECOVERY_SENT_MESSAGE,
  requestPasswordRecovery,
  trustedRecoveryOrigin,
} from "@/lib/password-recovery";

const MAX_BODY_BYTES = 1024;

const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: "Use a JSON request." }, 400);
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return json({ error: "Request too large." }, 413);
  }

  let email: string | null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: "Request too large." }, 413);
    email = normalizeRecoveryEmail((JSON.parse(text) as { email?: unknown } | null)?.email);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (!email) return json({ error: "Enter a valid email address." }, 400);

  const origin = trustedRecoveryOrigin();
  if (!origin) {
    return json({ error: "Password recovery is not available right now. Please contact the administrator." }, 503);
  }

  // The same response is returned whether or not the account exists or the
  // send succeeded, so this endpoint cannot be used to discover accounts.
  try {
    await requestPasswordRecovery(email, origin);
  } catch {
    console.warn("password-recovery: request failed");
  }
  return json({ message: RECOVERY_SENT_MESSAGE });
}
