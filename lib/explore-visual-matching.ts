import "server-only";
import { exploreVisuals, type VisualAsset, type VisualAction, type VisualApplication } from "./explore-visuals";
export type VisualContext = { application: VisualApplication; device: "iphone" | "android" | "unknown"; interfaceLanguage?: string; appVersion?: string; osVersion?: string; country?: string };
export function matchExploreVisual(action: VisualAction, context: VisualContext, assets: readonly VisualAsset[] = exploreVisuals, now = new Date()): string | null {
  if (action === "none") return null;
  const eligible = assets.filter(asset => asset.status === "active" && asset.permission === "established"
    && asset.action === action && asset.path.startsWith("/explore-visuals/") && !asset.path.includes("..")
    && asset.reviewedBy && asset.origin && asset.reuseBasis && asset.attribution && asset.reviewedOn <= now.toISOString().slice(0, 10)
    && asset.reviewDue >= now.toISOString().slice(0, 10)
    && (asset.application === "any" || asset.application === context.application)
    && (asset.device === "any" || asset.device === context.device)
    && (asset.interfaceLanguage === "any" || asset.interfaceLanguage === context.interfaceLanguage)
    && (!asset.appVersion || asset.appVersion === context.appVersion)
    && (!asset.osVersion || asset.osVersion === context.osVersion)
    && (!asset.country || asset.country === context.country)
    // Screenshots must document the exact tested interface; unknown context fails closed.
    && (asset.kind !== "screenshot" || (asset.application !== "any" && asset.device !== "any"
      && asset.interfaceLanguage !== "any" && !!asset.appVersion && !!asset.osVersion)));
  const rank = (asset: VisualAsset) => asset.kind === "screenshot" ? 0 : asset.kind === "app-icon" ? 1 : 2;
  return eligible.sort((a, b) => rank(a) - rank(b))[0]?.id ?? null;
}
