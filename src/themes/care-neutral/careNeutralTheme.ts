/**
 * Care Companion theme: Astryx Neutral, unchanged in colour and font, with only the
 * adjustments older adults need (owner decision 2026-11-25, Astryx-only UI):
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
    "--text-supporting-size": "0.875rem",
    "--size-element-sm": "40px",
    "--size-element-md": "44px",
    "--size-element-lg": "52px",
    "--focus-outline-width": "3px",
  },
  components: {
    "switch-field": { base: row },
    "switch-label": { base: rowLabel },
    "checkbox-input": { base: row },
    "checkbox-label": { base: rowLabel },
    "radio-list-item": { base: row },
    // Disclosure triggers ("Change password", install steps) are full 44px tap targets.
    "collapsible-trigger": { base: { minHeight: "var(--size-element-md)" } },
  },
});
