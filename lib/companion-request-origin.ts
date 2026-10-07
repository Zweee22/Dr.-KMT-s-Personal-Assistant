import "server-only";

/** Keep production's canonical URL boundary; compensate only for dev URL normalization. */
export function isSameOriginCompanionRequest(request: Request): boolean {
  const value = request.headers.get("origin");
  if (!value) return false;
  try {
    const origin = new URL(value);
    const target = new URL(request.url);
    // Origin must be one serialized HTTP(S) origin, not null, a URL with a
    // path/credentials, or a list of origins.
    if (!['http:', 'https:'].includes(origin.protocol) || value !== origin.origin) return false;

    if (process.env.NODE_ENV !== "development") return value === target.origin;

    const host = request.headers.get("host");
    const incoming = host ? new URL(`${target.protocol}//${host}`) : target;
    if (host && incoming.host !== host.toLowerCase()) return false;
    const configuredHosts = (process.env.DEV_ALLOWED_ORIGINS ?? "")
      .split(",").map(entry => entry.trim().toLowerCase()).filter(Boolean);
    const allowedHost = ["localhost", "127.0.0.1", "[::1]", ...configuredHosts]
      .includes(incoming.hostname);
    // Host is browser-controlled, rather than a forwarded proxy assertion.
    // Restrict it to explicit dev hosts AND the server's own protocol/port.
    // An allowed hostname never authorizes a different Origin from that Host.
    return allowedHost && incoming.port === target.port && origin.origin === incoming.origin;
  } catch { return false; }
}
