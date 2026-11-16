import "server-only";
import { createECDH, timingSafeEqual } from "node:crypto";
import webpush from "web-push";

/**
 * Web Push for Stage 2 help notifications.
 * Payloads carry only a notification type — never names or message text — and the service
 * worker maps the type to fixed wording and a fixed same-origin page.
 */
export type PushKind = "help-request" | "help-reply";
export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushOutcome = "ok" | "gone" | "failed";

/** Push services we accept subscriptions from (Apple, Google/Chromium, Mozilla, Microsoft). */
const ALLOWED_PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

export type PushConfig = { publicKey: string; privateKey: string; subject: string };

function base64url(value: unknown, bytes: number): Buffer | null {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === bytes && decoded.toString("base64url") === value ? decoded : null;
}

/** Validated VAPID configuration, or null when push is not configured correctly. */
export function pushConfig(env: Record<string, string | undefined> = process.env): PushConfig | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey = env.VAPID_PRIVATE_KEY, subject = env.VAPID_SUBJECT;
  const pub = base64url(publicKey, 65), priv = base64url(privateKey, 32);
  if (!pub || !priv || pub[0] !== 4 || !/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(subject ?? "")) return null;
  try {
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(priv);
    if (!timingSafeEqual(pub, ecdh.getPublicKey())) return null;
  } catch {
    return null;
  }
  return { publicKey: publicKey!, privateKey: privateKey!, subject: subject! };
}

/** Accepts only a well-formed subscription from an allowed push service. */
export function validateSubscription(value: unknown): PushTarget | null {
  if (!value || typeof value !== "object") return null;
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > 2048) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return null;
    if (!ALLOWED_PUSH_HOSTS.some(pattern => pattern.test(url.hostname))) return null;
  } catch {
    return null;
  }
  const p256dh = base64url(keys?.p256dh, 65), auth = base64url(keys?.auth, 16);
  if (!p256dh || p256dh[0] !== 4 || !auth) return null;
  return { endpoint, p256dh: keys!.p256dh as string, auth: keys!.auth as string };
}

/** Sends one notification per target; returns the outcome per endpoint. Never logs endpoints or keys. */
export async function sendPush(targets: PushTarget[], kind: PushKind, config: PushConfig, lang: "en" | "my" = "en"): Promise<{ endpoint: string; outcome: PushOutcome }[]> {
  // Only the notification type and display language — no names, profile ids or message text.
  const payload = JSON.stringify({ type: kind, lang });
  return Promise.all(targets.map(async target => {
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        { TTL: 60 * 60 * 24, urgency: "normal", topic: kind, timeout: 10_000, vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey } },
      );
      return { endpoint: target.endpoint, outcome: "ok" as const };
    } catch (error) {
      const status = (error as { statusCode?: unknown })?.statusCode;
      return { endpoint: target.endpoint, outcome: status === 404 || status === 410 ? "gone" as const : "failed" as const };
    }
  }));
}
