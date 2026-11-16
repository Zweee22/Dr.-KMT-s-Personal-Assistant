import { resolveExploreAdmin } from "@/lib/explore-admin";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { invalidateAppSettings } from "@/lib/app-settings";
import { DEFAULT_APP_SETTINGS, resolveStoredSettings, TEXT_LIMITS, validateAppSettings } from "@/lib/app-settings-schema";

const MAX_BODY_BYTES = 64 * 1024;
const HISTORY_SIZE = 30;
const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

type VersionRow = {
  version: number;
  settings?: unknown;
  note: string;
  created_by_email: string | null;
  created_at: string;
  restored_from: number | null;
};

async function readBoundedText(request: Request, limit: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Current settings, recent history and (optionally) one full version for comparison. */
export async function GET(request: Request) {
  const admin = await resolveExploreAdmin();
  if (!admin) return json({ error: "Administrator access required." }, 403);
  const requested = new URL(request.url).searchParams.get("version");
  if (requested !== null && !/^[1-9][0-9]{0,8}$/.test(requested)) return json({ error: "Invalid version." }, 400);
  try {
    const history = await admin.supabase
      .from("app_settings_versions")
      .select("version,note,created_by_email,created_at,restored_from")
      .order("version", { ascending: false })
      .limit(HISTORY_SIZE);
    if (history.error) {
      return json({ installed: false, limitsConfigurable: false, version: 0, settings: DEFAULT_APP_SETTINGS, defaults: DEFAULT_APP_SETTINGS, history: [] });
    }
    const marker = await admin.supabase.rpc("usage_limits_configurable");
    const limitsConfigurable = !marker.error && marker.data === true;
    const rows = (history.data ?? []) as VersionRow[];
    const latest = rows[0]?.version ?? 0;
    const current = latest
      ? await admin.supabase.from("app_settings_versions").select("settings").eq("version", latest).maybeSingle()
      : { data: null, error: null };
    if (current.error) return json({ error: "Settings are unavailable. Please try again." }, 503);
    let compare: { version: number; settings: unknown } | null = null;
    if (requested) {
      const row = await admin.supabase.from("app_settings_versions").select("version,settings").eq("version", Number(requested)).maybeSingle();
      if (row.error) return json({ error: "Settings are unavailable. Please try again." }, 503);
      if (!row.data) return json({ error: "Version not found." }, 404);
      compare = { version: row.data.version, settings: resolveStoredSettings(row.data.settings) };
    }
    return json({
      installed: true,
      limitsConfigurable,
      version: latest,
      settings: current.data ? resolveStoredSettings(current.data.settings) : DEFAULT_APP_SETTINGS,
      defaults: DEFAULT_APP_SETTINGS,
      history: rows.map(row => ({
        version: row.version,
        note: row.note,
        createdBy: row.created_by_email,
        createdAt: row.created_at,
        restoredFrom: row.restored_from,
      })),
      ...(compare ? { compare } : {}),
    });
  } catch {
    return json({ error: "Settings are unavailable. Please try again." }, 503);
  }
}

/** Save a complete settings document as a new version. */
export async function POST(request: Request) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: "Invalid request origin." }, 403);
  const admin = await resolveExploreAdmin();
  if (!admin) return json({ error: "Administrator access required." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: "Use a JSON request." }, 400);
  }
  let body: { settings?: unknown; note?: unknown; expectedVersion?: unknown; restoredFrom?: unknown } | null;
  try {
    const text = await readBoundedText(request, MAX_BODY_BYTES);
    if (text === null) return json({ error: "Request too large." }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid request." }, 400);
  const { settings, note, expectedVersion, restoredFrom } = body;
  if (typeof note !== "string" || !note.trim() || note.length > TEXT_LIMITS.note) {
    return json({ error: `Add a short note (1–${TEXT_LIMITS.note} characters) explaining the change.` }, 400);
  }
  if (!Number.isSafeInteger(expectedVersion) || (expectedVersion as number) < 0) return json({ error: "Invalid version." }, 400);
  if (restoredFrom !== undefined && restoredFrom !== null && (!Number.isSafeInteger(restoredFrom) || (restoredFrom as number) < 1)) {
    return json({ error: "Invalid version." }, 400);
  }
  const validation = validateAppSettings(settings);
  if (!validation.ok) return json({ error: "Some settings are not valid.", errors: validation.errors }, 400);

  try {
    const saved = await admin.supabase.rpc("save_app_settings", {
      p_settings: validation.value,
      p_note: note.trim(),
      p_expected_version: expectedVersion,
      p_restored_from: restoredFrom ?? null,
    });
    if (saved.error) {
      if (saved.error.code === "40001") return json({ error: "Settings were changed by someone else. Reload to see the latest version." }, 409);
      if (saved.error.code === "42501") return json({ error: "Administrator access required." }, 403);
      if (saved.error.code === "22023") return json({ error: "The database rejected these settings." }, 400);
      return json({ error: "Settings storage is not installed or unavailable." }, 503);
    }
    invalidateAppSettings();
    return json({ version: saved.data, message: "Saved. Changes apply across the app within about a minute." });
  } catch {
    return json({ error: "Could not save settings. Please try again." }, 503);
  }
}
