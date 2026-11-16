import "server-only";
import { consequentialKind } from "./explore-reliability";
import type { ExploreRequest, ExploreSource } from "./explore";

type Resource = { id: string; label: string; url: string; topic: "maps" | "wifi" | "payments"; device: "iphone" | "android" | "any"; title: string; markers: string[] };
// Exact URLs only. No model/user URLs, redirects, private hosts, or user query parameters.
// Maps/Wi-Fi reviewed 4 November 2026; FTC general-security excerpt reviewed 6 November 2026.
// Runtime checks are narrower:
// successful HTML retrieval, expected article title and action markers, not step verification.
export const exploreResources: readonly Resource[] = [
  { id: "maps-iphone", label: "Google Maps Help — Directions on iPhone", url: "https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DiOS", topic: "maps", device: "iphone", title: "Get directions", markers: ["iPhone", "destination", "Directions"] },
  { id: "maps-android", label: "Google Maps Help — Directions on Android", url: "https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DAndroid", topic: "maps", device: "android", title: "Get directions", markers: ["Android", "destination", "Directions"] },
  { id: "wifi-iphone", label: "Apple Support — Connect to Wi-Fi", url: "https://support.apple.com/en-us/111107", topic: "wifi", device: "iphone", title: "Connect to Wi-Fi", markers: ["Settings", "network", "password"] },
  { id: "wifi-android", label: "Android Help — Connect to Wi-Fi", url: "https://support.google.com/android/answer/9075847?hl=en", topic: "wifi", device: "android", title: "Connect to Wi-Fi", markers: ["Settings", "network", "Internet"] },
  { id: "payment-safety-ftc", label: "FTC — Online shopping safety (US guidance)", url: "https://consumer.ftc.gov/articles/online-shopping", topic: "payments", device: "any", title: "Learn About Sellers and Products", markers: ["encrypted", "legitimate", "Keep Records"] },
];
// Authoring references only: never added to live AI retrieval candidates.
export const curatedDocumentationSources = [
 { id: 'maps-search-android', label: 'Google Maps Help — Search for places', url: 'https://support.google.com/maps/answer/3092445?hl=en&co=GENIE.Platform%3DAndroid' },
 { id: 'translate-text-iphone', label: 'Google Translate Help — Written text on iPhone', url: 'https://support.google.com/translate/answer/6142478?hl=en&co=GENIE.Platform%3DiOS' },
 { id: 'translate-text-android', label: 'Google Translate Help — Written text on Android', url: 'https://support.google.com/translate/answer/6142478?hl=en&co=GENIE.Platform%3DAndroid' },
] as const;
export const savedSourceReferences = [...exploreResources, ...curatedDocumentationSources];
export type SourceEvidence = ExploreSource & { text: string };
export function sourceCandidates(input: ExploreRequest) {
  const topic = /google\s*maps|ဂူဂဲလ်.*မြေပုံ|ဂူဂယ်.*မြေပုံ/i.test(input.task) ? "maps"
    : /wi[\s-]?fi|ဝိုင်ဖိုင်/i.test(input.task) ? "wifi" : (consequentialKind(input.task) === "payment" && !/\b(?:bill|utility|rent|tax|loan|transfer|remittance|mortgage)\b/i.test(input.task)) ? "payments" : null;
  return exploreResources.filter(item => item.topic === topic && (item.device === "any" || item.device === input.device || input.device === "unknown"));
}
export function articleText(html: string) {
  // Never execute page markup; retain only a bounded plain-text article excerpt.
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  return main.replace(/<(script|style|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g, " ").replace(/\s+/g, " ").trim();
}
// Do not send jurisdiction-specific payment rights or method recommendations
// when only general security is requested. Extract bounded, intact paragraphs
// from the allowlisted article; fail closed if its security passage changes.
export function paymentSecurityExcerpt(text: string): string | null {
  const security = text.match(/Make sure the websites where you enter payment information use encryption[\s\S]*?Scammers know how to encrypt sites, too\./i)?.[0];
  if (!security) return null;
  const sellersStart = text.lastIndexOf('Learn About Sellers and Products');
  const sellersEnd = text.indexOf('Comparison Shopping', sellersStart);
  const recordsStart = text.lastIndexOf('Keep Records');
  const recordsEnd = text.indexOf('Know What Personal Information', recordsStart);
  const sellers = sellersStart >= 0 && sellersEnd > sellersStart ? text.slice(sellersStart, sellersEnd) : '';
  const records = recordsStart >= 0 && recordsEnd > recordsStart ? text.slice(recordsStart, recordsEnd) : '';
  const cost = text.match(/Learn the total cost of the product[^.]*\./i)?.[0] ?? '';
  return [sellers, cost, security, records].filter(Boolean).join(' ').slice(0, 10000);
}
// The official help pages are a fixed list: keep successful fetches for a few hours per server
// instance instead of downloading them before every lesson (was ~3 s per generation). Failures are
// never cached. `checkedAt` stays the real time the page was fetched and checked.
const SOURCE_TTL_MS = 6 * 60 * 60 * 1000;
const sourceCache = new Map<string, { at: number; evidence: SourceEvidence }>();

export async function retrieveExploreSources(input: ExploreRequest, signal: AbortSignal, fetcher: typeof fetch = fetch): Promise<SourceEvidence[]> {
  const useCache = typeof fetch === "function" && fetcher === fetch;
  const results = await Promise.allSettled(sourceCandidates(input).map(async resource => {
    const cached = useCache ? sourceCache.get(resource.url) : undefined;
    if (cached && Date.now() - cached.at < SOURCE_TTL_MS) return cached.evidence;
    const evidence = await fetchSource(resource);
    if (evidence && useCache) sourceCache.set(resource.url, { at: Date.now(), evidence });
    return evidence;
  }));
  return results.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);

  async function fetchSource(resource: ReturnType<typeof sourceCandidates>[number]): Promise<SourceEvidence | null> {
    const response = await fetcher(resource.url, { redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]), headers: { Accept: "text/html" } });
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html") || !response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > 2_500_000) { await reader.cancel(); return null; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const text = articleText(Buffer.concat(chunks).toString("utf8"));
    if (!text.toLowerCase().includes(resource.title.toLowerCase()) || !resource.markers.every(marker => text.toLowerCase().includes(marker.toLowerCase()))) return null;
    const start = text.toLowerCase().indexOf(resource.title.toLowerCase());
    const excerpt = resource.topic === "payments" ? paymentSecurityExcerpt(text) : text.slice(start, start + 10000);
    if (!excerpt) return null;
    return { id: resource.id, label: resource.label, url: resource.url, checkedAt: new Date().toISOString(), text: excerpt };
  }
}

// The model sees applicability, not an inferred learner device/country. No URLs
// are needed in its evidence payload; runtime owns source links as before.
export function evidenceForPrompt(evidence: SourceEvidence[]) {
  return evidence.map(({ id, label, text }) => {
    const resource = exploreResources.find(item => item.id === id);
    return { id, label, device: resource?.device ?? "unknown", scope: resource?.topic === "payments" ? "US consumer guidance: use general security principles only; do not infer local legal rights or country" : "Platform-specific documentation; not evidence of the learner’s device", text };
  });
}

export function applicableSourceIds(ids: string[], device: ExploreRequest['device'], application: string | undefined): string[] {
  return ids.filter(id => {
    const resource = exploreResources.find(item => item.id === id);
    if (!resource) return false;
    if (resource.topic === 'maps' && application && !['google-maps', 'other'].includes(application)) return false;
    if (resource.device === 'any') return true;
    if (device !== 'unknown') return resource.device === device;
    // One platform page cannot establish device-neutral applicability. Requiring
    // both references is conservative; it still does not prove semantic support.
    return ids.some(other => exploreResources.some(item => item.id === other && item.topic === resource.topic && item.device !== resource.device && item.device !== 'any'));
  });
}
