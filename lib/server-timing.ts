import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Server-Timing for slow-path diagnosis (no personal data): routes wrapped with
 * `withServerTiming` report how long each named step took (auth, db, storage, image, ai, sources)
 * plus the total, in the standard `Server-Timing` response header. Browsers show it in DevTools
 * and the timing script reads it. Steps are recorded with `measure()` anywhere inside the handler.
 */
type Entry = { name: string; ms: number };
const store = new AsyncLocalStorage<Entry[]>();
const NAME = /^[a-z][a-z-]{0,23}$/;

export async function measure<T>(name: string, work: PromiseLike<T> | (() => PromiseLike<T>)): Promise<T> {
  const start = performance.now();
  try { return await (typeof work === "function" ? work() : work); }
  finally { store.getStore()?.push({ name, ms: performance.now() - start }); }
}

/** `auth;dur=12.3, db;dur=40.1, total;dur=60.0` — repeated names are summed, unknown names dropped. */
export function serverTimingHeader(entries: Entry[]): string {
  const totals = new Map<string, number>();
  for (const { name, ms } of entries) if (NAME.test(name) && Number.isFinite(ms)) totals.set(name, (totals.get(name) ?? 0) + Math.max(0, ms));
  return [...totals].map(([name, ms]) => `${name};dur=${ms.toFixed(1)}`).join(", ");
}

export function withServerTiming<A extends unknown[], R extends Response | undefined>(handler: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return async (...args: A) => {
    const entries: Entry[] = [];
    const start = performance.now();
    const response = await store.run(entries, () => handler(...args));
    entries.push({ name: "total", ms: performance.now() - start });
    try { response?.headers.set("Server-Timing", serverTimingHeader(entries)); } catch { /* immutable headers (redirects) */ }
    return response;
  };
}
