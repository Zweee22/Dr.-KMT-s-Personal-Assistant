import "server-only";
import { createPrivilegedSupabaseClient } from "./supabase/admin";
import { DEFAULT_APP_SETTINGS, resolveStoredSettings, type AppSettings } from "./app-settings-schema";

/** How long each server instance reuses settings before reading them again. */
export const SETTINGS_CACHE_MS = 60_000;

let cached: { value: AppSettings; fetchedAt: number } | null = null;
let inflight: Promise<AppSettings> | null = null;

/**
 * Current runtime settings. Never throws: if storage is missing or unreachable the last
 * good value (or the built-in defaults) is used, so the app keeps working unchanged.
 */
export async function getAppSettings(now: () => number = Date.now): Promise<AppSettings> {
  if (cached && now() - cached.fetchedAt < SETTINGS_CACHE_MS) return cached.value;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await createPrivilegedSupabaseClient().rpc("current_app_settings");
      if (error) throw Object.assign(new Error("settings unavailable"), { code: error.code ?? null });
      const value = data == null ? DEFAULT_APP_SETTINGS : resolveStoredSettings(data);
      cached = { value, fetchedAt: now() };
      return value;
    } catch (error) {
      // Sanitized operational signal only.
      console.warn("app-settings: using fallback", { code: (error as { code?: unknown })?.code ?? null });
      const value = cached?.value ?? DEFAULT_APP_SETTINGS;
      // Retry sooner than a full TTL, but avoid hammering the database on every request.
      cached = { value, fetchedAt: now() - SETTINGS_CACHE_MS + 10_000 };
      return value;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Forget the cached value (called after an administrator saves new settings). */
export function invalidateAppSettings() {
  cached = null;
}

/** Standard response when an administrator has switched a feature off. */
export function featureDisabledResponse(): Response {
  return Response.json(
    { code: "feature_disabled", error: "This feature is currently turned off." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
