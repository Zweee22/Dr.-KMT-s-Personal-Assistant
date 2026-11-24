export const visualActions = ["tap", "swipe", "type", "search", "go-back", "none"] as const;
export type VisualAction = typeof visualActions[number];
export const visualApplications = ["google-maps", "grab", "google-translate", "other"] as const;
export type VisualApplication = typeof visualApplications[number];
export const visualIntents = ["none", "open-app", "select-languages", "view-text-translation", "enter-destination", "get-directions", "select-travel-mode", "review-route", "start-navigation", "recognize-settings", "recognize-wifi", "recognize-camera", "recognize-qr-code", "recognize-search-control", "recognize-keyboard", "recognize-speaker", "recognize-location", "recognize-power", "recognize-bluetooth"] as const;
export type VisualIntent = typeof visualIntents[number];
export type VisualAsset = {
  /** Optional caption belongs to this asset, never to every illustration of its category. */
  caption?: { en: string; my: string };
  conceptTerms?: readonly string[]; relatedTerms?: readonly string[];
  id: string; category: "action" | "recognition" | "interface" | "outcome"; visualIntent?: Exclude<VisualIntent, "none">; compatibleActions?: readonly VisualAction[]; compatibleIntents?: readonly Exclude<VisualIntent, "none">[]; kind: "illustration" | "app-icon" | "screenshot" | "example-screen"; path: string;
  /** Optional optimized copy or revisioned display URL; `path` stays the reviewed master. */
  displayPath?: string;
  width: number; height: number; action: VisualAction;
  application: VisualApplication | "any"; device: "iphone" | "android" | "any";
  interfaceLanguage: string | "any"; appVersion: string | null; osVersion: string | null; country: string | null;
  status: "active" | "withdrawn"; permission: "established" | "pending";
  origin: string; reuseBasis: string; attribution: string;
  reviewedBy: string; reviewedOn: string; reviewDue: string;
  description: { en: string; my: string };
};
// Shared by server selection, saved-reference checks and the client reader so
// an approved secondary intent cannot be silently discarded during rendering.
export function isExploreVisualCompatible(asset: VisualAsset, action: VisualAction, application: VisualApplication, intent?: VisualIntent): boolean {
  if (asset.conceptTerms && !visualApplications.includes(application)) return false;
  const semantics = asset.visualIntent
    ? (asset.application !== 'any' || !!asset.conceptTerms?.length) && (asset.visualIntent === intent || (intent !== undefined && intent !== 'none' && !!asset.compatibleIntents?.includes(intent))) && !!asset.compatibleActions?.includes(action)
    : action !== 'none' && asset.action === action;
  return semantics && (asset.application === 'any' || asset.application === application);
}
const descriptions: Record<Exclude<VisualAction, "none">, VisualAsset["description"]> = {
  tap: { en: "Touch the screen once with one finger, then lift your finger.", my: "မျက်နှာပြင်ကို လက်တစ်ချောင်းဖြင့် တစ်ချက်ထိပြီး ပြန်လွှတ်ပါ။" },
  swipe: { en: "Keep one finger on the screen and slide it in the direction described in the step.", my: "လက်တစ်ချောင်းကို မျက်နှာပြင်ပေါ်တင်ပြီး အဆင့်တွင် ပြထားသောဘက်သို့ ရွှေ့ပါ။" },
  type: { en: "Use the on-screen keyboard to enter the words described in the step.", my: "အဆင့်တွင် ဖော်ပြထားသောစာကို မျက်နှာပြင်ပေါ်ရှိ ကီးဘုတ်ဖြင့် ရိုက်ထည့်ပါ။" },
  search: { en: "A magnifying glass represents searching for something. Follow the step to enter your search.", my: "မှန်ဘီလူးပုံသည် ရှာဖွေခြင်းကို ဆိုလိုသည်။ အဆင့်အတိုင်း ရှာလိုသောစာကို ရိုက်ထည့်ပါ။" },
  "go-back": { en: "A left-pointing arrow represents returning to the previous screen. Follow the step to find the back control.", my: "ဘယ်ဘက်သို့ ညွှန်သောမြားသည် ယခင်မျက်နှာပြင်သို့ ပြန်သွားခြင်းကို ဆိုလိုသည်။ အဆင့်အတိုင်း ပြန်သွားရန် ခလုတ်ကို ရှာပါ။" },
};
// Original Care Companion artwork; no third-party UI or brand assets.
const actionVisuals: readonly VisualAsset[] = (["tap", "swipe", "type", "search", "go-back"] as const).map(action => ({
  id: `action-${action}-v1`, category: "action", kind: "illustration", path: `/explore-visuals/${action}.svg`, width: 320, height: 180,
  action, application: "any", device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null,
  status: "active", permission: "established", origin: "Original SVG artwork created for Care Companion Explore 1.1",
  reuseBasis: "Project-original artwork; contains no third-party assets.", attribution: "Care Companion",
  reviewedBy: "Codex implementation review; learner comprehension review pending", reviewedOn: "2026-11-04", reviewDue: "2027-02-04",
  description: descriptions[action],
}));
// Reference-led original vector examples. No copied Google logo or screenshot pixels.
const translateExamples: readonly VisualAsset[] = [
  { id: "translate-recognition-v1", category: "recognition", visualIntent: "open-app", compatibleActions: ["none", "tap"], kind: "illustration", path: "/explore-visuals/translate-recognition-v1.svg", width: 320, height: 220, action: "none",
    caption: { en: "Illustrative icon — look for the app named Google Translate.", my: "ဤသည် နမူနာအိုင်ကွန်ဖြစ်သည်။ Google Translate ဟု အမည်ရသော အက်ပ်ကို ရှာပါ။" },
    description: { en: "Illustrative translation icon with two overlapping speech bubbles. It is not the Google Translate app icon; look for the app named Google Translate.", my: "ဘာသာပြန်ခြင်းကို ကိုယ်စားပြုသော စကားပြောပုံနှစ်ခုဖြစ်သည်။ Google Translate အက်ပ်အိုင်ကွန်အမှန် မဟုတ်ပါ။ Google Translate ဟု အမည်ရသော အက်ပ်ကို ရှာပါ။" } },
  { id: "translate-languages-v1", category: "interface", visualIntent: "select-languages", compatibleActions: ["tap", "none"], kind: "example-screen", path: "/explore-visuals/translate-languages-v1.svg", width: 640, height: 430, action: "tap",
    description: { en: "Example language-selection screen: the language you translate from is on one side and the language you translate into is on the other. These are illustrative positions, not exact buttons.", my: "ဘာသာစကားရွေးချယ်ခြင်း နမူနာပုံဖြစ်သည်။ မူရင်းဘာသာစကားနှင့် ပြန်ဆိုလိုသော ဘာသာစကားကို ပြထားသည်။ ခလုတ်နေရာအတိအကျ မဟုတ်ပါ။" } },
  { id: "translate-result-v1", category: "outcome", visualIntent: "view-text-translation", compatibleActions: ["type", "tap", "none"], kind: "example-screen", path: "/explore-visuals/translate-result-v1.svg", width: 640, height: 500, action: "none",
    description: { en: "Example text-translation result: an upper area represents your original words and a lower area represents the translated text. Lines are placeholders, not an actual translation or your result.", my: "စာသားဘာသာပြန်ရလဒ် နမူနာပုံဖြစ်သည်။ အပေါ်ပိုင်းမှာ မူရင်းစာနှင့် အောက်ပိုင်းမှာ ဘာသာပြန်စာကို ကိုယ်စားပြုသည်။ မျဉ်းများသည် နမူနာသာဖြစ်ပြီး သင့်ရလဒ်အမှန် မဟုတ်ပါ။" } },
].map(asset => ({ ...asset, application: "google-translate", device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null,
  status: "active", permission: "established", origin: "Original Care Companion SVGs informed by three user-provided tutorial references; no reference pixels or Google logo reproduced.",
  reuseBasis: "Project-original illustrative artwork; not authentic Google product icons or screenshots.", attribution: "Care Companion illustrative example",
  reviewedBy: "Implementation review; learner comprehension review pending", reviewedOn: "2026-11-05", reviewDue: "2027-02-05" } as VisualAsset));
const officialTranslateIcon: VisualAsset = {
  id: "google-translate-official-v1", category: "recognition", visualIntent: "open-app", compatibleActions: ["none", "tap"], kind: "app-icon",
  path: "/explore-visuals/google-translate-official-v1.webp", width: 256, height: 256, action: "none", application: "google-translate",
  device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null, status: "active", permission: "established",
  origin: "https://www.gstatic.com/marketing-cms/df/f8/bb8f34744545a14b8a800ad7845a/translate-logo.webp (linked as Translate logo by https://translate.google.com/about/)",
  reuseBasis: "Google Brand Resource Center guidance: school projects and educational teaching materials; thesis-prototype instructional recognition only. Unchanged original bytes and proportions; no endorsement, promotional branding or broader reuse authorization. See docs/Explore_Visual_Refinements.md.",
  attribution: "Google Translate icon © Google. Used for educational identification.",
  reviewedBy: "Official source and Google educational/school-project guidance review; not individual written approval", reviewedOn: "2026-11-05", reviewDue: "2027-02-05",
  description: { en: "Google Translate app icon: a blue G overlapping a translation character. Look for the app named Google Translate.", my: "Google Translate အက်ပ်အိုင်ကွန်ဖြစ်သည်။ အပြာရောင် G နှင့် ဘာသာပြန်အက္ခရာပုံ ပါရှိသည်။ Google Translate ဟု အမည်ရသော အက်ပ်ကို ရှာပါ။" },
};
// Approved candidate bytes are preserved; these are generated examples, not screenshots.
const mapsExamples: readonly VisualAsset[] = [
  { id: "maps-destination-entry-v1", category: "interface", visualIntent: "enter-destination", compatibleActions: ["search", "type", "tap"],
    kind: "example-screen", path: "/explore-visuals/maps-destination-entry-v1.png", displayPath: "/explore-visuals/maps-destination-entry-v1.webp", width: 1448, height: 1086, action: "search",
    origin: "Built-in image generation from owner-provided iPhone Search bar.jpg reference; approved maps-destination-search-candidate-v2.png copied unchanged. See docs/Explore_Google_Maps_Visuals.md.",
    description: { en: "Illustrative Google Maps destination search. A large Search here field with search and microphone symbols appears above a fictional map. It does not show your location or exact app layout.", my: "Google Maps နေရာရှာဖွေခြင်း နမူနာပုံဖြစ်သည်။ နမူနာမြေပုံအပေါ်တွင် Search here အကွက်ကြီးနှင့် ရှာဖွေရန်၊ အသံဖြင့်ပြောရန် ပုံများကို ပြထားသည်။ သင့်တည်နေရာ သို့မဟုတ် အက်ပ်ပုံစံအတိအကျ မဟုတ်ပါ။" } },
  { id: "maps-route-overview-v1", category: "outcome", visualIntent: "review-route", compatibleIntents: ["get-directions", "select-travel-mode"], compatibleActions: ["none", "tap"],
    kind: "example-screen", path: "/explore-visuals/maps-route-overview-v1.png", displayPath: "/explore-visuals/maps-route-overview-v1.webp", width: 1448, height: 1086, action: "none",
    origin: "Built-in image generation from owner-provided iPhone Direction.jpg and Mode of travel.jpg references; approved maps-route-overview-candidate-v3.png copied unchanged. Two separate before/after states. See docs/Explore_Google_Maps_Visuals.md.",
    description: { en: "Two separate example states: first a fictional destination with Directions; after tapping Directions, travel-mode choices and a fictional route appear. These are not one simultaneous app screen, a real route, or proof that navigation has started.", my: "နမူနာအခြေအနေနှစ်ခုကို ပြထားသည်။ ပထမတွင် နမူနာနေရာနှင့် Directions ခလုတ်ကို ပြသည်။ Directions ကို နှိပ်ပြီးမှ သွားလာမှုပုံစံရွေးချယ်မှုများနှင့် နမူနာလမ်းကြောင်းကို ပြသည်။ တစ်ချိန်တည်းပေါ်သော မျက်နှာပြင်တစ်ခု မဟုတ်ပါ။ လမ်းကြောင်းအမှန် သို့မဟုတ် လမ်းညွှန်မှုစတင်ပြီးကြောင်း အတည်ပြုချက် မဟုတ်ပါ။" } },
].map(asset => ({ ...asset, application: "google-maps", device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null,
  status: "active", permission: "established", reuseBasis: "Owner approved these generated, fictional example illustrations for the thesis MVP on 2026-11-06. No real map tiles or personal locations deliberately composited. Not authentic Google screenshots, official artwork or a blanket trademark license; provenance and limitations in docs/Explore_Google_Maps_Visuals.md.",
  attribution: "Care Companion AI-generated Google Maps learning example; not an official screenshot.", reviewedBy: "Owner approved Destination Search v2 and Route Overview v3 for MVP integration on 2026-11-06; implementation provenance review",
  reviewedOn: "2026-11-06", reviewDue: "2027-02-06" } as VisualAsset));
const officialMapsIcon: VisualAsset = {
  id: "google-maps-official-v1", category: "recognition", visualIntent: "open-app", compatibleActions: ["none", "tap"], kind: "app-icon",
  path: "/explore-visuals/google-maps-official-v1.webp", width: 729, height: 841, action: "none", application: "google-maps",
  device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null, status: "active", permission: "established",
  origin: "https://www.gstatic.com/marketing-cms/assets/images/1b/21/a9543d8e4eb694200ddba538d536/googlemaps-pin.webp — Google Maps Pin Logo on https://www.google.com/maps/about/",
  reuseBasis: "Unmodified official artwork for educational identification in the owner’s thesis teaching prototype under Google Brand Resource Center teaching-materials/school-project guidance. Not endorsement or a blanket commercial license. See docs/Universal_Learning_Framework_v2_Release_Evaluation.md.",
  attribution: "Google Maps icon © Google. Educational identification only.",
  reviewedBy: "Official product-page provenance and educational-use guidance review; not individual written permission", reviewedOn: "2026-11-06", reviewDue: "2027-02-06",
  description: { en: "Official Google Maps multicolored pin artwork. Look for the app named Google Maps; installed icon designs may differ by version.", my: "Google Maps ၏ တရားဝင် ရောင်စုံနေရာပြအမှတ်အသား ဖြစ်သည်။ Google Maps ဟု အမည်ရသော အက်ပ်ကို ရှာပါ။ ဗားရှင်းအလိုက် အိုင်ကွန်ပုံစံ ကွာခြားနိုင်သည်။" },
};
// Original conceptual symbols: deliberately no phone frames, interface positions or branded app icons.
const commonConcepts = [
  { concept: "settings", label: "Settings", my: "ဆက်တင်", terms: ["settings", "gear", "ဆက်တင်"], related: ["wifi", "wi-fi", "bluetooth", "sound", "camera"] },
  { concept: "wifi", label: "Wi-Fi", my: "ဝိုင်ဖိုင်", terms: ["wifi", "wi-fi", "wireless", "ဝိုင်ဖိုင်"], related: ["network", "internet", "router"] },
  { concept: "camera", label: "Camera", my: "ကင်မရာ", terms: ["camera", "ကင်မရာ"], related: ["photo", "picture", "qr", "scan"] },
  { concept: "qr-code", label: "QR code", my: "QR ကုဒ်", terms: ["qr", "qr code", "QR ကုဒ်"], related: ["scan", "camera"] },
  { concept: "search-control", label: "Search", my: "ရှာဖွေရန်", terms: ["search", "magnifying glass", "ရှာဖွေ"], related: ["find", "lookup"] },
  { concept: "keyboard", label: "Keyboard", my: "ကီးဘုတ်", terms: ["keyboard", "ကီးဘုတ်"], related: ["type", "enter", "text", "wifi", "wi-fi"] },
  { concept: "speaker", label: "Speaker / sound", my: "အသံ", terms: ["speaker", "volume", "sound", "အသံ"], related: ["hear", "listen"] },
  { concept: "location", label: "Location", my: "တည်နေရာ", terms: ["location", "တည်နေရာ"], related: ["maps", "directions", "navigation", "ride"] },
  { concept: "power", label: "Power", my: "ပါဝါ", terms: ["power", "ပါဝါ"], related: ["turn on", "turn off", "restart"] },
  { concept: "bluetooth", label: "Bluetooth", my: "ဘလူးတုသ်", terms: ["bluetooth", "ဘလူးတုသ်"], related: ["pair", "speaker", "headphones"] }
] as const;
const conceptVisuals: readonly VisualAsset[] = commonConcepts.map(item => ({
  id: `concept-${item.concept}-v1`, category: "recognition", kind: "illustration",
  visualIntent: `recognize-${item.concept}` as Exclude<VisualIntent, "none">,
  conceptTerms: item.terms, relatedTerms: item.related, compatibleActions: item.concept === "keyboard" ? ["none", "tap", "type"] : item.concept === "search-control" ? ["none", "tap", "search"] : ["none", "tap"],
  path: `/explore-visuals/concept-${item.concept}-v1.svg`, displayPath: `/explore-visuals/concept-${item.concept}-v1.svg?rev=2`, width: 320, height: 180, action: "none",
  application: "any", device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null,
  status: "active", permission: "established", origin: "Original Care Companion SVG geometry; no external pixels or copied interface artwork.",
  reuseBasis: "Project-original conceptual teaching symbols; not official app icons or screenshots.", attribution: "Care Companion conceptual symbol",
  reviewedBy: "Implementation review: original geometry, conceptual labeling and no device-interface claims; learner comprehension review pending",
  reviewedOn: "2026-11-24", reviewDue: "2027-02-24",
  description: { en: `${item.label} concept symbol. Not an exact app icon, button or screenshot; appearance and position vary.`, my: `${item.my} ကို ကိုယ်စားပြုသော နမူနာသင်္ကေတဖြစ်သည်။ အက်ပ်အိုင်ကွန်၊ ခလုတ် သို့မဟုတ် မျက်နှာပြင်အမှန် မဟုတ်ပါ။ ပုံစံနှင့် နေရာ ကွာနိုင်သည်။` },
}));
export function mentionsVisualConcept(text: string, terms: readonly string[]): boolean {
  const normalized = text.toLowerCase().replace(/[’‘]/g, "'");
  return terms.some(term => /^[a-z -]+$/.test(term)
    ? (` ${normalized.replace(/[^a-z-]+/g, " ")} `).includes(` ${term} `)
    : normalized.includes(term.toLowerCase()));
}
export const exploreVisuals: readonly VisualAsset[] = [...actionVisuals, ...translateExamples, officialTranslateIcon, ...mapsExamples, officialMapsIcon, ...conceptVisuals];
export function getExploreVisual(id: unknown): VisualAsset | null {
  if (typeof id !== "string") return null;
  return exploreVisuals.find(asset => asset.id === id && asset.status === "active" && asset.permission === "established" && asset.reviewedOn <= new Date().toISOString().slice(0, 10) && asset.reviewDue >= new Date().toISOString().slice(0, 10)) ?? null;
}
