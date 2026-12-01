# Design: Care Companion e-learning portal ("Photo Album")

Experiment branch `exp/ui-elearning`. Chosen with Impeccable (safer re-roll, owner steer: cleaner, smooth, casual, modern). Teal is owner-pinned.

## Idea
Each lesson is a **snapshot** of something you learn together: a white rounded card, a large single-stroke line drawing on a soft topic tint, the title, and a **checkpoint strip** (one segment per checkpoint). The catalogue is the album.

## Where it lives
- `app/ui/portal/portal.css`: tokens and every class (`pt-*`). Unlayered, so it sits above the Astryx layers.
- `app/ui/portal/kit.tsx`: `Btn`, `TextField`, `TextAreaField`, `SelectField`, `Checkbox`, `Notice`, `Empty`, `Strip`, `Confirm`, `Brand`, `PortalPage`, `PublicHeader`, `PortalGate`.
- `app/ui/portal/line-art.tsx`: drawings in the logo's hand (topics, states, small glyphs).

## Tokens
| Token | Value | Use |
|---|---|---|
| `--pt-teal` | `#0F5E59` | The only action colour: primary buttons, active nav, done strip segments |
| `--pt-teal-soft` | `#e9f2f0` | Soft buttons, tinted panels, avatars |
| `--pt-ground` | `#fbfaf7` | Page |
| `--pt-surface` | `#ffffff` | Cards and panels |
| `--pt-ink` / `--pt-muted` | `#1f2421` / `#565d59` | Text (AA on ground and surface) |
| `--pt-line` | `#e6e2d9` | Field borders, empty strip segments |
| `--pt-danger` | `#b3261e` on `#fdeceb` | Delete, archive, errors |
| Radius | 24px cards, 16px inner and controls, pill nav | |
| Shadow | soft two-layer, teal-tinted; lifts 3px on hover | |

Topic tints (`.pt-pic[data-topic]`), two families only: warm sand `#f5eee2` / ink `#7a4f1d` for getting around (maps, grab, uber, hotel) and teal `#e6f1ef` / `#0f5e59` for everyday apps (translate, food, payments).

Drawings: one on-screen stroke weight whatever the size (`vector-effect: non-scaling-stroke`): 2.6px art, 2.2px small glyphs, 3px logo mark.

Album: lesson pictures and reference photos are prints (`.is-snapshot`): white border, soft shadow, rest angle varied by position, straightened on hover/focus; text never rotates.

Lesson player: restyled only inside `.pt-lesson` (76px Yes/No, large question); the parent app keeps its own look.

## Type
Figtree for everything (already shipped by the theme), Noto Sans Myanmar for Burmese (`:lang(my)`, line-height 1.9).

**Type scale: six sizes, nothing else** (tokens `--fs-0`…`--fs-5`, owner decision):

| Token | Size | Used for |
|---|---|---|
| `--fs-5` | 39px | Page titles (`.pt-h1`; 31px under 720px) |
| `--fs-4` | 31px | Lesson-page title, lesson question (25px under 720px) |
| `--fs-3` | 25px | Section headings (`.pt-h2`), Yes/No buttons |
| `--fs-2` | 20px | Card titles (`.pt-h3`), lede, logo name, learner lesson text |
| `--fs-1` | 16px | Body/paragraphs, buttons, inputs, checkbox and radio option text |
| `--fs-0` | 12px | Captions and labels: form labels, meta, hints, tags, counts, field errors |

**Weights:** 400 (regular) and 600 (semibold) only. **Line height:** 1.5 for body and paragraphs, 1.2 for headings; Burmese text keeps 1.9 so stacked marks are not clipped. Headings -0.03em.

## Spacing
**One spacing scale, 4/8 base:** `--sp-1`…`--sp-8` = **4 · 8 · 12 · 16 · 24 · 32 · 48 · 64px**. Every gap, padding and margin uses it; no fluid in-between values.

| Role | Phone | ≥720px | ≥1200px |
|---|---|---|---|
| Page gutter (`--pt-gutter`) | 16 | 32 | 64 |
| Panel padding (`--pt-pad`) | 24 | 32 | 32 |
| Lesson frame padding | 16 | 24 | 24 |

Typical gaps: 4 (pill groups), 8 (tight rows, tags), 12 (buttons, rows), 16 (stacks, form fields), 24 (forms, sections inside a panel), 32 (page sections, editor columns). Control heights (48/52px) are sizes, not spacing.

## 8px grid
**Every structural edge lands on a multiple of 8** (owner rule; verified with Playwright: 100% of ~6,100 box edges on all pages and dashboard sections at 1440/820/390px).

- **Line heights** are the ratio rounded up to 8px (`round(up, 1.2em, 8px)` / `round(up, 1.5em, 8px)`): body 24, card title 24, section 32, lesson 40, page title 48, lede 32; captions 16.
- **Page column:** width rounded down to 16px and left edge rounded down to 8px at any screen width (`round()`).
- **Columns:** fixed counts with track widths rounded to 16px; in form rows the last column takes the remainder so fields stay flush.
- **Heights:** controls 48 (pills, chips, header items) or 56 (buttons, fields, section tabs); avatars 32/40/48/64; pictures 168/176; strip 8.
- **Centring pairs differ by a multiple of 16** (e.g. a 24px icon in a 56px button, a 144x104 drawing in a 168px picture), otherwise items align to the start.
- **Gaps and margins between blocks** use 8/16/24/32/48/64; 4 and 12 only inside components where they add up to a multiple of 8.
- **Borders that would add height** are inset box-shadows or outlines (field frames, dividers, dashed empty lines).
- **Content-sized things** (buttons, tags, text columns) round their width or height up to 8px with `calc-size()`; button content starts at the padding.
- Browser note: `round()` works in all current browsers; `calc-size()` is Chromium-only, so in Safari/Firefox content-sized widths fall back to their natural size (a few px off the grid, nothing breaks).
- Not on the grid by design: the tilted album prints (rotated) and the inside of shared Astryx parts (lesson player, medication report), whose outer frames are snapped.

**Width:** every page shares the same full-width header and content column; only the public lesson page uses the narrow reading column (900px), and its header stays full width.

## Rules
- Controls at least 48px (buttons 52px). Focus ring: 3px teal.
- State never by colour alone: status tags carry words, strip segments are counted in their label.
- One primary action per area; destructive actions sit apart (own panel).
- Drawings are decorative (`aria-hidden`); text carries meaning. No emoji or text characters as icons.
- No invented progress or claims: the strip shows checkpoint counts; progress only where the app tracks it.
- The shared lesson player (`app/assistant/explore-adaptive.tsx`) keeps its own look inside a `.pt-lesson` frame, so the parent app is untouched.
- Phones: nav pills take their own full row; button rows stack full-width under 560px.

## Previews (local only, 404 in production)
`/zz-preview/portal`, `/zz-preview/portal/lesson`, `/zz-preview/portal/editor`, `/zz-preview/portal/published`.

## My people (dashboard)
- Person cards (`.pt-person`, `aria-pressed` = selected, teal ring) and a dashed Add person card.
- Section rail (`.pt-sections`): sticky sidebar on laptops, scrolling pill row under 900px; `aria-current` marks the open section.
- Section panels reuse `.pt-panel`; add/edit forms inside a section use the tinted panel (`.pt-panel.is-tint`).
- Contact rows (`.pt-contact`), weekday chips (`.pt-day`, `aria-pressed`), on/off switch (`.pt-switch`, `role="switch"`), chat bubbles (`.pt-chat`).
- Files whose tests read the rendered tree directly (timezone, companion access, shared lessons, course library, home services) use plain elements with `pt-*` classes instead of kit components.
- Still in their own (Astryx) look because they are shared with the parent app or login: the medication history report, the push-notification toggle, and the password field.
