# Caregiver Public Lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Approved caregivers can make a published course edition public (and withdraw it); it appears in the shared Public lessons list with "By {name}", and admins can withdraw it.

**Architecture:** One new table pins a course to one frozen private edition; two `SECURITY DEFINER` RPCs (caregiver via service role, admin via `is_explore_admin()`) write it. `lib/explore-public.ts` reads admin and caregiver public rows; the public lesson page and media route branch on `draftIdPattern`.

**Tech Stack:** Next.js 16, React 19, Supabase Postgres, node:test + node:vm fakes, Astryx (admin only), DESIGN.md portal classes elsewhere.

**Spec:** `docs/superpowers/specs/2026-12-13-caregiver-public-lessons-design.md`

## Global Constraints
- Migration file: `supabase/migrations/20261213120000_explore_caregiver_public.sql`, forward only, one transaction, `search_path=''`, ends with `NOTIFY pgrst, 'reload schema'`. **Never applied to the live DB in this plan** (owner approval step comes after).
- Caregiver ids match `draftIdPattern` (`lib/caregiver-draft-content.ts`); admin ids never do. Routes branch on that.
- A caregiver public row is shown only while its edition is `state='active'` and `privateEditionLesson(edition)` returns a lesson.
- Caregiver public pages hide "Make a copy" (`DraftStart`) and `HouseholdShare`.
- Copy: list/page "By {name}" (en), "{name} ရေးသားသည်" (my). Published-course note: "Anyone with the link can see this lesson and its pictures, with your name." Buttons: "Make public", "Withdraw from public".
- Portal UI follows DESIGN.md (`pt-*` classes only); admin UI uses Astryx.
- Before each commit: `node --test tests/*.test.mjs` · `node node_modules/typescript/bin/tsc --noEmit --incremental false` · `npm run lint` · `npm run build` (move `app/zz-preview` out temporarily) · `git diff --check`. Commit as `Nyan Lynn Htun <nlh.qwerty@gmail.com>`.

## Review Focus
- Caregiver archives the edition or its 90-day review date passes → lesson disappears from list, page 404s, images 404.
- Another caregiver (or a learner) calls the caregiver RPC for someone else's course → returns false, no row.
- Making v3 public while v2 is public → only v3 shown (one row per course).
- Image key from a different edition of the same course → media route 404.
- Unapproved/suspended caregiver → cannot make public.

---

### Task 1: Migration + disposable SQL test

**Files:**
- Create: `supabase/migrations/20261213120000_explore_caregiver_public.sql`
- Create: `supabase/tests/explore_caregiver_public_stubs.sql`, `supabase/tests/explore_caregiver_public.sql`

**Interfaces — Produces:**
- Table `public.explore_caregiver_public_editions(course_id text PRIMARY KEY, edition_id uuid NOT NULL REFERENCES public.explore_private_editions(id), owner_id uuid NOT NULL, language text NOT NULL CHECK (language IN ('en','my')), author_name text NOT NULL, published_at timestamptz NOT NULL DEFAULT now(), withdrawn_at timestamptz, withdrawn_by uuid)`. RLS on; REVOKE ALL from PUBLIC, anon, authenticated, service_role; GRANT SELECT to service_role.
- `public.set_caregiver_public_edition(p_owner uuid, p_course text, p_edition uuid, p_public boolean) RETURNS boolean` — EXECUTE to service_role only. Same approved-caregiver check as `manage_explore_private_edition` (lines 81–84 of `20261129130000_explore_private_editions.sql`). Make public: edition must have `owner_id=p_owner`, `course_id=p_course`, `state='active'`, `content->>'reviewDue' >= today (UTC)`; upsert with `author_name` = `private.caregiver_accounts.display_name`, `withdrawn_at=NULL`. Withdraw: set `withdrawn_at=now(), withdrawn_by=p_owner` where `owner_id=p_owner` and not withdrawn. Returns `FOUND`.
- `public.withdraw_caregiver_public_edition(p_course text) RETURNS boolean` — EXECUTE to authenticated; returns false unless `public.is_explore_admin()`; sets `withdrawn_at=now(), withdrawn_by=auth.uid()`.

- [ ] **Step 1: Write stubs** for plain `postgres:16`: roles anon/authenticated/service_role, `auth.users(id, is_anonymous, email_confirmed_at, deleted_at)`, `auth.uid()` reading `request.jwt.claim.sub`, `private.caregiver_accounts(auth_user_id, display_name, status)`, minimal `public.explore_private_editions(id, course_id, owner_id, language, state, content jsonb)`, `public.is_explore_admin()` returning `current_setting('test.admin', true)='on'`.
- [ ] **Step 2: Write the test** (DO block with asserts, ends `RAISE NOTICE 'explore_caregiver_public tests passed'`): owner makes active edition public → true, row has author_name; other caregiver same call → false; suspended owner → false; archived edition → false; expired reviewDue → false; making v2 public replaces v1 (one row, edition_id = v2); owner withdraw → true; admin withdraw (test.admin on) → true, non-admin → false; `authenticated` has no SELECT on the table and no EXECUTE on `set_caregiver_public_edition`.
- [ ] **Step 3: Run before migration exists** → fails. `docker run --rm -d --name cp -e POSTGRES_PASSWORD=x postgres:16`, then `psql` stubs → test. Expected: error, function does not exist.
- [ ] **Step 4: Write the migration.**
- [ ] **Step 5: Run** stubs → migration → test in a fresh container. Expected: `NOTICE: explore_caregiver_public tests passed`.
- [ ] **Step 6: Commit** `feat(db): caregiver public editions (not applied)`.

### Task 2: Reading caregiver public lessons

**Files:** Modify `lib/explore-public.ts`; Test `tests/explore-public-caregiver.test.mjs` (new; fakes for `server-only`, `./explore-cms`, `./explore-published`, `./explore-private`, `./caregiver-draft-content` per `tests/helpers`).

**Interfaces — Produces:**
- `publicLesson(db, language, id)` → for `draftIdPattern` ids reads `explore_caregiver_public_editions` joined to the edition (`edition:explore_private_editions(id,course_id,owner_id,version,language,state,content)`), returns `{ version, topic, guide, author?: string, editionId?: string }`.
- `publicCourses(...)` items gain `author?: string`; caregiver rows are merged after admin rows within the same paging loop (read both tables; order admin first, then caregiver by `published_at desc`).

- [ ] **Step 1: Failing tests:** `publicLesson` returns `author:"Daw Aye"` for an active eligible caregiver row; returns null when edition `state:"archived"`, when `withdrawn_at` set, when row language ≠ URL language, when `privateEditionLesson` returns null; `publicCourses` lists one admin + one caregiver item, caregiver item has `author`; when the caregiver-table query returns an error (table not yet migrated), `publicCourses` still returns the admin items and `publicLesson` for a caregiver id returns null.
- [ ] **Step 2: Run** `node --test tests/explore-public-caregiver.test.mjs` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS; full suite still passes.
- [ ] **Step 5: Commit** `feat(learn): read caregiver public lessons`.

### Task 3: Public page, list and media

**Files:** Modify `app/learn/[language]/[lessonId]/page.tsx`, `app/learn/public-catalogue.tsx`, `app/api/learn/[language]/[lessonId]/media/[key]/route.ts`; Test extend `tests/explore-public-caregiver.test.mjs`.

- [ ] **Step 1: Failing tests:** media route for caregiver id downloads `${editionId}/${key}` from `PRIVATE_EDITION_BUCKET` when key is in the public edition's steps; returns 404 for a key not in that edition; `CatalogueGrid` renders "By Daw Aye" for an item with `author` (and "Daw Aye ရေးသားသည်" for `language:"my"`), and nothing extra without `author`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement:** media route picks bucket/path by `draftIdPattern` (admin path unchanged; caregiver media need no `reviewed` flag beyond what publishing already set); page shows the author line under the meta line and omits `DraftStart`/`HouseholdShare` when `edition.author` is set; `CatalogueGrid` adds a `pt-meta` author line.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(learn): show caregiver public lessons with author`.

### Task 4: Caregiver Make public / Withdraw

**Files:** Modify `app/api/explore/private/[courseId]/route.ts`, `app/courses/published/[courseId]/page.tsx`, `app/courses/published/[courseId]/published-course.tsx`; Test extend `tests/published-course-language.test.mjs` (or new `tests/published-course-public.test.mjs`).

**Interfaces:** route accepts `action: "public"` / `"unpublic"` with `edition` (uuid) → calls `set_caregiver_public_edition(p_owner, p_course, p_edition, p_public)`; `true` → `{ok:true}`, `false` → 409 "This edition can't be made public. Reload and try again.". Page passes `publicEdition: string | null` (current non-withdrawn row's `edition_id`) to `PublishedCourse`.

- [ ] **Step 1: Failing tests:** latest eligible non-archived edition shows "Make public" and the note copy; when `publicEdition` equals it, shows "Withdraw from public" and a link to `/learn/{lang}/{courseId}`; archived/ineligible edition shows neither; route maps RPC false → 409.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** (new state in a new small component inside `published-course.tsx`'s file to respect order-based hook fakes).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(courses): caregivers can make an edition public`.

### Task 5: Admin withdraw list + docs

**Files:** Create `app/admin/explore/caregiver-public-list.tsx`, `app/api/admin/explore/caregiver-public/route.ts`; Modify `app/admin/explore/page.tsx`, `docs/ROADMAP.md`, `docs/Stage2_Burmese_Review.md`, `docs/Private_Household_Publishing.md` (activation section placeholder: file name + "not applied").

**Interfaces:** `GET` (admin only) → `{ items: { courseId, language, title, author, publishedAt }[] }` for non-withdrawn rows; `POST {courseId}` (same-origin, admin) → `withdraw_caregiver_public_edition` via `access.supabase.rpc`.

- [ ] **Step 1: Failing tests** (`tests/admin-caregiver-public.test.mjs`): non-admin GET → 403; POST cross-origin → 403; POST invalid id → 400; RPC false → 409; true → `{ok:true}`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (Astryx Table/List with a Withdraw button; check with `npm run astryx -- doctor`). **Step 4: Run** → PASS.
- [ ] **Step 5:** Full checks, commit `feat(admin): withdraw caregiver public lessons` + `docs: caregiver public lessons`.

### After the plan (owner gates, not tasks)
1. Owner approves live migration → read-only pre-checks → undo script (`DROP FUNCTION …; DROP TABLE …`) → apply once → post-checks → SHA-256 in `docs/Private_Household_Publishing.md`.
2. Ask before push; release PR; co-worker merges with "Create a merge commit". Apply the migration before merging; if the code deploys first, caregiver reads fail softly (Task 2) and only Make public errors.
