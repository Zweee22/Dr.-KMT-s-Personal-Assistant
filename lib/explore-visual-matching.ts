import "server-only";
import { exploreVisuals, visualApplications, visualActions, visualIntents, isExploreVisualCompatible, type VisualAsset, type VisualAction, type VisualApplication, type VisualIntent } from "./explore-visuals";
export type VisualContext = { application: VisualApplication; device: "iphone" | "android" | "unknown"; visualIntent?: VisualIntent; interfaceLanguage?: string; appVersion?: string; osVersion?: string; country?: string };
export function eligibleExploreVisual(asset: VisualAsset, action: VisualAction, context: VisualContext, now = new Date()): boolean {
  return isExploreVisualCompatible(asset, action, context.application, context.visualIntent) && asset.status === "active" && asset.permission === "established"
    && asset.path.startsWith("/explore-visuals/") && !asset.path.includes("..")
    && !!asset.reviewedBy && !!asset.origin && !!asset.reuseBasis && !!asset.attribution
    && asset.reviewedOn <= now.toISOString().slice(0, 10) && asset.reviewDue >= now.toISOString().slice(0, 10)
    && (asset.application === "any" || asset.application === context.application)
    && (asset.device === "any" || asset.device === context.device)
    && (asset.interfaceLanguage === "any" || asset.interfaceLanguage === context.interfaceLanguage)
    && (!asset.appVersion || asset.appVersion === context.appVersion)
    && (!asset.osVersion || asset.osVersion === context.osVersion)
    && (!asset.country || asset.country === context.country)
    && (asset.kind !== "screenshot" || (asset.application !== "any" && asset.device !== "any"
      && asset.interfaceLanguage !== "any" && !!asset.appVersion && !!asset.osVersion));
}
export function validExploreVisualId(id: unknown, action: VisualAction, context: VisualContext, assets: readonly VisualAsset[] = exploreVisuals, now = new Date()): string | null {
  const asset = assets.find(asset => asset.id === id);
  return asset && eligibleExploreVisual(asset, action, context, now) ? asset.id : null;
}
export function matchExploreVisual(action: VisualAction, context: VisualContext, assets: readonly VisualAsset[] = exploreVisuals, now = new Date()): string | null {
  const rank = (asset: VisualAsset) => (asset.visualIntent ? 0 : 10) + (asset.application === context.application ? 0 : 4) + (asset.kind === "screenshot" ? 0 : asset.kind === "app-icon" ? 1 : 2);
  const eligible = assets.filter(asset => eligibleExploreVisual(asset, action, context, now));
  return eligible.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))[0]?.id ?? null;
}

// New generation is deliberately conservative. Saved IDs still use the original
// eligibility check above, so this selection policy never rewrites legacy guides.
export function matchGeneratedExploreVisual(action: VisualAction, context: VisualContext, assets: readonly VisualAsset[] = exploreVisuals, now = new Date()): string | null {
  const id = matchExploreVisual(action, context, assets, now);
  const asset = assets.find(item => item.id === id);
  // A generic finger does not identify a real app control. Keep generic search,
  // typing/swiping/back illustrations for unbranded tasks, but omit generic taps.
  return asset?.category === "action" && (context.application !== "other" || action === "tap") ? null : id;
}

// Describe only references the NEW-generation matcher could actually select.
// This is prompt context, not a new lesson schema or permission to choose IDs.
export function exploreVisualCapabilities(device: VisualContext['device'], assets: readonly VisualAsset[] = exploreVisuals, now = new Date()) {
  const selected = new Map<string, { application: VisualApplication; category: VisualAsset['category']; kind: VisualAsset['kind']; description: string; matches: { action: VisualAction; visualIntent: VisualIntent }[] }>();
  for (const application of visualApplications) for (const action of visualActions) for (const visualIntent of visualIntents) {
    const id = matchGeneratedExploreVisual(action, { application, device, visualIntent }, assets, now);
    const asset = assets.find(item => item.id === id);
    if (!asset) continue;
    const key = `${application}:${asset.id}`;
    let capability = selected.get(key);
    if (!capability) {
      if (selected.size >= 16) continue; // bounded even if the reviewed library grows
      capability = { application, category: asset.category, kind: asset.kind, description: asset.description.en.slice(0, 450), matches: [] };
      selected.set(key, capability);
    }
    // Generic actions need no semantic intent. Do not advertise spurious pairs.
    if (!asset.visualIntent && visualIntent !== 'none') continue;
    capability.matches.push({ action, visualIntent });
  }
  return [...selected.values()].filter(item => item.matches.length);
}
