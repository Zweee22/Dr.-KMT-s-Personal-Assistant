@AGENTS.md

# Care Companion — project guide for Claude

Master's-thesis app: caregivers (email/password, admin-approved) manage profiles of older adults; parents use a QR/link + PIN (anonymous Supabase session) for chat, Explore lessons, card games, health/home reference, medications and "Ask my caregiver". Stack: Next.js 16 App Router (read `node_modules/next/dist/docs/` first — see AGENTS.md), React 19, TypeScript, Tailwind 4, Supabase (Auth/Postgres/Storage), OpenAI GPT-4.1, Vercel.

## Roles
- **Technical owner / decision-maker:** the developer working with Claude in this repo. Ask them (multiple-choice) for product, scope, migration and release decisions.
- **Original developer:** now content-only (Explore lessons via the CMS) and **the person who merges PRs** (owns the Vercel team). Don't change published lessons without asking.

## Plans and status — read before starting work
| File | What it is |
|---|---|
| `docs/ROADMAP.md` | Stages 0–5, status table, **release log**, open decisions. Update status + release log when work ships. |
| `docs/TAKEOVER_REVIEW.md` | Code review findings (P0 done; P1/P2 open = Stage 1.5) |
| `docs/Care_Companion_Developer_Handover.md` | Original handover: architecture, security model, Stage 2–5 specs (§5–§9) |
| `docs/acceptance/StageN_*.md` | Per-stage test/acceptance records — every stage ends with one |
| `docs/Admin_Settings.md`, `docs/Stage2_Caregiver_Help.md` | Feature notes **and live-database activation records** |
| `docs/Stage2_Burmese_Review.md` | Burmese strings awaiting native review (before the study) |
| `docs/acceptance/Companion_Redesign.md` | **Companion (parent app) redesign in progress** — handoff: branch, decisions, milestones C1–C5, how to test, what's next |

Current state (1 Dec 2026): `main` = `ed0ec5c` — Release 4 live (PR #6 merged, Vercel success): caregiver portal + My people redesign ("Photo Album", `DESIGN.md`). In progress: companion redesign on `design/companion-album` (C1–C3 done, C4 next) — see `docs/acceptance/Companion_Redesign.md`. Next candidates: Stage 2 iPhone acceptance, custom SMTP (Stage 1), Stage 1.5 foundation (CI, README/.env.example, logging), Stage 3/4.

## Workflow
1. **Plan non-trivial work** (plan mode) with milestones; each milestone ends working, tested and committed.
2. **One branch per piece of work**; commit locally; ask before pushing.
3. **Before every commit:** `node --test tests/*.test.mjs` · `node node_modules/typescript/bin/tsc --noEmit --incremental false` · `npm run lint` · `npm run build` · `git diff --check`.
4. **Commit identity (repo-local):** `Nyan Lynn Htun <nlh.qwerty@gmail.com>` — Vercel needs a GitHub-linked author.
5. **Releases:** branch `release/YYYY-MM-DD` from `origin/main` → full checks → push → `gh pr create` with deploy steps at the top → the original developer merges with **"Create a merge commit"** (not Squash/Rebase — Vercel only deploys a team member's top commit). Pushes of our branches trigger expected "deploy failed" (blocked Preview) emails.
6. **Merge to `main` = Production deploy.** Production sits behind Vercel Authentication; Claude cannot browse it — verify via GitHub commit status / deployments API and ask the owner to check in a browser.
7. Use npm 11 for dependency changes (`npx -y npm@11 install …`) so `package-lock.json` keeps its `libc` markers.

## Database (single shared Supabase project — no test DB)
- Local dev and Production use the **same live database**. Test data: plus-address accounts, `TEST –` names; never touch the two protected admins or real parents.
- **Migrations:** new forward files only; never replay/bulk-apply old ones. Test first in a disposable Docker Postgres (`supabase/tests/*_stubs.sql` + the migration + the test file; see headers). Then, **with explicit owner approval**: read-only pre-checks → undo script → apply once in a single transaction → read-only post-checks → record SHA-256 + checks in the feature doc.
- **Access:** direct host is IPv6-only; use the Session pooler `aws-0-eu-west-1.pooler.supabase.com:5432`, user `postgres.<project-ref>`, password from `DATABASE_URL` in `.env.local`, via a scratchpad `pg` script. Never print secrets. No `supabase_migrations` history table exists.
- Settings changes made on localhost are **live in Production immediately** (shared `app_settings_versions`).

## Code conventions that matter
- Authorization is server-side: `resolveCompanionAccess` (parents/caregivers), `resolveExploreAdmin` (admins), `isApprovedCaregiver`, ownership checks; state-changing routes use `isSameOriginCompanionRequest`, JSON-only bodies and size limits. Writes to sensitive tables go through service-role `SECURITY DEFINER` RPCs that re-check the actor (`search_path = ''`).
- Runtime settings: `lib/app-settings.ts` (`getAppSettings`, 60 s cache, falls back to defaults) and `lib/app-settings-schema.ts` (defaults = previous behaviour). New switches need the TS schema **and** the SQL validator (`private.app_settings_valid`), compatible with the deployed admin page.
- Companion instructions: editable persona in settings; `LOCKED_RULES` in `lib/companion-instructions.ts` always appended last.
- AI calls use `store: false`; never log message text, photos, tokens or reset links.
- Next route/page files may only export allowed fields — put shared constants in `lib/`.
- **Tests** transpile real source into `node:vm` with hand-made fakes: every import must be provided (`tests/helpers/app-settings-fake.mjs` supplies settings), React hook fakes are **order-based** (avoid adding hooks to existing components — put new state in new components), and cross-realm objects need `JSON` comparison instead of `deepEqual`.

## UI: two systems, split by area (owner decision, 1 Dec 2026)
- **Caregiver portal → `DESIGN.md` ("Photo Album").** Explore (`/`), `/learn`, lesson pages, My courses, Create, the lesson editor, published courses, My people (`/dashboard` and all its sections), the caregiver catalogue and Shared courses. Styles live only in `app/ui/portal/portal.css` (tokens + `pt-*` classes), components in `app/ui/portal/kit.tsx`, line art in `app/ui/portal/line-art.tsx`. Rules: type scale 12·16·20·25·31·39, weights 400/600, spacing scale 4·8·12·16·24·32·48·64, **every edge on the 8px grid**, teal `#0F5E59` the only action colour. Verify with Playwright (sizes, weights, spacing, grid) before a screen is done. Shared parts shown inside the portal (lesson player, medication report, password field, push toggle) keep their Astryx look inside a portal frame — style them only through scoped portal selectors, never in the shared component.
- **Everything else stays on Astryx (rules below):** login/sign-up, administration and the admin lesson CMS. The parent companion app is **moving to the portal look (learner scale)** on `design/companion-album` — screens already converted there follow DESIGN.md (see `docs/acceptance/Companion_Redesign.md`).

## UI: Astryx (parent app, login, administration)
- **Every** component, layout, grid, typography, icon and colour comes from Astryx (`@astryxdesign/core`) and the `care-neutral` theme (`src/themes/care-neutral/`: Neutral's greys and Figtree, with a deep-teal primary colour `#0F5E59` and accessibility overrides). **Teal/green stays the primary colour** (owner, 2026-11-26): set it through the theme's `--color-accent`, never per page. App-specific glyphs: `lucide-react` (Neutral's icon set).
- Reference = the CLI: `npm run astryx -- component <Name>`, `-- build "<idea>"`, `-- template <name> --skeleton`, `-- docs <topic>`. Read a component's props before using it. Conventions are in the ASTRYX block of `AGENTS.md`.
- Do **not** use other UI/UX skills or plugins (disabled in `.claude/settings.json`), `cc-*` classes, new CSS files, inline styles, or hex/px values. Change the look only through the theme (`theme build`), never per page.
- Older adults: 16px body (18px parent screens), 44px controls (48px parent screens), Burmese copy unchanged. (The caregiver portal follows `DESIGN.md` instead: owner chose 12px labels/captions there.)
- Check with `npm run astryx -- doctor` and the `npm run astryx -- docs is-my-code-good` review before a screen is done.
- Migration status and plan: `docs/acceptance/Astryx_Migration.md` (legacy `app/ui/theme.css`, `parent-chat.css`, `admin.css` are being removed screen by screen).
