import "server-only";

import { createHmac } from "node:crypto";

const PIN_PATTERN = /^[0-9]{4,6}$/;

export function isValidCompanionPin(value: unknown): value is string {
  return typeof value === "string" && PIN_PATTERN.test(value);
}

export function createCompanionPinVerifier(pin: string): `\\x${string}` {
  const hmacKey = process.env.COMPANION_ACCESS_CODE_HMAC_KEY;
  if (!hmacKey || Buffer.byteLength(hmacKey, "utf8") < 32) {
    throw new Error("Companion access PIN verification is not configured.");
  }

  const digest = createHmac("sha256", hmacKey).update(pin, "ascii").digest("hex");
  return `\\x${digest}`;
}
