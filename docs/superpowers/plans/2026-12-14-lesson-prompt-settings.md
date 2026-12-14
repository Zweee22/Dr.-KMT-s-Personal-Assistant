# Lesson Prompt Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins control AI lesson scope and safety via two editable prompts; category is only a label.
**Architecture:** Default prompt texts move to `lib/lesson-authoring-defaults.ts`; settings schema + SQL validator gain `scopeInstructions`/`safetyRules`; `generateExploreDraft` reads them from settings; route drops the app-name check.
**Tech Stack:** Next.js 16, Supabase Postgres, node:test + vm fakes, Astryx (admin).
**Spec:** `docs/superpowers/specs/2026-12-14-lesson-prompt-settings-design.md`

## Global Constraints
- Keys exactly `dailyPerCaregiver, dailyGlobal, categories, scopeInstructions, safetyRules`; text max 8000; defaults copied verbatim from today's prompt.
- Migration `supabase/migrations/20261214130000_lesson_prompt_settings.sql`; accepts old and new block shapes; not applied in this plan.
- Full checks before each commit (zz-preview moved out).

## Review Focus
- Stored settings with the old block (allowedTopics…) → resolve to defaults for the new keys, still restorable.
- Empty safety box → AI still gets server safeguards; publish checks still run.
- Default prompts produce the same instruction text as before (no behaviour change until edited).
- "Book a Grab taxi" under Google Maps → accepted (label only).

### Task 1: Defaults, schema, SQL
Files: create `lib/lesson-authoring-defaults.ts` (`DEFAULT_LESSON_SCOPE`, `DEFAULT_LESSON_SAFETY`); modify `lib/app-settings-schema.ts`; create migration + `supabase/tests/lesson_prompt_settings.sql`; tests `tests/app-settings.test.mjs`.
- [ ] RED: lessonAuthoring test expects new keys/defaults, rejects 8001-char texts and old keys in the TS validator; resolveStoredSettings of an old-shape block yields defaults. SQL test: old shape, new shape valid; 8001 chars, extra key invalid.
- [ ] GREEN, commit.

### Task 2: Prompt and route
Files: `lib/explore-draft-server.ts`, `app/api/explore/drafts/assist/route.ts`; tests `tests/explore.test.mjs`, `tests/explore-ai-authoring.test.mjs`.
- [ ] RED: instructions include edited scope text in place of the default and edited safety text after "Popup visuals"; default instructions still contain "Do not generate physical household" and "Consequential-action safety"; category text says label only; route accepts Grab taxi under google-maps.
- [ ] GREEN, commit.

### Task 3: Admin card + docs
- [ ] RED: card shows "Lesson scope instructions" and "Lesson safety rules" TextAreas with values/onChange and a warning; GREEN; ROADMAP + Admin_Settings + AI_Course_Authoring; commit.
