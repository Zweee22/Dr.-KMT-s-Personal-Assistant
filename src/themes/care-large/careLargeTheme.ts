/**
 * Parent (companion) screens. Look copied from the owner's Google Stitch design (2026-11-26): a light grey page,
 * white cards with large round corners, near-black text, grey secondary text, pill-shaped buttons, Inter.
 * Teal stays the primary colour (owner, 2026-11-26) where Stitch used blue.
 * Text sizes follow the Stitch design exactly (owner, 2026-11-26): 16px body; Home and the shell set their exact
 * sizes with Tailwind type utilities.
 * After editing: `npm run astryx -- theme build src/themes/care-large/careLargeTheme.ts`
 */
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

export const colorModes = ["light"];

// Inter is self-hosted by @fontsource/inter (the theme build imports it); Burmese falls through to Noto Sans Myanmar.
const fallbacks = 'var(--font-myanmar), "Myanmar Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const row = { minHeight: "var(--size-element-md)", alignItems: "center" };
// The 24px label line gets an invisible 10px hit margin above and below (padding cancelled by
// a negative margin), so the tappable area is 44px without changing the layout.
const rowLabel = { paddingBlock: "10px", marginBlock: "-10px" };

export const careLargeTheme = defineTheme({
  name: "care-large",
  extends: neutralTheme,
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: "Inter", fallbacks },
    heading: { family: "Inter", fallbacks, weights: { "1": "bold", "2": "bold", "3": "semibold", "4": "semibold" } },
  },
  tokens: {
    // Stitch palette: page #F5F5F7, text #1D1D1F, hairline borders #E5E5EA. Secondary text is #6E6E73, one step darker
    // than Stitch's #86868B (3.3:1, fails WCAG AA for older readers); #6E6E73 is 4.6:1 on the page and 5.1:1 on cards.
    "--color-background-body": "#F5F5F7",
    "--color-background-muted": "#F5F5F7",
    "--color-text-primary": "#1D1D1F",
    "--color-text-secondary": "#6E6E73",
    "--color-icon-primary": "#1D1D1F",
    "--color-icon-secondary": "#6E6E73",
    "--color-border": "#E5E5EA",
    // Primary colour: deep teal (owner decision 2026-11-26). White text on it is 7.6:1.
    "--color-accent": "#0F5E59",
    "--color-on-accent": "#FFFFFF",
    "--color-accent-muted": "#DDEBE9",
    "--color-text-accent": "#0F5E59",
    "--color-icon-accent": "#0F5E59",
    "--focus-outline-color": "#0F5E59",
    "--shadow-inset-selected": "inset 0px 0px 0px 2px #0F5E5980",
    "--size-element-sm": "36px",
    "--size-element-md": "44px",
    "--size-element-lg": "48px",
    "--focus-outline-width": "3px",
    // Stitch cards: 24px corners.
    "--radius-container": "1.5rem",
  },
  components: {
    // Teal, not black, for selected states and quiet (ghost) actions.
    tab: { selected: { color: "var(--color-text-accent)" } },
    "side-nav-item": { selected: { color: "var(--color-text-accent)", backgroundColor: "var(--color-accent-muted)" } },
    "segmented-control-item": { selected: { color: "var(--color-text-accent)" } },
    // Stitch buttons are pills.
    button: { base: { borderRadius: "var(--radius-full)" }, "variant:ghost": { color: "var(--color-text-accent)" } },
    "switch-field": { base: row },
    "switch-label": { base: rowLabel },
    "checkbox-input": { base: row },
    "checkbox-label": { base: rowLabel },
    "radio-list-item": { base: row },
    "collapsible-trigger": { base: { minHeight: "var(--size-element-md)" } },
    // Companion shell: grey page; white top bar with a hairline, its content lined up with the 1024px page column.
    "app-shell": { base: { backgroundColor: "var(--color-background-body)" } },
    "layout-content": { base: { backgroundColor: "var(--color-background-body)" } },
    "app-shell-header": { base: { backgroundColor: "#FFFFFF", borderBottom: "1px solid var(--color-border)" } },
    "top-nav": { base: { minHeight: "64px", paddingInline: "max(16px, calc((100% - 1024px) / 2))" } },
    // White cards with a hairline border, as on the Stitch design.
    card: { base: { border: "1px solid var(--color-border)" } },
    // The parent's own chat messages: a soft teal tint, so they are told apart from replies by colour as well as side.
    "chat-message-bubble": { "sender:user": { backgroundColor: "var(--color-accent-muted)" } },
  },
});
