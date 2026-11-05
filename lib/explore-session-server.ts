import "server-only";
import { createHash } from "node:crypto";
// Non-authorizing opaque scope, stable across token refresh but changed on PIN re-pairing.
export function exploreSessionScope(profileId: string, authUserId: string) {
  return createHash("sha256").update(JSON.stringify(["explore-session-v1", profileId, authUserId])).digest("hex");
}
