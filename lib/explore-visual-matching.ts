import "server-only";
import { exploreVisuals, type VisualAsset, type VisualAction, type VisualApplication, type VisualIntent } from "./explore-visuals";
export type VisualContext = { application: VisualApplication; device: "iphone" | "android" | "unknown"; visualIntent?: VisualIntent; interfaceLanguage?: string; appVersion?: string; osVersion?: string; country?: string };
export function eligibleExploreVisual(asset: VisualAsset, action: VisualAction, context: VisualContext, now = new Date()): boolean {
  const semantics = asset.visualIntent
    ? asset.application !== "any" && asset.application === context.application && asset.visualIntent === context.visualIntent && !!asset.compatibleActions?.includes(action)
    : action !== "none" && asset.action === action;
  return semantics && asset.status === "active" && asset.permission === "established"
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
