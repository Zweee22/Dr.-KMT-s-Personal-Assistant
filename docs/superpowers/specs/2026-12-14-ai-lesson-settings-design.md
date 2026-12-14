# AI lesson creation settings — design

Owner decisions (14 Dec 2026): admins (the owner and the co-worker) can loosen or restrict AI lesson drafting from Administration without a developer. Controls chosen: **daily limits, allowed categories, also-allowed and blocked topics** (with a blocked-topic message). "Check strictness" was not chosen: the AI-output check stays a fixed rule (blocks real secrets, contacts and links only; PR #13). Teaching Slow Tech itself needs no switch: an admin adds it to "Also allowed topics". Approach and design approved.

## Intent
Caregivers' "Create with AI" (`/courses/create`, `app/api/explore/drafts/assist`) refused topics nobody could adjust, and its limits lived in Vercel environment variables. Admins need one place to tune it, with History and Restore.

## Approaches
1. **Chosen — a new optional block in the existing app settings** (`lessonAuthoring`), edited in a new Settings tab. Reuses versioning, History, Restore and the strict TS + SQL validators. Needs one forward migration teaching `private.app_settings_valid` the block.
2. Separate table and admin page — more code, no history.
3. Keep environment variables — not editable by admins.

## Design
**Settings block** `lessonAuthoring` (defaults = today's behaviour):
| Key | Type / range | Default | Meaning |
|---|---|---|---|
| `dailyPerCaregiver` | int 0–100 | 8 | 0 turns Create with AI off ("AI drafting is turned off by an administrator. You can continue manually.") |
| `dailyGlobal` | int 1–10000 | 100 | whole-app cap (builder's call: minimum 1, because `admit_explore_authoring` requires 1–10000) |
| `categories` | object, exactly the 8 category keys → boolean | all true | an off category is hidden from the AI topic list and refused by the server ("An administrator has turned off AI drafting for this category. You can continue manually."); manual lessons unaffected |
| `allowedTopics` | text ≤1000 | "" | extra topics the AI may teach (still digital teaching only) |
| `blockedTopics` | text ≤1000 | "" | topics the AI must decline |
| `blockedReply` | text ≤300 | "" | shown to the caregiver when a blocked topic is declined; empty → the AI's own reason |

**AI instructions:** the admin topic lists go into the caregiver-authoring rules as untrusted ADMINISTRATOR TOPIC SCOPE data that can widen or narrow topics only; all fixed safety rules (credentials, personal data, payment safety, health, no invented controls) still apply and win.

**Limits:** `authoringLimits()` reads settings instead of `EXPLORE_AUTHORING_DAILY_*` env vars (those stop being used).

**Admin UI:** Settings → new tab "AI lesson creation" (Astryx `SettingCard`s like the other tabs): two number inputs, eight switches, three text areas. Saved with the rest of the settings; History shows changes under `lessonAuthoring`.

**Database:** forward migration adds `private.settings_lesson_authoring_valid(jsonb)` and redefines `private.app_settings_valid` so `lessonAuthoring` is an optional root key (every earlier shape stays valid, so the deployed admin page keeps saving). Disposable Postgres test first; live apply only with owner approval, before merge.

## Non-goals
Per-caregiver limits, admin-editable locked safety rules, AI-output check strictness, changing manual lesson creation.

## Release
Release 12, branch `feature/ai-lesson-settings` on top of `release/2026-12-14-caregiver-public` (PR #13); merge after #13.
