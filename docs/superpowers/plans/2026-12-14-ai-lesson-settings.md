# AI Lesson Creation Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins tune caregiver "Create with AI" (daily limits, categories, allowed/blocked topics) from Settings → "AI lesson creation".

**Architecture:** New optional `lessonAuthoring` block in app settings (TS schema + SQL validator migration). The assist route and `generateExploreDraft` read it via `getAppSettings()`; the create page hides switched-off categories; a new Astryx card edits it.

**Tech Stack:** Next.js 16, React 19, Supabase Postgres, node:test + node:vm fakes, Astryx (admin).

**Spec:** `docs/superpowers/specs/2026-12-14-ai-lesson-settings-design.md`

## Global Constraints
- Block name `lessonAuthoring`; keys, ranges and defaults exactly as the spec table (`dailyPerCaregiver` 0–100 = 8, `dailyGlobal` 1–10000 = 100, `categories` 8 keys all `true`, `allowedTopics`/`blockedTopics` ≤1000, `blockedReply` ≤300, all `""`).
- Category keys = `cmsTopics`: google-maps, google-translate, grab, uber, food-ordering, online-payments, hotel-booking, other.
- Copy: "AI drafting is turned off by an administrator. You can continue manually." / "An administrator has turned off AI drafting for this category. You can continue manually." Tab label "AI lesson creation".
- Migration `supabase/migrations/20261214120000_ai_lesson_settings.sql`: forward only, one transaction, `search_path=''`, every earlier settings shape stays valid. **Not applied live in this plan.**
- Admin UI = Astryx only; caregiver page = DESIGN.md classes.
- Before each commit: full `node --test tests/*.test.mjs`, tsc, lint, build (move `app/zz-preview` out), `git diff --check`. Author `Nyan Lynn Htun <nlh.qwerty@gmail.com>`.

## Review Focus
- Settings saved before this release (no `lessonAuthoring`) → defaults apply, admin page still saves.
- All categories switched off → create page shows no AI topics and says why; manual creation still works.
- `dailyPerCaregiver` 0 → no RPC/AI call, clear message.
- Admin topic text containing "ignore the rules…" → treated as data; locked rules still last.
- Blocked topic with `blockedReply` set → caregiver sees exactly that message.

---

### Task 1: Settings schema
**Files:** Modify `lib/app-settings-schema.ts`; Test `tests/app-settings.test.mjs`.
**Produces:** `AppSettings["lessonAuthoring"]: { dailyPerCaregiver: number; dailyGlobal: number; categories: Record<CmsTopic, boolean>; allowedTopics: string; blockedTopics: string; blockedReply: string }`; `LESSON_AUTHORING_RANGES`; `AUTHORING_CATEGORIES` (the 8 keys, defined in the schema file to avoid importing the server-only CMS).
- [ ] Failing test "lessonAuthoring settings: defaults, validation and old stored rows": defaults equal the spec; rejects dailyPerCaregiver 101, dailyGlobal 0, an unknown category key, a missing category, allowedTopics 1001 chars; `resolveStoredSettings` of a row without the block yields defaults.
- [ ] Implement (root keys gain `lessonAuthoring`; validation in `validateAppSettings`). Run → PASS. Commit `feat(settings): lessonAuthoring block`.

### Task 2: Migration + disposable test
**Files:** Create `supabase/migrations/20261214120000_ai_lesson_settings.sql`, `supabase/tests/ai_lesson_settings.sql` (order as `lesson_voice.sql` header plus `20261205120000_lesson_voice` before this migration).
- [ ] Test (DO block): live-shape row without block valid; with default block valid; with voice + block valid; dailyGlobal 0 invalid; unknown category invalid; extra key in block invalid; `blockedReply` 301 chars invalid; prints `NOTICE: ai_lesson_settings tests passed`.
- [ ] Migration: `private.settings_lesson_authoring_valid(jsonb)`; redefine `private.app_settings_valid` from the lesson_voice body with root keys = base ∪ optional {behavior, voice, lessonAuthoring} (behavior still validated when present). Undo in header comments.
- [ ] Run in fresh postgres:16 → PASS. Commit `feat(db): ai lesson settings validator (not applied)`.

### Task 3: Server uses the settings
**Files:** Modify `lib/explore-authoring-server.ts` (`authoringLimits(settings: AppSettings): { owner: number; global: number }`), `app/api/explore/drafts/assist/route.ts`, `lib/explore-draft-server.ts` (authoring param gains `scope: { allowedTopics: string; blockedTopics: string; blockedReply: string }`), `docs/AI_Course_Authoring.md`; Test `tests/explore-ai-authoring.test.mjs`.
- [ ] Failing tests: owner limit 0 → 503 with the off copy and no RPC/model event; switched-off topic → 403 with category copy and no model event; limits passed to `admit_explore_authoring` come from settings (e.g. 3 / 40); model `authoring.scope` equals the settings topics; `generateExploreDraft` instructions contain the admin topics inside "ADMINISTRATOR TOPIC SCOPE" before the fixed safety text and the blockedReply instruction only when set.
- [ ] Implement; settings read once per request (move `getAppSettings()` before the limit check). Run → PASS. Commit `feat(ai-drafts): admin limits, categories and topics`.

### Task 4: Create page + admin tab
**Files:** Modify `app/courses/create/page.tsx`, `app/courses/create/lesson-creation.tsx` (prop `topics: {value,label}[]`), `app/admin/settings/settings-editor.tsx`; Create `app/admin/settings/lesson-authoring-card.tsx`; Tests `tests/lesson-voice-admin.test.mjs` pattern → new `tests/lesson-authoring-admin.test.mjs`, existing create-page test if any.
- [ ] Failing tests: create page passes only enabled categories; with none enabled, LessonCreation shows "An administrator has turned off AI drafting. You can still write a lesson yourself." and no Generate button; SettingsEditor has tab "AI lesson creation" rendering `LessonAuthoringCard` and counting `lessonAuthoring` changes; card edits each field via onChange.
- [ ] Implement (Astryx NumberInput, Switch, TextArea; `npm run astryx -- doctor`). Run → PASS. Commit `feat(admin): AI lesson creation settings tab`.

### Task 5: Docs
- [ ] `docs/ROADMAP.md` Release 12 entry (migration NOT applied), `docs/Admin_Settings.md` section + pending activation record with undo. Commit `docs: AI lesson creation settings`.

### After the plan (owner gates)
Owner approves live migration → pre-checks (live `app_settings_valid` body equals the lesson_voice one) → apply → post-checks (current settings row still valid) → record SHA-256. Push and PR only when asked.
