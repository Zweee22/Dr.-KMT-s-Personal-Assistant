# Companion (parent app) redesign — handoff and acceptance record

**Read this first when continuing the companion redesign in a new Claude session or account.**
Status: C1–C5 done locally; **release PR next** (ask the owner before pushing). Last updated 1 Dec 2026 (session 2).

## Where the work is
| | |
|---|---|
| Branch | `design/companion-album` (local only, **not pushed**; ask the owner before pushing) |
| Worktree | `~/Data/WorkSpace/Care-Companion-elearning` (the main repo `~/Data/WorkSpace/Dr.-KMT-s-Personal-Assistant` stays on `main`) |
| Base | `origin/main` = `ed0ec5c` (Release 4, PR #6, merged 1 Dec 2026, Vercel: success) |
| Commits | C1 `23cd477` · C2 `6f432fa` · C3 `a32536a` · handoff `a139c55` · C4 part 1 `1dab6dc` · C4 done (see `git log`) |
| Dev server | `npm run dev -- -p 3002` in the worktree (Turbopack needs a real `node_modules`, not a symlink: run `npm ci` once) |
| Other worktree | `~/Data/WorkSpace/Care-Companion-impeccable` (`exp/ui-impeccable`, design tool trial, port 3001) — leave it. Local branch `exp/ui-taste` must never be pushed. |

## What the owner asked for
1. Redesign the parent ("companion") pages in the caregiver portal's **Photo Album** look, **learner-sized** — "same album, held closer". Same owner rules as the portal (DESIGN.md): one type scale, weights 400/600, line heights snapped to 8, spacing scale 4·8·12·16·24·32·48·64, **every box edge on the 8px grid**.
2. Not only UI: bring the co-worker's new functions to parents (lessons a caregiver shares, incl. private editions).
3. Place Explore, Games, My Health, My Home and Messages sensibly for every screen size (decided below).
4. Specific asks already done: name/logout area, the "How do I…?" box with Speak / Show Me How, Saved guides.

## Decisions made (keep them)
- **Learner scale** (`.is-learner`, `app/ui/portal/portal.css`): sizes 16·20·25·31·39 (no 12px on parent screens), body 20px / line 32px, buttons 64px tall, menu rows 56px.
- **Navigation:** phones/tablets (< 1024px) — bottom bar Home · Ask · Explore · Messages · My info (max five). Laptops — top pill nav Home · Ask · Explore · **Games** · Messages · My info (Games is `wideOnly`; it is also a Home row). 1024–1279px: the nav wraps to its own row.
- **My info** screen groups My Health, My Home and Medications. **Home**: greeting, caregiver-reply banner, "From your caregiver" shared lessons (prints, first), Ask hero, featured lessons, "More for you" (Games, My Health, My Home). No duplicates of the navigation on Home.
- **Account:** one control (avatar + name + ▾ on laptops, avatar on phones); its menu holds Medications and a quiet red **Log out** (with confirmation). No big Log out button — a parent needs the PIN again to come back.
- Laptop "← Back to Home" only on screens **outside** the top nav (e.g. My Health).
- **Lesson player** (`app/assistant/explore-adaptive.tsx`, shared by companion, caregiver previews and the public `/learn` page): question first, big Yes/No, progress bar, Save guide and source notes **below** the lesson. "Try this" and "Ask my caregiver" are kit `<Sheet>`s; Ask opens **on top of** Try this.
- Shared lessons from Home open the exact edition: `lib/explore-start.ts` hands over the share id.
- **Corners (owner rule, 1 Dec):** concentric radius — inner = max(outer − padding − border, outer / 2). Every rounded container declares `--in`; rounded children use `var(--in, …)`; nested containers have explicit rules. See the "CONCENTRIC CORNERS" block in `portal.css` and memory `radius-rules`. Audits: companion 68 pairs, portal 236 pairs, 0 wrong.
- **Ask (chat):** the conversation flows in the page; the message box sticks to the bottom (above the phone bottom bar); the **companion top bar is sticky** so the nav never scrolls away. Chat-style box: one 1px hairline, one 2px teal border on focus, no inner ring; Photo/Speak quiet at left (icon-only on phones), Send at right. Ask on laptops has **no title**; a back button only when opened from a lesson ("Back to guide") or a game — not from the nav.
- **Explore's "How do I…?" box** matches Ask's box; Show Me How is always the teal accent (an empty question just focuses the box).

## Milestones
| | Scope | Status |
|---|---|---|
| C1 | Learner scale, companion frame (top bar, bottom bar), pairing/PIN entry screens, logout dialog | done `23cd477` |
| C2 | Home, places structure, My info, My Health/My Home info cards, Messages from my caregiver, shared lessons on Home, account control | done `6f432fa` |
| C3 | Lesson player, Explore start ("How do I…?" box, task prints, shared lessons, saved guides), voice input, Listen, pictures, ask-caregiver sheet | done `a32536a` |
| C4 | Ask = AI chat (`learner-chat.tsx`, `learning-reply.tsx`, sticky top bar). Games (`card-learning-game.tsx`, `learning-explorer.tsx`, `card-image-viewer.tsx`) checked in the browser at 390/820/1440: topics, card, flip, lightbox + zoom, arrange, selected, finished, card browser, physical-card lookup, card detail, card list. Fixed: screens now open at the top (page scroll carried over between screens — `showTitle()` in `assistant-client.tsx`), Escape closes the zoomed picture, zoomed picture scrolls to its left edge, phone pager, topic titles centred, card pictures/columns on the 8px grid, ask boxes (Explore + chat) on the grid (8px box padding + 16px above the text), chat gaps. Explore "no results" view moved off Astryx. Caregiver portal header uses the original logo (`CompanionLogo`, owner ask: the portal copy looked too thick). **Audits:** companion 2200/2238 x, 2220/2238 y — the only off-grid items are the text/arrow inside Speak and Show Me How (follow the text, accepted); sizes 16/20/25/31/39, weights 400/600; concentric 523 pairs, 0 wrong. | done |
| C5 | Medications + shared medication history off Astryx (part 1 `64dfcba`), PIN box (part 2 `e3afd69`), CLAUDE.md UI rule (parent app → DESIGN.md), DESIGN.md "Companion" section + concentric-corner rule, acceptance below. **No Astryx left in the parent app.** | done |
| After | Release PR (`release/YYYY-MM-DD` from `origin/main`, co-worker merges with "Create a merge commit"); cleanup of TEST data **with owner approval** (below) | |

Every milestone ends: tests · `tsc` · lint · build · `git diff --check` · Playwright check (writes blocked) · commit.

## How to work on it (things that bite)
- **Markup:** plain elements with `pt-*` classes from `app/ui/portal/portal.css`; shared pieces in `app/ui/portal/kit.tsx` (Sheet, Notice, TextAreaField, …) and line art in `app/ui/portal/line-art.tsx`. No Astryx on screens already converted; no inline styles.
- **Grid snapping:** line height `round(up, 1.2em|1.5em, 8px)`; content-sized boxes `calc-size(auto|fit-content, round(up, size, 8px))`; gaps 16 (12 only inside components whose total stays on 8). `.pt-page p` is a generic rule — beat it with `.pt-page :is(.your-class)`. The legacy `parent-chat.css` still wraps screens (`.learning-surface`); its padding is overridden in portal.css.
- **Tests** (`node --test tests/*.test.mjs`) transpile source into `node:vm` with fakes. Hook fakes are **order-based**: don't add hooks to components the tests render (explore-adaptive, explore, learner-home, companion-shell…); put new state in new components. Stand-ins for kit/line-art are in `tests/helpers/ui-fakes.mjs` or the test's own deps. Keep the behaviour assertions; change only markup queries.
- **Database:** Local dev uses the **live** Supabase database. Browser checks block every non-GET request except the curated lesson open (`POST /api/companion/explore`, no AI for curated lessons). **Never** send AI chat, medication confirmations or help messages from the TEST parent without asking the owner. Lists that TEST – Father lacks (saved guides, shared lessons) are mocked in the browser only.
- **Burmese:** new strings go to `docs/Stage2_Burmese_Review.md`.

## Test accounts (no secrets here)
- Parent: **TEST – Father** under the TEST caregiver account. To get a session: sign in to the portal as the TEST caregiver → My people → TEST – Father → Companion Access → **Set new PIN** (keeps the same link; PINs are single-use) → open the link, enter the PIN, save Playwright `storageState`.
- The TEST caregiver password lives only in a session scratchpad; if lost, reset it through the admin API (ask the owner). Never touch the two protected admins or real parents.

## Verification scripts (`scripts/ui-audit/`)
Run from any folder with `npm i playwright` (Playwright is not a repo dependency):
- `companion-audit.mjs <base> <dir>` — type sizes/weights/line heights and 8px grid on Explore, lesson, sheets, overview, Games and Ask at 1440/820/390. **C3 result: 100% x and y on the grid** (except the arrow glyph inside "Show Me How", which follows the text), sizes 16/20/25/31/39 only, weights 400/600.
- `concentric-audit.mjs <base> <dir>` — concentric corners on Home, Ask, Explore, My info, lesson, sheets and every Games screen (laptop + phone).
- `grid-trace.mjs <base> <dir> [explore|question] [width]` — lists off-grid boxes in DOM order; fix the first.
- `portal-audit.mjs <base> <cred.json>` — the caregiver portal audit used for Release 4.

## Cleanup to ask about later (owner approval, live database)
Revoke TEST – Father's companion access, remove the orphan anonymous user from the first pairing attempt, optionally delete TEST – Father.

## Next session: start here
1. `cd ~/Data/WorkSpace/Care-Companion-elearning && git status && git log --oneline -8` (branch `design/companion-album`).
2. `npm run dev -- -p 3002`. Recreate a TEST parent session (see "Test accounts") — the old scratchpad with the PIN/session is gone.
3. C5 (row above), commit, update this table. The audits remove the Next.js dev badge (it covers the phone bottom bar's Home button).
4. Owner's iPhone checklist to collect at C5: chat message box above the keyboard (sticky box was only checked in desktop Chromium), sticky top bar, lightbox zoom.

## Acceptance (1 Dec 2026, local `design/companion-album`)
| Check | Result |
|---|---|
| Screens in the browser (TEST – Father, writes blocked) | Home, Ask, Explore, lesson (question, Try this, Ask my caregiver, overview), Games (topics, card, flip, lightbox + zoom, arrange, selected, finished, card browser, lookup, card detail, card list), My info, Medications (sample day mocked in the browser), PIN entry (typed, never submitted), logout dialog (C1) — at 1440 / 820 / 390, no sideways scroll, no page errors |
| Type / weights / line heights | sizes 16·20·25·31·39 only, weights 400/600, every line height on 8 |
| 8px grid (`companion-audit.mjs`) | x 2452/2490, y 2472/2490 — remaining items are the text/arrow inside Speak and Show Me How (follow the text, accepted) |
| Concentric corners (`concentric-audit.mjs`) | 527 pairs, 0 wrong |
| Caregiver side | dashboard medication history checked; portal header logo = parent logo |
| Tests / tsc / lint / build | 531 pass · OK · 0 errors (93 old warnings) · OK |
| Keyboard | Escape closes the card viewer (also after zoom), sheets and the logout dialog; titles take focus on every screen change |
| Not done | Burmese spot check (owner: English only for now); **iPhone check by the owner**: message box above the keyboard, sticky top bar, card viewer pinch-zoom; PIN entry panel is centred on the screen, so its outer edges are 2px off the grid at some heights (inside the panel everything is on the grid) |
