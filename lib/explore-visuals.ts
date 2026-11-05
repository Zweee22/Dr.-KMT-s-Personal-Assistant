export const visualActions = ["tap", "swipe", "type", "search", "go-back", "none"] as const;
export type VisualAction = typeof visualActions[number];
export const visualApplications = ["google-maps", "grab", "google-translate", "other"] as const;
export type VisualApplication = typeof visualApplications[number];
export const visualIntents = ["none", "open-app", "select-languages", "view-text-translation"] as const;
export type VisualIntent = typeof visualIntents[number];
export type VisualAsset = {
  id: string; category: "action" | "recognition" | "interface" | "outcome"; visualIntent?: Exclude<VisualIntent, "none">; compatibleActions?: readonly VisualAction[]; kind: "illustration" | "app-icon" | "screenshot" | "example-screen"; path: string;
  width: number; height: number; action: VisualAction;
  application: VisualApplication | "any"; device: "iphone" | "android" | "any";
  interfaceLanguage: string | "any"; appVersion: string | null; osVersion: string | null; country: string | null;
  status: "active" | "withdrawn"; permission: "established" | "pending";
  origin: string; reuseBasis: string; attribution: string;
  reviewedBy: string; reviewedOn: string; reviewDue: string;
  description: { en: string; my: string };
};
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
export const exploreVisuals: readonly VisualAsset[] = [...actionVisuals, ...translateExamples, officialTranslateIcon];
export function getExploreVisual(id: unknown): VisualAsset | null {
  if (typeof id !== "string") return null;
  return exploreVisuals.find(asset => asset.id === id && asset.status === "active" && asset.permission === "established" && asset.reviewedOn <= new Date().toISOString().slice(0, 10) && asset.reviewDue >= new Date().toISOString().slice(0, 10)) ?? null;
}
