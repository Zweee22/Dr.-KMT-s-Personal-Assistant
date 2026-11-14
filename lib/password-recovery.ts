import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Self-service password recovery for permanent (email) accounts.
 *
 * Mirrors the administrator reset in app/api/admin/users/route.ts: the email
 * link may only return to the configured trusted origin, and the request uses
 * an isolated public-key implicit-flow client so no session, cookie or PKCE
 * verifier is created on the server. Changing a password never changes the
 * caregiver approval status.
 */
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

export const RECOVERY_SENT_MESSAGE =
  "If an account exists for that email, we have sent a password reset link. Check your inbox and spam folder. The link works once.";

export function trustedRecoveryOrigin(): string | null {
  const configured = process.env.ADMIN_PASSWORD_RESET_ORIGIN;
  if (!configured) return null;
  try {
    const origin = new URL(configured);
    if (origin.origin !== configured) return null;
    if (origin.protocol === "https:") return configured;
    if (
      process.env.NODE_ENV === "development" &&
      origin.protocol === "http:" &&
      LOCAL_HOSTS.includes(origin.hostname)
    ) {
      return configured;
    }
  } catch {
    /* Invalid configuration fails closed. */
  }
  return null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeRecoveryEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

/** Returns whether Supabase accepted the request. Callers must not reveal the result. */
export async function requestPasswordRecovery(email: string, origin: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  const recovery = createClient(url, key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await recovery.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/reset-password`,
  });
  if (error) {
    // Sanitized operational signal only: never log the email address or link.
    console.warn("password-recovery: request rejected", { status: error.status ?? null, code: error.code ?? null });
    return false;
  }
  return true;
}
