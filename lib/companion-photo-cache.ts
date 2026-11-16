import "server-only";
import { createHash } from "node:crypto";

/**
 * Display copies of private reference photos, kept briefly in this server instance's memory so
 * repeat views skip the Storage download and the resize. Keys are version tags derived from the
 * photo id and its storage path (a replaced image gets a new path, so a new tag). Callers must run
 * every access check BEFORE using a cached copy; the cache only saves work, never grants access.
 */
const MAX_ENTRIES = 40;
const cache = new Map<string, Buffer>();

export function photoVersionTag(photoId: string, storagePath: string): string {
  return `"rp-${createHash("sha256").update(`${photoId}:${storagePath}:display-v2`).digest("base64url").slice(0, 22)}"`;
}
export function cachedDisplayCopy(tag: string): Buffer | undefined {
  const hit = cache.get(tag);
  if (hit) { cache.delete(tag); cache.set(tag, hit); }
  return hit;
}
export function rememberDisplayCopy(tag: string, image: Buffer): void {
  cache.set(tag, image);
  while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
}
/** True when the browser already holds this exact version (If-None-Match). */
export function clientHasVersion(request: Request, tag: string): boolean {
  return (request.headers.get("if-none-match") ?? "").split(",").map(value => value.trim()).includes(tag);
}
