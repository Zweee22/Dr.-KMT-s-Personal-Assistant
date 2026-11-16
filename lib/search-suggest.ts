/**
 * "Did you mean…?" for Explore: fixes common typos against known topics and app names
 * (e.g. "googel map" → "Google Maps") and offers next searches. Small edit-distance match; no AI.
 */
export type SearchTopic = { label: string; query: string; words: string[] };
export const SEARCH_TOPICS: SearchTopic[] = [
  { label: "Use Google Maps", query: "How do I use Google Maps?", words: ["google maps", "maps", "directions", "map"] },
  { label: "Book a Grab Taxi", query: "How do I book a Grab taxi?", words: ["grab", "taxi", "ride"] },
  { label: "Connect to Wi-Fi", query: "How do I connect to Wi-Fi?", words: ["wifi", "wi-fi", "internet", "router", "network"] },
  { label: "Translate text", query: "How do I translate text with Google Translate?", words: ["google translate", "translate", "translation"] },
  { label: "Book an Uber", query: "How do I book an Uber ride?", words: ["uber"] },
  { label: "Order food online", query: "How do I order food online?", words: ["food", "delivery", "foodpanda", "order food"] },
  { label: "Pay online safely", query: "How do I pay online safely?", words: ["payment", "pay", "kbzpay", "wave pay", "bank"] },
  { label: "Video call family", query: "How do I make a video call?", words: ["video call", "viber", "whatsapp", "messenger", "facetime", "call"] },
];

export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

const words = (text: string) => text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter(Boolean);

/** Corrected topic for a typed request: the closest misspelled word or word pair; null when nothing needs fixing. */
export function correctSearch(text: string): SearchTopic | null {
  const typed = words(text);
  if (!typed.length) return null;
  const known = new Set(SEARCH_TOPICS.flatMap(topic => topic.words.flatMap(phrase => [phrase, ...phrase.split(" ")])));
  let best: { topic: SearchTopic; score: number; size: number } | null = null;
  for (const topic of SEARCH_TOPICS) for (const phrase of topic.words) {
    const size = phrase.split(" ").length;
    for (let i = 0; i + size <= typed.length; i++) {
      const candidate = typed.slice(i, i + size).join(" ");
      if (known.has(candidate)) continue; // spelled right already
      const distance = editDistance(candidate, phrase);
      const allowed = phrase.length <= 4 ? 1 : phrase.length <= 8 ? 2 : 3;
      if (distance > allowed) continue;
      if (!best || distance < best.score || (distance === best.score && size > best.size)) best = { topic, score: distance, size };
    }
  }
  return best?.topic ?? null;
}
/** Up to `count` next searches, skipping the corrected one. */
export function nextSearches(exclude?: SearchTopic | null, count = 3): SearchTopic[] {
  return SEARCH_TOPICS.filter(topic => topic !== exclude).slice(0, count);
}
