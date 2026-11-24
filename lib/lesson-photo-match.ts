/**
 * Matches a caregiver's reference photos to Explore lesson steps (no AI, deterministic).
 * Step terms come from the step's optional `photoKeywords` (set by the content developer),
 * otherwise from words in its heading and Yes instruction. Photo identity comes from its
 * name; room locations and background descriptions cannot establish relevance. Synonym groups connect equivalent objects, not topic associations (a router is not a Wi-Fi control).
 */
export type MatchStep = { heading: string; instruction: string; photoKeywords?: string[] };
export type MatchPhoto = { id: string; name: string; description: string | null; location: string | null; createdAt?: string | null };
export type StepPhotoMatch = { step: number; photoId: string; name: string };

/** Each group is one "thing"; any word in a group matches any other word in it. */
const SYNONYM_GROUPS: string[][] = [
  ["router", "modem", "internet box", "ရောက်တာ"],
  ["wifi", "wi-fi", "wireless", "ဝိုင်ဖိုင်"],
  ["tv", "television", "smart tv", "တီဗီ", "ရုပ်မြင်သံကြား"],
  ["remote", "remote control"],
  ["phone", "smartphone", "mobile", "iphone", "android", "cellphone", "ဖုန်း"],
  ["tablet", "ipad"],
  ["computer", "laptop", "pc", "desktop", "ကွန်ပျူတာ"],
  ["settings", "gear", "setting", "ဆက်တင်"],
  ["kettle", "hot water", "ရေနွေးအိုး"],
  ["microwave"],
  ["oven"],
  ["washing machine", "washer", "laundry", "အဝတ်လျှော်စက်"],
  ["air conditioner", "aircon", "ac", "air con", "လေအေးပေးစက်"],
  ["fan", "ceiling fan", "ပန်ကာ"],
  ["fridge", "refrigerator", "ရေခဲသေတ္တာ"],
  ["door"], ["doorbell"], ["intercom"], ["lock"],
  ["light", "lamp", "မီး"], ["switch"],
  ["charger", "charging"], ["cable"], ["plug"], ["socket"],
  ["printer", "scanner"],
  ["speaker"], ["radio"], ["bluetooth"],
  ["camera", "photo", "picture", "ဓာတ်ပုံ"],
  ["bank card", "card", "atm", "debit card", "credit card"],
  ["medicine", "pill box", "pills", "ဆေး"],
];
const STOP = new Set(("a an and are as at be by can do does for from has have how i if in into is it its me my of on or our see so that the then this to up use using with you your " +
  "tap open select choose press find look check go back next step screen app button menu option page there here now when what which will").split(" "));

function normalize(value: string): string {
  return value.toLowerCase().replace(/[‘’'`"“”(),.:;!?/\\[\]{}<>|]+/g, " ").replace(/\s+/g, " ").trim();
}
function stem(word: string): string {
  return word.length > 4 && word.endsWith("es") ? word.slice(0, -2) : word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}
/** Words plus the phrases from synonym groups that occur in the text. */
function terms(text: string): Set<string> {
  const plain = ` ${normalize(text)} `;
  const out = new Set<string>();
  for (const word of plain.trim().split(" ")) if (word && !STOP.has(word) && word.length > 1) out.add(stem(word));
  for (const group of SYNONYM_GROUPS) for (const phrase of group) if (plain.includes(` ${phrase} `) || (!/^[a-z0-9 -]+$/.test(phrase) && plain.includes(phrase))) out.add(phrase);
  return out;
}
/** Concept ids (synonym groups) a set of terms touches. */
function concepts(found: Set<string>): Set<number> {
  const ids = new Set<number>();
  SYNONYM_GROUPS.forEach((group, index) => { if (group.some(phrase => found.has(phrase) || found.has(stem(phrase)))) ids.add(index); });
  return ids;
}

export const KEYWORD_PATTERN = /^[\p{L}\p{M}\p{N} -]{1,40}$/u;
/** Valid optional step keywords (used by lesson parsing and CMS validation). */
export function cleanPhotoKeywords(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length > 8) return undefined;
  const keywords = value.filter((item): item is string => typeof item === "string").map(item => item.trim()).filter(item => KEYWORD_PATTERN.test(item));
  return keywords.length === value.length && keywords.length ? keywords : undefined;
}

const THRESHOLD = 2;
const PHONE_CONTROL = /settings|gear|keyboard|ဆက်တင်|ကီးဘုတ်/iu;
const SCREEN_PHOTO = /settings|keyboard|screen|screenshot|ဆက်တင်|ကီးဘုတ်|မျက်နှာပြင်/iu;
const ROUTER = /router|modem|ရောက်တာ/iu;
/** At most one photo per step; explicit keywords weigh more than derived words. */
export function matchStepPhotos(steps: MatchStep[], photos: MatchPhoto[]): StepPhotoMatch[] {
  const prepared = photos.map(photo => {
    const found = terms(photo.name); // Descriptions and room locations can mention unrelated nearby objects.
    return { photo, found, concepts: concepts(found) };
  });
  const results: StepPhotoMatch[] = [];
  steps.forEach((step, index) => {
    const explicit = step.photoKeywords?.length ? terms(step.photoKeywords.join(" , ")) : null;
    const actual = terms(`${step.heading} ${step.instruction}`);
    // Keywords narrow an actual instructional object; they cannot replace it with an unrelated photo.
    const stepTerms = explicit ? new Set([...explicit].filter(term => actual.has(term)
      || [...concepts(terms(term))].some(id => concepts(actual).has(id)))) : actual;
    const phoneControls = PHONE_CONTROL.test(step.heading)
      || /(?:find|tap|open).*wi[ -]?fi|ဝိုင်ဖိုင်.*နှိပ်/iu.test(step.heading);
    const stepConcepts = concepts(stepTerms);
    const weight = explicit ? 2 : 1;
    let best: { score: number; photo: MatchPhoto } | null = null;
    for (const candidate of prepared) {
      if (ROUTER.test(candidate.photo.name) && !ROUTER.test(`${step.heading} ${step.instruction}`)) continue;
      if (phoneControls && !SCREEN_PHOTO.test(candidate.photo.name)) continue;
      // A router mentioned only as background in a Settings question is not the current object.
      if (phoneControls && ROUTER.test(candidate.photo.name)) continue;
      if (candidate.concepts.size && ![...stepConcepts].some(id => candidate.concepts.has(id))) continue;
      let score = 0;
      for (const id of stepConcepts) if (candidate.concepts.has(id)) score += 2 * weight;
      for (const term of stepTerms) if (term.length > 3 && candidate.found.has(term)) score += weight;
      if (score < THRESHOLD) continue;
      const newer = best && score === best.score && (candidate.photo.createdAt ?? "") > (best.photo.createdAt ?? "");
      if (!best || score > best.score || newer) best = { score, photo: candidate.photo };
    }
    if (best) results.push({ step: index, photoId: best.photo.id, name: best.photo.name });
  });
  return results;
}
