import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { redeemCompanion } from "@/lib/companion-redemption";
import { createCompanionPairingSession, isOwnCompanion } from "@/lib/companion-pairing-session";

type RouteContext = { params: Promise<{ pairingId: string }> };
const MAX_BODY_BYTES = 1024;

async function readPin(request: NextRequest): Promise<unknown> {
  // No origin/IP trust beyond this same-origin browser POST boundary.
  if (!isSameOriginCompanionRequest(request)
      || request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json"
      || !request.body) return undefined;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) { await reader.cancel(); return undefined; }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return body && typeof body === "object" && !Array.isArray(body) && "pin" in body ? body.pin : undefined;
  } catch {
    return undefined;
  } finally { reader.releaseLock(); }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { pairingId } = await context.params;
  let pairingSession: ReturnType<typeof createCompanionPairingSession> | undefined;
  const result = await redeemCompanion({ pairingId, pin: await readPin(request) }, async () => {
    // Even constructing the cookie/Auth client is deferred until PIN precheck.
    pairingSession = createCompanionPairingSession(request);
    return pairingSession.resolveSession();
  });
  let response = new NextResponse(result.body, { status: result.status, headers: result.headers });

  if (!result.ok && pairingSession?.createdUserId) {
    try {
      // Reconcile an ambiguous RPC response before deciding to discard a new
      // identity. Never recover success for a different pairing target.
      if (await isOwnCompanion(pairingId, pairingSession.session)) {
        response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
      } else {
        await pairingSession.discardNewIdentity();
      }
    } catch {
      // If reconciliation failed, clean up only this request's newly created
      // identity; deletion also clears its possible mapping via the existing FK.
      try { await pairingSession.discardNewIdentity(); } catch { /* No raw Auth errors exposed or logged. */ }
      response = NextResponse.json({ error: "Pairing is temporarily unavailable. Please try again." }, {
        status: 503, headers: { "Cache-Control": "no-store" },
      });
    }
  }
  if (response.ok || pairingSession?.verifiedExistingSession) pairingSession?.applyCookies(response);
  return response;
}
