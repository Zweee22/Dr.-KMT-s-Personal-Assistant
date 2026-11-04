import "server-only";
import type { ExploreRequest, ExploreSource } from "./explore";

type Resource = { id: string; label: string; url: string; topic: "maps" | "wifi"; device: "iphone" | "android"; title: string; markers: string[] };
// Exact URLs only. No model/user URLs, redirects, private hosts, or user query parameters.
// Editorial relevance was reviewed on 4 November 2026. Runtime checks are narrower:
// successful HTML retrieval, expected article title and action markers, not step verification.
export const exploreResources: readonly Resource[] = [
  { id: "maps-iphone", label: "Google Maps Help — Directions on iPhone", url: "https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DiOS", topic: "maps", device: "iphone", title: "Get directions", markers: ["iPhone", "destination", "Directions"] },
  { id: "maps-android", label: "Google Maps Help — Directions on Android", url: "https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DAndroid", topic: "maps", device: "android", title: "Get directions", markers: ["Android", "destination", "Directions"] },
  { id: "wifi-iphone", label: "Apple Support — Connect to Wi-Fi", url: "https://support.apple.com/en-us/111107", topic: "wifi", device: "iphone", title: "Connect to Wi-Fi", markers: ["Settings", "network", "password"] },
  { id: "wifi-android", label: "Android Help — Connect to Wi-Fi", url: "https://support.google.com/android/answer/9075847?hl=en", topic: "wifi", device: "android", title: "Connect to Wi-Fi", markers: ["Settings", "network", "Internet"] },
];
export type SourceEvidence = ExploreSource & { text: string };
export function sourceCandidates(input: ExploreRequest) {
  const topic = /google\s*maps|ဂူဂဲလ်.*မြေပုံ|ဂူဂယ်.*မြေပုံ/i.test(input.task) ? "maps"
    : /wi[\s-]?fi|ဝိုင်ဖိုင်/i.test(input.task) ? "wifi" : null;
  return exploreResources.filter(item => item.topic === topic && item.device === input.device);
}
export function articleText(html: string) {
  // Never execute page markup; retain only a bounded plain-text article excerpt.
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  return main.replace(/<(script|style|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g, " ").replace(/\s+/g, " ").trim();
}
export async function retrieveExploreSources(input: ExploreRequest, signal: AbortSignal, fetcher: typeof fetch = fetch): Promise<SourceEvidence[]> {
  const results = await Promise.allSettled(sourceCandidates(input).map(async resource => {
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
    return { id: resource.id, label: resource.label, url: resource.url, checkedAt: new Date().toISOString(), text: text.slice(start, start + 10000) };
  }));
  return results.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
}
