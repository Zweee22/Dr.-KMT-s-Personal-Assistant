/**
 * Care Companion theme: Astryx Neutral (greys and Figtree) with a deep-teal primary colour
 * (owner decision 2026-11-26) and the adjustments older adults need (Astryx-only UI, 2026-11-25):
 * - 16px body text and 14px smallest text (Neutral: 14px / 13px)
 * - 44px controls, 52px large controls, and 44px rows for checkboxes, switches, radios and disclosures
 * - a 3px focus ring
 * - Burmese text falls back to Noto Sans Myanmar (loaded by next/font in app/layout.tsx)
 *
 * Parent screens nest a larger variant (see careNeutralLargeTheme).
 * After editing: `npm run astryx -- theme build src/themes/care-neutral/careNeutralTheme.ts`
 */
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

export const colorModes = ["light"];

const fallbacks = 'var(--font-myanmar), "Myanmar Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const row = { minHeight: "var(--size-element-md)", alignItems: "center" };
// The 24px label line gets an invisible 10px hit margin above and below (padding cancelled by
// a negative margin), so the tappable area is 44px without changing the layout.
const rowLabel = { paddingBlock: "10px", marginBlock: "-10px" };

export const careNeutralTheme = defineTheme({
  name: "care-neutral",
  extends: neutralTheme,
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: "Figtree", fallbacks },
    heading: { family: "Figtree", fallbacks },
  },
  tokens: {
    // Primary colour: deep teal (owner decision 2026-11-26). White text on it is 7.6:1.
    "--color-accent": "#0F5E59",
    "--color-on-accent": "#FFFFFF",
    "--color-accent-muted": "#DDEBE9",
    "--color-text-accent": "#0F5E59",
    "--color-icon-accent": "#0F5E59",
    "--focus-outline-color": "#0F5E59",
    "--shadow-inset-selected": "inset 0px 0px 0px 2px #0F5E5980",
    "--text-supporting-size": "0.875rem",
    "--size-element-sm": "40px",
    "--size-element-md": "44px",
    "--size-element-lg": "52px",
    "--focus-outline-width": "3px",
  },
  components: {
    // Teal, not black, for selected states and quiet (ghost) actions: tabs, nav items, segments, ghost buttons.
    tab: { selected: { color: "var(--color-text-accent)" } },
    "side-nav-item": { selected: { color: "var(--color-text-accent)", backgroundColor: "var(--color-accent-muted)" } },
    "segmented-control-item": { selected: { color: "var(--color-text-accent)" } },
    button: { "variant:ghost": { color: "var(--color-text-accent)" } },
    "switch-field": { base: row },
    "switch-label": { base: rowLabel },
    "checkbox-input": { base: row },
    "checkbox-label": { base: rowLabel },
    "radio-list-item": { base: row },
    // Disclosure triggers ("Change password", install steps) are full 44px tap targets.
    "collapsible-trigger": { base: { minHeight: "var(--size-element-md)" } },
  },
});
