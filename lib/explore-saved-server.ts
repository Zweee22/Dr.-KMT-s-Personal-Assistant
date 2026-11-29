import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { parseGuide, type ExploreResult, type ExploreDevice } from "./explore";
import { savedSourceReferences } from "./explore-sources";
import { validExploreVisualId } from "./explore-visual-matching";
import { MAX_SNAPSHOT_BYTES, type SavedSnapshot, type CuratedProvenance } from "./explore-saved";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validSavedId = (id: unknown): id is string => typeof id === "string" && uuid.test(id);
function key() {
  const secret = process.env.COMPANION_ACCESS_CODE_HMAC_KEY;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("Saved guides unavailable");
  return createHmac("sha256", secret).update("care-companion/explore-saved/key/v1").digest();
}
function signature(snapshot: SavedSnapshot, profile: string) {
  return createHmac("sha256", key()).update(JSON.stringify(["explore-saved-v1", profile, snapshot])).digest("hex");
}
export function signSavedSnapshot(snapshot: SavedSnapshot, profile: string) { return { snapshot, signature: signature(snapshot, profile) }; }
export function issueSavedGuide(guide: ExploreResult, profile: string, language: "en" | "my", device: ExploreDevice, curated?: CuratedProvenance) {
  const snapshot: SavedSnapshot = { version: 1, ...(curated ? { curated } : {}), id: randomUUID(), language, generatedAt: new Date().toISOString(), device, guide };
  return { snapshot, signature: signature(snapshot, profile) };
}
export function parseSavedSnapshot(value: unknown): SavedSnapshot | null {
  if (!value || typeof value !== "object" || Buffer.byteLength(JSON.stringify(value)) > MAX_SNAPSHOT_BYTES) return null;
  const s = value as SavedSnapshot;
  if (s.curated !== undefined && (!s.curated || typeof s.curated.id !== 'string' || !/^[a-z][a-z0-9-]{0,79}$/.test(s.curated.id)
    || !Number.isSafeInteger(s.curated.version) || s.curated.version < 1 || !['beginning', 'app-open'].includes(s.curated.startingPoint) || (s.curated.privateGrant !== undefined && (!validSavedId(s.curated.privateGrant) || s.curated.startingPoint !== 'beginning')))) return null;
  if (s.version !== 1 || !validSavedId(s.id) || !["en", "my"].includes(s.language)
    || !["unknown", "iphone", "android"].includes(s.device) || typeof s.generatedAt !== "string" || !Number.isFinite(Date.parse(s.generatedAt))
    || !s.guide || !Array.isArray(s.guide.sources) || s.guide.sources.length > 4) return null;
  if (!s.guide.sources.every(source => source && typeof source.checkedAt === "string" && Number.isFinite(Date.parse(source.checkedAt))
    && savedSourceReferences.some(resource => resource.id === source.id && resource.url === source.url && resource.label === source.label))) return null;
  const guide = parseGuide(s.guide, s.guide.sources.map(source => source.id));
  if (!guide || guide.kind !== "guide") return null;
  return { version: 1, ...(s.curated ? { curated: { id: s.curated.id, version: s.curated.version, startingPoint: s.curated.startingPoint, ...(s.curated.privateGrant ? { privateGrant: s.curated.privateGrant } : {}) } } : {}), id: s.id, language: s.language, generatedAt: s.generatedAt, device: s.device,
    guide: { ...guide, sources: s.guide.sources.map(({ id, label, url, checkedAt }) => ({ id, label, url, checkedAt })),
      steps: guide.steps.map((step, index) => ({ ...step, ...(step.popupVisuals ? { popupVisuals: Object.fromEntries((["yes", "no"] as const).map(branch => {
        const tag = step.popupVisuals![branch];
        return [branch, { ...tag, visualId: validExploreVisualId(tag.visualId, tag.action, { application: tag.application, device: s.device, visualIntent: tag.visualIntent, surface: "popup", instruction: branch === "yes" ? step.instruction : step.checkpoint?.noInstruction ?? "" }) }];
      })) as NonNullable<typeof step.popupVisuals> } : {}), visualId: validExploreVisualId(s.guide.steps[index].visualId, step.action ?? "none", { application: step.application ?? "other", device: s.device, visualIntent: step.visualIntent, instruction: `${step.heading} ${step.instruction}` }) })) } };
}
export function verifySavedGuide(value: unknown, profile: string): SavedSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const envelope = value as { snapshot: SavedSnapshot; signature: string };
  if (typeof envelope.signature !== "string" || !/^[a-f0-9]{64}$/.test(envelope.signature)) return null;
  // Authenticate the exact submitted bytes/structure before normalizing or rechecking visuals.
  if (!parseSavedSnapshot(envelope.snapshot)) return null;
  const expected = signature(envelope.snapshot, profile);
  if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(envelope.signature, "hex"))) return null;
  return envelope.snapshot;
}
export async function readSavedBody(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json") || !request.body) return null;
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) { const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength; if (size > MAX_SNAPSHOT_BYTES + 2048) { await reader.cancel(); return null; } chunks.push(value); }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return null; } finally { reader.releaseLock(); }
}
