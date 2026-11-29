import type { SaveEnvelope } from "./explore-saved";
export const ACTIVE_GUIDE_KEY = "care-companion:active-explore:v1";
export const ACTIVE_GUIDE_BYTES = 256 * 1024 + 4096;
const MAX_AGE = 8 * 60 * 60 * 1000;
export type ActiveGuideProgress = { scope: string; index: number; finished: boolean; savedId: string | null; historical: boolean; updatedAt: number };
export type ActiveGuide = ActiveGuideProgress & ({ envelope: SaveEnvelope; privateGrant?: never } | { privateGrant: string; envelope?: never });
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function clearActiveGuide() {
  try { window.sessionStorage.removeItem(ACTIVE_GUIDE_KEY); window.sessionStorage.removeItem("care-companion:adaptive-explore:v1"); } catch { /* React state still works without storage. */ }
}
export function readActiveGuide(scope?: string, now = Date.now()): ActiveGuide | null {
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_GUIDE_KEY);
    if (!raw) return null;
    if (!scope || raw.length > ACTIVE_GUIDE_BYTES || new TextEncoder().encode(raw).length > ACTIVE_GUIDE_BYTES) { clearActiveGuide(); return null; }
    const value = JSON.parse(raw) as ActiveGuide;
    if (value.scope !== scope || !/^[a-f0-9]{64}$/.test(scope) || !Number.isFinite(value.updatedAt) || now < value.updatedAt || now - value.updatedAt > MAX_AGE
      || !Number.isInteger(value.index) || value.index < 0 || value.index > 9 || typeof value.finished !== "boolean" || typeof value.historical !== "boolean"
      || (value.privateGrant ? !uuid.test(value.privateGrant) || !!value.envelope || (value.savedId !== null && !uuid.test(value.savedId))
        : !value.envelope?.snapshot || typeof value.envelope.signature !== "string" || !/^[a-f0-9]{64}$/.test(value.envelope.signature)
          || (value.savedId !== null && value.savedId !== value.envelope.snapshot.id))) { clearActiveGuide(); return null; }
    return value;
  } catch { clearActiveGuide(); return null; }
}
export function writeActiveGuide(value: ActiveGuide) {
  try {
    const raw = JSON.stringify(value);
    if (new TextEncoder().encode(raw).length > ACTIVE_GUIDE_BYTES) { clearActiveGuide(); return; }
    window.sessionStorage.setItem(ACTIVE_GUIDE_KEY, raw);
  } catch { clearActiveGuide(); }
}
