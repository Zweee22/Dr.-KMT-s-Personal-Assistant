# Care Companion — Takeover code review

Date: 14 November 2026 · Baseline: `de82f02` + branch `stage1/auth-passwords` · Method: three independent read-only reviews (architecture & quality, security & authorization, tests/reliability/ops), key claims re-verified by hand. No live database access (see §6).

## 1. Verdict

**The core design is solid and security-conscious, but the codebase is hard to change safely.**

- ✅ **Authorization model is sound.** Every household-data API checks identity server-side; parent identity comes only from the server-side mapping; trusted SQL functions use empty `search_path` and re-check the actor; pairing/PIN/logout flows are careful. No cross-household leak was found.
- ⚠️ **Privacy & cost gaps in AI chat**: conversations containing health data are stored at OpenAI by default, and chat input/history has no size or spend ceiling.
- ⚠️ **No safety net for change**: no CI, no formatter, no integration/E2E tests, silent error handling, no monitoring.
- ⚠️ **Maintainability**: much of the code is compressed into very long one-line statements (322 lines >300 chars across 67 files, 12 lines >1,000 chars), plumbing is copy-pasted per route, and three different authorization helpers exist.

Size: ~203 tracked code files, ~18k lines (≈1.24M chars — compressed lines make line counts understate size by ~1.5×). 346 tests pass; TypeScript strict, ESLint clean, no `any`.

## 2. What is done well — keep it

- Parent identity from `end_user_auth_id` only; client profile IDs are never trusted. Caregiver mode needs approval **and** ownership.
- Pairing: admission counted before PIN check; 256-bit pairing secret; HMAC PIN verifier; one mapped identity per profile; orphan anonymous identities cleaned up.
- Service-role client always preceded by a session check, and DB functions re-check the actor.
- Restrictive approval guards on household tables and Storage; caregivers cannot write the parent mapping column.
- Explore source fetching: fixed allow-list, `redirect:"error"`, size + time caps (no SSRF); fetched text marked untrusted in prompts.
- Uploads: streaming body limits, Sharp signature/format/pixel checks, server-generated storage keys, `nosniff` + sandbox CSP on media.
- Medication mutations are idempotent (`requestId`); clients use abort timeouts.
- Generic error messages; no secrets in client bundles; `server-only` on privileged modules.

## 3. Findings (prioritized)

### P0 — fix first (privacy, cost, security; small changes)

| # | Finding | Evidence | Fix | Effort |
|---|---|---|---|---|
| P0-1 | **Chat stores conversations at OpenAI.** Explore uses `store:false`; chat doesn't, and relies on `previous_response_id` (needs stored responses). Each request carries health conditions, medications, allergies, contacts, address, memories, 100 messages and photos. | `app/api/chat/route.ts:419-425, 461-468` vs `explore/route.ts:66` | Set `store:false`; pass the tool-round input/output items back instead of `previous_response_id`. Note in ethics/data-processing docs. | M |
| P0-2 | **No size/spend ceiling on chat.** Message up to 100,000 chars, stored and replayed in 100-message history; tool round re-bills context; quota is 50 requests/profile/day and caregivers can create unlimited profiles. | `chat/route.ts:15, 337, 294`; migration `20261009170000` | Cap message ≈4k chars; budget history by characters/tokens; per-caregiver + global daily caps; **set an OpenAI project budget/alert now** (dashboard). | S–M |
| P0-3 | **Two state-changing routes skip the same-origin check**: chat (multipart = no CORS preflight) and companion-access (sets/revokes parent PIN; also unbounded `request.json()`). | `app/api/chat/route.ts:325`; `app/api/profiles/[profileId]/companion-access/route.ts:66-116` | Add origin check + JSON content-type + 1 KB streaming limit (same as redeem route). | S |
| P0-4 | **No global security headers** — only `/companion/*` has any. Admin approve/suspend are single clicks → clickjacking possible. | `next.config.ts:15-24` | Global `frame-ancestors 'none'` / X-Frame-Options, nosniff, Referrer-Policy, HSTS; CSP after (see `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`). | S |

### P1 — engineering foundation (make change safe)

| # | Finding | Fix | Effort |
|---|---|---|---|
| P1-1 | **No CI / automated gate**; no `test`/`typecheck` scripts; push to `main` deploys Production. | GitHub Action: tests, tsc, lint, build+Sharp on every PR; `npm test`, `npm run typecheck`; branch protection on `main`. | S |
| P1-2 | **Compressed code** in security routes (e.g. `api/companion/explore/route.ts` 117 lines/21.6k chars; `admin/explore/lesson-cms.tsx` 24k chars) — unreviewable diffs. Mixed quote styles. | Add Prettier; one reformat commit listed in `.git-blame-ignore-revs`. **Coordinate with the other developer first** (touches nearly every file → merge conflicts). Some source-text tests may need updating. | S (+coordination) |
| P1-3 | **Silent failures, no observability**: every route ends in bare `catch {}` → generic 503; 5 `console.*` calls total; no Sentry, no health check. | Small redacted logger (route, error class, request id — never message text/photos/links) in every catch; Sentry; `/api/health` checking env + required RPCs; metrics for quota denials, AI timeouts, CMS fallback. | S–M |
| P1-4 | **Duplicated HTTP plumbing**: 14 local `json()` helpers, 10 hand-written body readers, 6 unbounded `request.json()`, 4 `new OpenAI()` with different timeouts, `"gpt-4.1"` in 4 places, 7 copies of the UUID regex. | `lib/http.ts` (`json`, `readJsonBody({maxBytes})`, validators, origin wrapper) and `lib/openai.ts` (client + model config). Migrate routes gradually. | M |
| P1-5 | **Three authorization patterns** (`resolveCompanionAccess`, `resolveExploreAdmin`, inline `authorizeCaregiver`); admin UUIDs hard-coded in `lib/explore-admin.ts:4`; misleading names (`isSameOriginCompanionRequest` guards admin routes). | One `lib/auth` with `requireCaregiverForProfile`, `requireLearner`, `requireAdmin`. | M |
| P1-6 | **Onboarding gaps**: README is create-next-app boilerplate; package named `survival-toolkit`; no `.env.example` (and `.gitignore` `.env*` would ignore one); no reproducible DB (`supabase/config.toml` absent, migrations lack baseline). | Real README; `.env.example` + `!.env.example`; schema baseline dump from live DB → local Supabase. | S / M |
| P1-7 | **Brittle tests**: each of 33 files has its own TS loader + fake React keyed on `useState` call **order**; unmocked imports become `undefined` and can make failure tests pass falsely; ~7% are source-text/SQL string checks; coverage of source can't be measured. | Shared `tests/helpers/`; replace string checks with behavior checks; later consider Vitest (real module mocking + coverage). | S–M → L |
| P1-8 | **Doc sprawl**: 44 docs / ~9k lines; ~half historical; `CARE_COMPANION_MASTER.md` predates CMS/admin. | `docs/README.md` index; move historical docs to `docs/archive/`. | S |

### P2 — hardening & structure (schedule alongside features)

| # | Finding | Fix |
|---|---|---|
| P2-1 | Pairing limiter is **global** (100 attempts/15 min app-wide, migration `20261005140000:59`) → a script can lock every parent out of pairing. Password recovery has no app-level throttle (can exhaust email quota). | Per-IP edge rate limiting (Vercel firewall/KV); alerts. |
| P2-2 | 4-digit PINs allowed; no caregiver alert on repeated failures. | Require 6 digits or lockout + notify. |
| P2-3 | Change password re-verification is client-side only; other sessions stay signed in. | Enable Supabase "Secure password change"; `signOut({scope:'others'})` after change. |
| P2-4 | Chat "my name is …" silently renames the profile (caregiver mode). | Remove or make explicit. (`chat/route.ts:372-382`) |
| P2-5 | Web search enabled by keyword in the same request as private context; markdown links unrestricted → data-exfiltration-by-link risk. | Strip/allow-list links; keep web search out of private-context requests. |
| P2-6 | Clock with seconds inside `instructions` defeats prompt caching. | Move time to the latest user turn. |
| P2-7 | Explore spends quota before a no-AI clarification; no `maxDuration` on long routes (chat 90 s, explore 55 s). | Admit quota right before the model call; `export const maxDuration`. |
| P2-8 | Reference-photo upload = two non-atomic browser steps (orphan rows count toward the 10-photo cap); images decoded several times. | Server/signed-URL upload with finalize RPC; validate once; store display copy at upload. |
| P2-9 | Two approval sources (`private.approved_caregivers` vs `caregiver_accounts`) used by different functions. | Point medication/AI-limit functions at `caregiver_accounts`. |
| P2-10 | **No erasure path** for accounts/profiles/messages; backups not documented. Anonymous users accumulate. | Reviewed erasure RPC (rows + Storage + OpenAI); backup/restore runbook; anonymous-user cleanup. |
| P2-11 | Oversized components/routes: `health-healthcare-section.tsx` (702 lines), `assistant-client.tsx`, `explore.tsx` (24 `useState`), `api/chat/route.ts` (501 lines). Dashboard writes several tables directly from the browser; no generated DB types (50 `as` casts). | Split with tests first; `supabase gen types`; per-domain data modules. |
| P2-12 | Dead code: `lib/supabase.ts` unused; template SVGs in `public/`. | Delete. |
| P2-13 | Admin guard only in `app/admin/layout.tsx` (APIs re-check, so no leak). | Add guard per admin page. |

## 4. Test suite at a glance

346 tests: ~58% behavioral (real source + fakes), ~35% pure unit, ~7% source-text/SQL string checks. **No integration or E2E tests.** Untested critical paths: real Supabase RLS/RPC/Storage/JWT; reference-photo upload/replace/delete; caregiver health and medication UI; OpenAI timeout/partial-failure behavior; full browser flow (pair → PIN → chat → voice → logout); signup → approval → recovery with real email.

## 5. Recommended order

1. **P0 hotfixes** (one small PR each): P0-3, P0-4, P0-2 caps, P0-1 `store:false`. Owner sets the OpenAI budget alert today.
2. **Foundation**: P1-1 CI → P1-2 Prettier (coordinated) → P1-6 README/.env.example → P1-3 logging → P1-8 docs index.
3. **Shared libraries** (`lib/http`, `lib/auth`, `lib/openai`) and shared test helpers, migrating routes as they are touched.
4. **Then features** (Roadmap Stages 2–4), each built on the shared libraries with E2E smoke tests added as they land.
5. P2 items scheduled alongside related feature work; live-DB items after §6.

## 6. Needs a live database check (requires Session pooler connection)

> **Done 16 Nov 2026** — see `docs/acceptance/Security_Audit_2026-11-16.md`: storage buckets private with limits ✅; `anon` SELECT on `profiles` found (0 rows visible) and revoked ✅; no permissive `public`/`anon` policies on household tables ✅.

- Grants/policies for `anon`/`public` on hand-made tables (`profiles`, `health_info`, `messages`); `anon` may still hold `SELECT` on `profiles`. Any permissive `TO public` policy would bypass the restrictive guards (which apply `TO authenticated`).
- Storage buckets: `public=false`, `allowed_mime_types`, size limits.
- Installed functions/triggers vs migration files; migration history.
