import type { ExploreDevice, ExploreResult } from "./explore";
export const MAX_SNAPSHOT_BYTES = 256 * 1024;
export type CuratedProvenance = { id: string; version: number; startingPoint: 'beginning' | 'app-open'; privateGrant?: string };
export type SavedSnapshot = { version: 1; curated?: CuratedProvenance; id: string; language: "en" | "my"; generatedAt: string; device: ExploreDevice; guide: ExploreResult };
export type SaveEnvelope = { snapshot: SavedSnapshot; signature: string };
export type SavedGuideSummary = { id: string; title: string; language: "en" | "my"; saved_at: string };
