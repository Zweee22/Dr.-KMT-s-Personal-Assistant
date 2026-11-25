# "Warm & calm" redesign: acceptance (20 November 2026)

Branch `redesign/warm-calm` (from `origin/main` `2e7f142`), not yet released. Owner decisions:
- whole app (parent, caregiver, admin)
- "Warm & calm" direction
- the theme, layout and composition could change freely
- proper motion
- remove "Open Companion" from the dashboard

The design system lives in `design-system/care-companion/MASTER.md`; its tokens are in `app/ui/theme.css` and its icons in `app/ui/icons.tsx`. It was built with the UI/UX Pro Max skill (product match: *Senior Care/Elderly*).

## What changed
| Milestone | Commit | Summary |
|---|---|---|
| M1 Foundation | `0188f3d` | Tokens, Atkinson Hyperlegible Next + Noto Sans Myanmar, SVG icon set, light-only theme (fixes unreadable auth pages under a dark system setting) |
| M2 Entry screens | `16ca726` | Sign-in frame, segmented Log in/Create account, Show/Hide password and PIN, parent Connect/PIN cards |
| M3 Caregiver dashboard | `5828486` | App bar, people rail with avatars, selected-person card, icon tabs, section crossfade, all sections on shared components; caregiver chat focus ring + IME-safe Enter |
| (owner request) | `19853b3` | "Open Companion" removed from the dashboard; `/assistant` itself unchanged |
| M4 Parent home | `7db8499` | Parent stylesheet on tokens, four tinted icon tiles, banner, Ask pill, directional screen motion |
| M5 Parent features | `2993b53` | Explore, games, reference, messages, medications (CSS only on parent screens) |
| M6 Administration | `c3e97ca` | Admin/CMS on tokens, SVG nav, button-styled access page, 45px switch tap area |
| M7 Acceptance | this commit | Large-text overflow fixes, this record, roadmap entry |

**No parent-facing copy changed** (no new Burmese strings). New English text appears only on caregiver screens, plus "Show/Hide PIN" on the English-only PIN screen.

## How it was checked
- **Checks:** `node --test` (422 pass), `tsc`, `eslint`, `next build` and `git diff --check` before every commit.
- **Browser:** headless Chromium driven by Playwright with axe-core, at 375/390px (phone), 320px (smallest phone), 820px (tablet), 1280px (desktop), 844×390 (landscape) and 200% root text. Scripts are in the session scratchpad, not in the repo.
- **Signed-in screens:** these were rendered through temporary, git-excluded preview routes with every Supabase and `/api` call answered by the test browser. **No live data was read or written.** Covered:
  - all seven dashboard tabs
  - parent home, chat, Explore, Games, My Health, My Home and Messages
  - parent medications
  - the admin shell and Settings

## Results
| Check | Result |
|---|---|
| axe (WCAG 2.0/2.1/2.2 A+AA) on all public pages, dashboard tabs, parent views, admin | **0 violations** |
| Tap targets: caregiver/admin at least 44px, parent at least 48px | **Pass**. Admin switches are slim visually, with a 45px tap area. |
| Sideways scrolling at 320–1280px, landscape, 200% text | **None** (two large-text overflows were found and fixed in M7) |
| Text smaller than 16px | Only 14px eyebrow labels and status pills (allowed minimum) |
| Visible keyboard focus | Every tabbed control shows a 3px ring |
| Dark system setting | Pages stay light and readable (before: pale text on white cards on the auth pages) |
| Reduce Motion | All animations and stagger delays turn off (checked through computed styles) |
| Burmese (`lang="my"`) | Renders in Noto Sans Myanmar; tiles and headings wrap cleanly |
| Contrast of every token pair | 4.5:1 or better for text; borders and icons 3:1 or better (table in MASTER.md) |

## Before Production (owner)
1. Sign in on `localhost:3000` and check the real screens (TEST accounts only). Use the two parent views on a real iPhone.
2. **Re-run the Stage 2 iPhone acceptance on the new look.** The parent screens changed visually; their behaviour and words did not.
3. Release through the normal flow (`release/YYYY-MM-DD` → PR → the original developer merges with a merge commit).

## Known limits
- Fonts are self-hosted via `next/font` and fetched from Google at **build** time. Vercel builds need internet, as they already do.
- Fixed-size SVG icons do not grow with browser text zoom (their circles do). This is readable at 200%.
- The Next.js dev "N" badge seen in screenshots is development-only.
