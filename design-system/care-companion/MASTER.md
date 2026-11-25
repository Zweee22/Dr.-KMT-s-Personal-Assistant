# Care Companion design system: "Warm & calm"

The source of truth for how every screen looks, moves and reads. Tokens live in `app/ui/theme.css`, icons in `app/ui/icons.tsx`. When building or changing a screen, use these and add no new hex values, emoji icons or one-off durations. Page-specific overrides go in `design-system/care-companion/pages/<page>.md`; if none exists, this file applies.

Built with the UI/UX Pro Max skill (product match: *Senior Care/Elderly*, meaning "Accessible & Ethical + Soft UI, calm colours, warm neutrals, large text"), adapted for Burmese and for an existing study app.

## Principles
1. **Readable first.** Large text, high contrast, one idea per card. Older adults are the main users.
2. **Warm, not clinical.** Cream paper, deep teal ink, a little amber. It should feel like a calm home, not a hospital.
3. **One primary action per screen.** Everything else is quieter (outline or ghost).
4. **Meaning never by colour alone.** Status always has words and, where helpful, an icon.
5. **Motion explains, never decorates.** Short, soft and fully off under "Reduce motion".

## Colour
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--cc-bg` | `#F7F1E6` | Page (warm cream) | |
| `--cc-surface` | `#FFFFFF` | Cards | |
| `--cc-surface-2` | `#FBF8F2` | Quiet panels inside cards | |
| `--cc-ink` | `#1F2A2E` | Main text | 13.1 on cream |
| `--cc-muted` | `#55616A` | Secondary text | 5.6 on cream / 6.4 on white |
| `--cc-line` | `#E4DCCD` | Decorative dividers only | n/a |
| `--cc-field` | `#8C8273` | Input and control borders | 3.8 (non-text, at least 3) |
| `--cc-primary` | `#0F5E59` | Primary buttons, links, focus ring | white text 7.6 |
| `--cc-primary-strong` | `#0B4A46` | Hover/pressed primary | |
| `--cc-primary-soft` | `#E3EFEC` | Selected/soft backgrounds | primary text 6.4 |
| `--cc-accent` / `-ink` / `-soft` | `#B45309` / `#92400E` / `#FDF0DC` | Highlights, "new" badges | 6.3 |
| `--cc-danger` / `-soft` | `#9F1239` / `#FFF1F3` | Errors, destructive actions | 7.3 |
| `--cc-ok` / `-soft` | `#166534` / `#ECF7EF` | Success | 6.5 |
| `--cc-warn` / `-soft` | `#854D0E` / `#FEF6DC` | Warnings, permissions | 6.3 |
| `--cc-info` / `-soft` | `#1D4F7A` / `#E4F0F8` | Neutral information | 7.4 |
| Tile tints | teal / amber / rose / sky | Parent home areas: Explore / Games / Health / Home | at least 6.3 |

Tailwind names: `bg-canvas`, `bg-surface`, `bg-surface-2`, `text-ink`, `text-muted`, `border-line`, `border-field`, `bg-primary`, `text-on-primary`, `bg-primary-soft`, `text-danger`, `bg-ok-soft`… Radius: `rounded-card` (20px) and `rounded-control` (14px). Shadow: `shadow-card` and `shadow-raised`.

The app is **light-only** (`color-scheme: light`). The old partial dark mode made the auth pages unreadable.

## Type
- **Atkinson Hyperlegible Next** (Braille Institute, designed for low vision) for Latin script, with **Noto Sans Myanmar** taking over automatically for Burmese letters. Both are self-hosted via `next/font`; Myanmar is fetched only when needed.
- Caregiver/admin: body 16px, labels 16px bold, help 15px, the smallest allowed is 14px (pills only). Titles 24/18px bold.
- Parent: body 18–20px, headings 24–30px, lesson instructions 22px. Burmese line-height 1.9.
- Weights: 400 body, 700 headings, labels and buttons.

## Shape, space, depth
- Radius: 10 (small), 14 (controls), 20 (cards). Pills fully round.
- Spacing on a 4/8px rhythm: 8 / 12 / 16 / 20 / 24 / 32 / 48.
- Shadows: `--cc-shadow-sm` for resting cards, `--cc-shadow` for raised/hover.
- Layers: sticky 20, overlay 40, dialog 50.

## Components (`@layer components` in `theme.css`)
| Class | What |
|---|---|
| `cc-card`, `cc-panel` | White card (20px radius, line border, soft shadow) / quiet inner panel |
| `cc-title`, `cc-subtitle`, `cc-eyebrow`, `cc-help` | Text roles |
| `cc-btn` + `cc-btn-primary` / `-danger` / `-ghost` / `-block` | Buttons, 44px minimum, press scale .97 |
| `cc-link`, `cc-link-target` | Underlined teal link; 44px tall when standing alone |
| `cc-label`, `cc-optional`, `cc-field` | Visible label above the field; fields 44px, 1.5px border |
| `cc-pill[data-tone]`, `cc-alert[data-tone]` | Status with words (+ icon); tones ok/warn/danger/info |
| `cc-avatar`, `cc-brand` | Initial avatar; logo + name lockup |

Parent screens keep their semantic classes (`learning-*`, `explore-*`, `game-*`, `adaptive-*`) in `app/assistant/parent-chat.css`, restyled with the same tokens.

## Icons
`<Icon name="home" />` from `app/ui/icons.tsx`: Lucide shapes, 24px grid, 2px round stroke, decorative by default (`aria-hidden`). Sizes: 20 inline, 24 controls, 28 parent tiles. **No emoji as icons.** Playing-card suits inside the card game are content, not icons.

## Motion
| Token | Value | For |
|---|---|---|
| `--cc-dur-press` | 100ms | Press feedback |
| `--cc-dur-fast` | 160ms | Hover, small state changes, closing |
| `--cc-dur-base` | 240ms | Screen/section enter, dialogs |
| `--cc-dur-slow` | 360ms | Success "pop" |
| `--cc-ease-out` | `cubic-bezier(.2,.7,.2,1)` | Things arriving |
| `--cc-ease-in` | `cubic-bezier(.4,0,1,1)` | Things leaving (about 70% of the enter time) |
| `--cc-ease-pop` | `cubic-bezier(.34,1.25,.64,1)` | Small confirmations |

Patterns (classes in `theme.css`):
- `cc-page`: a screen arrives by fading in and rising 8px.
- `cc-enter-forward` / `cc-enter-back`: parent views slide from the side they logically come from.
- `cc-stagger`: list items arrive 40ms apart, at most 6 steps.
- `cc-pressable`: press scale .97. `cc-lift`: hover lift on mouse devices only.
- `cc-rise`: new chat message.
- `cc-pop`: success check.
- `dialog`: scale .96 plus fade in, faster fade out, and the backdrop fades.

Rules: animate only `transform` and `opacity`; nothing loops except loading shimmer; no motion that implies time pressure in lessons; `prefers-reduced-motion` turns every animation and delay off (`app/globals.css`).

## Accessibility checklist (every screen)
- Text contrast at least 4.5:1, control borders/icons at least 3:1 (values above).
- Visible 3px focus ring (`:focus-visible`), keyboard order equals visual order.
- Targets at least 44×44px (parent at least 48px), with 8px or more between them.
- Visible labels; errors next to the field (`ui-field-error`), linked with `aria-describedby`.
- Status with words; icons decorative unless they stand alone (then `label`).
- Works at 375px wide, in landscape, at 200% text, and with Reduce Motion.
- `lang="my"` on Burmese content.

## Avoid
Small grey text, emoji icons, raw hex in components, more than one primary button per view, placeholder-only labels, hover-only actions, motion over 400ms, purple "AI" gradients, dark mode partials.
