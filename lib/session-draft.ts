/**
 * Keep what someone typed when their session ends (or the page reloads): saved in this tab's
 * sessionStorage only (never sent anywhere), restored after sign-in, cleared once used.
 */
const PREFIX = "care-companion-draft:";
export function saveDraft(key: string, value: string): void {
  try { if (value.trim()) sessionStorage.setItem(PREFIX + key, value.slice(0, 8000)); else sessionStorage.removeItem(PREFIX + key); } catch { /* storage unavailable */ }
}
export function readDraft(key: string): string {
  try { return sessionStorage.getItem(PREFIX + key) ?? ""; } catch { return ""; }
}
export function clearDraft(key: string): void {
  try { sessionStorage.removeItem(PREFIX + key); } catch { /* storage unavailable */ }
}
/** Only same-site paths may be a return target (no open redirects). */
export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return fallback;
  return value.slice(0, 512);
}
export function signInHref(nextPath: string): string {
  return `/login?next=${encodeURIComponent(safeNextPath(nextPath))}`;
}
