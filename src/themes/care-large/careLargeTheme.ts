/**
 * Parent screens (older adults): care-neutral one step larger. 18px body text, 16px smallest
 * text, 48px controls, 56px large controls. Nested <Theme> around parent screens.
 * Local themes must be self-contained, so this repeats care-neutral's overrides with larger
 * values; keep the two files in step.
 * After editing: `npm run astryx -- theme build src/themes/care-large/careLargeTheme.ts`
 */
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

export const colorModes = ["light"];

const fallbacks = 'var(--font-myanmar), "Myanmar Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const row = { minHeight: "var(--size-element-md)", alignItems: "center" };
// The 24px label line gets an invisible 10px hit margin above and below (padding cancelled by
// a negative margin), so the tappable area is 44px without changing the layout.
const rowLabel = { paddingBlock: "10px", marginBlock: "-10px" };

export const careLargeTheme = defineTheme({
  name: "care-large",
  extends: neutralTheme,
  typography: {
    scale: { base: 18, ratio: 1.2 },
    body: { family: "Figtree", fallbacks },
    // Bold headings at every level: clearer for older readers.
    heading: { family: "Figtree", fallbacks, weights: { "1": "bold", "2": "bold", "3": "bold", "4": "bold" } },
  },
  tokens: {
    // Primary colour: deep teal (owner decision 2026-11-26). White text on it is 7.6:1.
    // Secondary text is near-black, not mid-grey (contrast about 14:1).
    "--color-text-secondary": "#262626",
    "--color-accent": "#0F5E59",
    "--color-on-accent": "#FFFFFF",
    "--color-accent-muted": "#DDEBE9",
    "--color-text-accent": "#0F5E59",
    "--color-icon-accent": "#0F5E59",
    "--focus-outline-color": "#0F5E59",
    "--shadow-inset-selected": "inset 0px 0px 0px 2px #0F5E5980",
    "--text-supporting-size": "1rem",
    "--size-element-sm": "44px",
    "--size-element-md": "48px",
    "--size-element-lg": "56px",
    "--focus-outline-width": "3px",
    // Warm cream page (owner decision 2026-11-25, the cream of the original parent design); cards stay white.
    "--color-background-body": "#F7F1E6",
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
    // Companion shell: cream content, warm-grey sidebar (laptop) and app bar (tablet/phone).
    "app-shell": { base: { backgroundColor: "var(--color-background-body)" } },
    "layout-content": { base: { backgroundColor: "var(--color-background-body)" } },
    "app-shell-sidenav": { base: { backgroundColor: "#EFE7DA" } },
    "app-shell-header": { base: { backgroundColor: "#EFE7DA" } },
    // The laptop top bar (Home / Ask a Question / Log out): taller, with room at both ends.
    "top-nav": { base: { minHeight: "88px", paddingInline: "32px" } },
    // The parent's own chat messages: a soft teal tint, so they are told apart from replies by colour as well as side.
    "chat-message-bubble": { "sender:user": { backgroundColor: "var(--color-accent-muted)" } },
  },
  // Neutral's touch rule (phones and tablets) sets a 16px base, which would undo the 18px above on
  // the devices parents actually use. Same condition and ratio as Neutral's rule, with our 18px base.
  adaptations: {
    rules: [
      { when: { pointer: "coarse", width: { below: "lg" } }, value: { typography: { scale: { base: 18, ratio: 1.1736 } } } },
      // Laptops and big screens (owner, 2026-11-25): much bigger text and controls for older users.
      { when: { width: { from: "lg" } }, value: { typography: { scale: { base: 22, ratio: 1.17 } }, tokens: { "--size-element-sm": "52px", "--size-element-md": "60px", "--size-element-lg": "68px", "--text-supporting-size": "1.25rem" } } },
    ],
  },
});
