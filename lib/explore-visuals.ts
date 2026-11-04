export const visualActions = ["tap", "swipe", "type", "search", "go-back", "none"] as const;
export type VisualAction = typeof visualActions[number];
export type VisualApplication = "google-maps" | "grab" | "other";
export type VisualAsset = {
  id: string; kind: "illustration" | "app-icon" | "screenshot"; path: string;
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
export const exploreVisuals: readonly VisualAsset[] = (["tap", "swipe", "type", "search", "go-back"] as const).map(action => ({
  id: `action-${action}-v1`, kind: "illustration", path: `/explore-visuals/${action}.svg`, width: 320, height: 180,
  action, application: "any", device: "any", interfaceLanguage: "any", appVersion: null, osVersion: null, country: null,
  status: "active", permission: "established", origin: "Original SVG artwork created for Care Companion Explore 1.1",
  reuseBasis: "Project-original artwork; contains no third-party assets.", attribution: "Care Companion",
  reviewedBy: "Codex implementation review; learner comprehension review pending", reviewedOn: "2026-11-04", reviewDue: "2027-02-04",
  description: descriptions[action],
}));
export function getExploreVisual(id: unknown): VisualAsset | null {
  if (typeof id !== "string") return null;
  return exploreVisuals.find(asset => asset.id === id && asset.status === "active" && asset.permission === "established") ?? null;
}
