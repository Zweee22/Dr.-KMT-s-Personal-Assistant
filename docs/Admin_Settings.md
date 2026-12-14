# Admin Settings — feature notes and activation

Prepared 14 November 2026. Branch `feature/admin-settings`. Nothing in this document has been applied to the live database.

## What it does

`/admin/settings` (administrators only) controls, at runtime:

| Tab | Settings | Enforced in |
|---|---|---|
| Features & notice | Web search, Explore (+ Help), card games, parent medications, voice input; notice banner (parents / caregivers / everyone) | API routes refuse with `feature_disabled`; parent UI hides the entry points; banner on parent screen and caregiver dashboard |
| AI models | Model (`gpt-4.1` / `gpt-4.1-mini`), longest reply, time limit — separately for chat, Explore generation, Explore Help | `app/api/chat`, `app/api/companion/explore`, `.../explore/adaptive` |
| Usage limits | AI messages per parent/day (0 = paused), transcriptions per parent/day, whole-app daily AI cap (0 = none), longest chat message | Daily limits: database functions (after Migration B). Message length: chat route + typing box |
| AI instructions | Persona & tone, extra guidance (chat). Locked safety rules shown read-only | `lib/buildContext.ts` → `composeCompanionInstructions()`; locked rules always last |
| History | Every save is a version (who, when, note); compare and restore | `public.app_settings_versions` (append-only) |

Defaults (`DEFAULT_APP_SETTINGS`) equal the values that were hard-coded before, so nothing changes until an administrator saves. Settings reach every server within about 60 seconds. If settings storage is missing or unreachable, the app keeps running on the last good value or the defaults.

Behaviour note: the default Companion instructions now include a `NON-NEGOTIABLE RULES` heading between the persona and the safety/health/time/privacy rules. The wording of every rule is unchanged.

## Activation (owner approval required for each migration)

1. Take a fresh database backup.
2. **Migration A** `supabase/migrations/20261114120000_app_settings.sql` — new objects only (table, triggers, validation and save/read functions). Until applied, the Settings page shows "Storage not installed" and saving is disabled.
3. **Before Migration B**, read the installed definitions and compare with `20261009170000` / `20261009180000`:
   ```sql
   SELECT pg_get_functiondef('public.admit_companion_ai_message(text,uuid)'::regprocedure);
   SELECT pg_get_functiondef('public.admit_companion_transcription(text,uuid)'::regprocedure);
   ```
   If they differ from the repository versions, reconcile before applying.
4. **Migration B** `supabase/migrations/20261114130000_configurable_usage_limits.sql` — replaces both admission functions (same signatures, grants and authorization checks), relaxes the old fixed maximums, adds the whole-app counter and the `usage_limits_configurable()` marker. The Usage limits tab unlocks automatically once the marker exists.
5. Smoke test: change chat reply length, show a notice, switch voice off → visible within ~60 s; restore the previous version.

## Tests

- Node: `tests/app-settings.test.mjs` (validator, cache/fallback, API, switches, locked rules) plus switch/settings tests in the chat, Explore and voice suites.
- SQL (disposable Docker Postgres only — never Production): `supabase/tests/app_settings*.sql` and `supabase/tests/usage_limits*.sql`; run order is in each file's header. Both passed on 14 November 2026 (Postgres 15).

## Activation record

**14 November 2026 — Migration A applied** to the shared Supabase project with explicit owner approval.
- File `20261114120000_app_settings.sql`, SHA-256 `c085b8843f9e63e86b29b7995d01b12f4324bd760856d794cf59d376557298f0`, applied once as `postgres` in a single transaction through the Session pooler (IPv4; the direct host is IPv6-only).
- Pre-checks (read-only): no existing objects with the new names; `private` schema, `is_explore_admin()`, two `explore_admins` rows and all roles present. No `supabase_migrations` history table exists, so this is recorded here rather than in CLI history.
- Backup note: the migration only creates new objects and changes no existing object or row; the prepared undo script drops exactly the created objects. No separate database backup was taken.
- Post-checks: RLS on; `save_app_settings` executable only by `authenticated` (admin-checked inside); `current_app_settings` only by `service_role`; no direct INSERT for any role; admin-only read policy; both immutability triggers present; table empty (app on defaults). Through the Supabase API the secret key can read settings and the public key is refused for read, history and save.

**Migration B prerequisite checked (14 November 2026):** the installed bodies of `admit_companion_ai_message` and `admit_companion_transcription` are identical to `20261009170000` / `20261009180000`; live CHECK constraints are `1–50` and `1–20`. Migration B is **not applied** yet.

**14 November 2026 — Migration B applied** with explicit owner approval, after the owner confirmed Migration A end to end (two test versions saved).
- File `20261114130000_configurable_usage_limits.sql`, SHA-256 `88c0235a2a90ad9c44f92b296b8045962068cae3a00d538a41f3b22c901f0404`, single transaction as `postgres` via the Session pooler.
- Pre-checks: Migration A present; no B objects existed; live function definitions unchanged since the earlier comparison; active limits 50 / 20 / no global cap (so no user-visible change on apply).
- Post-checks: admission functions executable only by `service_role`; both read `current_app_settings()` and keep their authorization checks; CHECKs relaxed to `submissions >= 1`; global counter table has RLS and no grants; `usage_limits_configurable()` callable by `authenticated` (Usage limits tab unlocked).
- Undo prepared: restores the saved original function definitions and the 1–50 / 1–20 constraints, drops the new table and marker.

## AI behaviour & knowledge controls (16 November 2026)

Admin → Settings → **AI behaviour** (Companion chat | Explore AI Help): persona, extra guidance, style (reading level, answer length, tone, emoji, reply language), focus/blocked topics with a reply, knowledge sources (chat: profile, health, contacts, home/internet/utilities, memories, reference photos, learning cards, web search, priority when sources disagree; Help: preferred name, home internet = provider + Wi-Fi network name), and **editable core safety rules** (owner decision) with "Reset to original". Composed by `lib/ai-behavior.ts`; switched-off caregiver data is not sent to the AI at all. Defaults reproduce the previous behaviour.

**16 November 2026 — Migration F applied** (`20261116200000_ai_behavior_settings.sql`, SHA-256 `10b2b9863026462afd695fa38cd910b377d63724c4359b0d191fda87b3e8c184`) with explicit owner approval; single transaction via the Session pooler. Replaces `private.app_settings_valid` (accepts the new `behavior` section and every previously saved shape) and adds four private helper checks. Pre/post-checks: no name collisions; saved versions 1–4 valid before and after; helpers not executable by `authenticated`; a document with `behavior` accepted. Undo restores the previous validator definition and drops the helpers. Docker test: `supabase/tests/ai_behavior.sql`.

## Lesson photos switch (16 November 2026)

New feature switch **Explore lessons: caregiver photos** (`features.lessonPhotos`, default **off**). When on, a lesson step can show the parent's own reference photo (one the caregiver ticked "Use in lessons") above the lesson's example image. Matching is by keywords and synonyms, with no AI and no quota. See `lib/lesson-photo-match.ts`.

**16 November 2026 — Migration G applied** (`20261116220000_lesson_photos.sql`, SHA-256 `b83f771e4642f97009d29d7955fc917856fff00866cbc3487917dd6f4106a3ed`) with explicit owner approval, in a single transaction via the Session pooler. It adds `reference_photos.use_in_lessons boolean NOT NULL DEFAULT true` and replaces `private.app_settings_valid`, which now accepts the 8-key features object as well as the older 7-key and 5-key shapes.
- **Pre-checks:** the column didn't exist yet; 4 photos; saved versions 1–4 valid.
- **Post-checks:**
  - All 4 photos have `use_in_lessons = true`.
  - Versions 1–4 are still valid.
  - The latest version with `lessonPhotos: false` is accepted, and a non-boolean value is rejected.
  - `authenticated` can read and update the column (still limited by the existing RLS).
- **Undo:** restores the previous validator and drops the column. It's only safe while no saved version contains `lessonPhotos`.
- **Docker test:** `supabase/tests/lesson_photos.sql`.

## Caregiver photo settings (17 November 2026)

**Migration H applied** (`20261117090000_photo_sharing.sql`, SHA-256 `8c329cc5e436bee605213f9eff874f41b21d92d8887ff6f6c4675f7ccfacfa77`) with explicit owner approval, in a single transaction via the Session pooler.
- **What it adds:**
  - `reference_photos.share_group`, which marks linked copies of one photo across a caregiver's two people. Each copy lives in its own person's folder, so every existing security rule still applies.
  - `profiles.lesson_photos` (default on), the per-person "show photos in lessons" switch, with SELECT and UPDATE column grants for `authenticated`.
  - No policy changes.
- **Pre-checks:**
  - Neither column existed yet.
  - 6 profiles, 4 photos.
  - Only the caregiver policy allows profile updates, and it blocks anonymous (parent) sessions.
- **Post-checks:**
  - All 4 photos are unshared.
  - All 6 profiles have the switch on.
  - `authenticated` can read and update the switch; `anon` cannot.
  - The index exists.
- **Undo:** unlinks shared copies (each copy stays as an ordinary photo) and drops the switch.
- **Docker test:** `supabase/tests/photo_sharing.sql`.

## Lesson voice (AI text-to-speech) — activation record (5 December 2026)

Admin → Settings → Features & notice → **Lesson voice**: on/off, model (`gpt-4o-mini-tts`, `tts-1`, `tts-1-hd`), voice, style (Calm instructor / Patient guide / Tutorial narrator / custom text; `gpt-4o-mini-tts` only), speed 0.75–1.25, new clips per person per day (0–500, default 100) and overall per day (0–20000, default 2000; admin Try clips don't count toward it), **▶ Try this voice**, price guide (checked 5 Dec 2026) and "This month" spend estimate. Each clip is generated once per text + voice settings, stored in the private `lesson-voice` bucket and replayed for everyone. Design: `docs/superpowers/specs/2026-12-05-lesson-voice-design.md`.

- **Migration:** `supabase/migrations/20261205120000_lesson_voice.sql`, SHA-256 `29a673d36508e78ab274149fc52e9678191b590168c4ee9eab560dea90680700`. Owner-approved, applied once as `postgres` through the Session pooler, in one transaction.
- **Pre-checks (read-only):** `private.app_settings_valid` identical to the `20261116220000_lesson_photos.sql` version; no `lesson-voice` bucket, tables, functions or policies; the current settings version valid.
- **Post-checks (read-only):**
  - The four RPCs are `SECURITY DEFINER`, ACL `{postgres=X, service_role=X}`; `authenticated` and `anon` cannot execute them.
  - `authenticated` cannot read `lesson_voice_usage` or use its id sequence; `anon` cannot use the sequence or read `lesson_voice_daily_plays`.
  - 5 restrictive `lesson_voice_*_guard` storage policies; bucket private, 5 MiB, `audio/mpeg`.
  - The current settings version is still valid, and also valid with the default `voice` block added.
- **Order:** the database change must be live before the app that saves `voice` is deployed (otherwise admin settings saves fail). Done before the release PR.
- **Undo:** see the migration header.
- **Docker test:** `supabase/tests/lesson_voice.sql` (with `supabase/tests/lesson_voice_stubs.sql`).

## AI lesson creation settings (14 December 2026) — activation record
Owner-approved design (`docs/superpowers/specs/2026-12-14-ai-lesson-settings-design.md`). Settings → **AI lesson creation**: AI drafts per caregiver per day (default 8, 0–100; 0 = off), per day for the whole app (default 100, 1–10,000), the categories AI may draft (all on), extra allowed topics, blocked topics and the blocked-topic message. Replaces the `EXPLORE_AUTHORING_DAILY_*` environment variables. Fixed safety rules always win.

Owner-approved. `supabase/migrations/20261214120000_ai_lesson_settings.sql`, SHA-256 `a1750989159b56c01f60d485f30d10e5b7ff90de8ecc39f56e0a040234f5a6a8`, **applied once on 14 Dec 2026** as `postgres` through the Session pooler in its own transaction. Pre-checks (read-only): live `app_settings_valid` body identical to `20261205120000_lesson_voice.sql`; `settings_lesson_authoring_valid` absent; helper functions present; latest settings version 11 valid; no version contains `lessonAuthoring`. Post-checks (read-only): new function present (`search_path=""`, no EXECUTE for anon/authenticated); all 11 saved versions still valid; version 11 plus the default block valid; `dailyGlobal` 0 rejected. It adds `private.settings_lesson_authoring_valid(jsonb)` and redefines `private.app_settings_valid` so `lessonAuthoring` is an optional block (every earlier shape stays valid). **Apply before merging Release 12:** the new admin page always saves the block, so without the migration every settings save is refused. Disposable test: `caregiver_help_stubs.sql` → `lesson_voice_stubs.sql` → the app_settings, caregiver_help, ai_behavior_settings, lesson_photos and lesson_voice migrations → this migration → `supabase/tests/ai_lesson_settings.sql` (and `lesson_voice.sql` still passes). Pre-check: the live `app_settings_valid` body equals the one in `20261205120000_lesson_voice.sql`. Undo: re-run the `app_settings_valid` definition from `20261205120000_lesson_voice.sql` (after checking no saved version contains `lessonAuthoring`), then `DROP FUNCTION private.settings_lesson_authoring_valid(jsonb);`.

## Lesson prompt settings (14 December 2026) — activation record
Owner-approved design (`docs/superpowers/specs/2026-12-14-lesson-prompt-settings-design.md`). `lessonAuthoring` gains `scopeInstructions` and `safetyRules` (≤ 8000 characters each; defaults in `lib/lesson-authoring-defaults.ts`, copied verbatim from the earlier fixed prompt) in place of `allowedTopics`, `blockedTopics`, `blockedReply`.

Owner-approved. `supabase/migrations/20261214130000_lesson_prompt_settings.sql`, SHA-256 `73d82a9dedff9e270c653b14bf74ec6f6be2caf00b628074863aa0b7cef6b72f`, **applied once on 14 Dec 2026** as `postgres` through the Session pooler in its own transaction. Pre-checks (read-only): live `settings_lesson_authoring_valid` body identical to `20261214120000_ai_lesson_settings.sql`; latest saved version 11 has no `lessonAuthoring`. Post-checks (read-only): `search_path=""`, no EXECUTE for authenticated; version 11 + new block valid, + Release 12 block valid, 8001-character safety text rejected; all 11 saved versions still valid. Replaces only `private.settings_lesson_authoring_valid(jsonb)`; it accepts the new block and the Release 12 block. **Apply before merging:** the admin page then saves the new block, which the Release 12 validator refuses. Disposable test: the order in `supabase/tests/lesson_prompt_settings.sql`'s header (`ai_lesson_settings.sql` and `lesson_voice.sql` still pass). Undo: re-run `settings_lesson_authoring_valid` from `20261214120000_ai_lesson_settings.sql` (after checking no saved version contains `scopeInstructions`).
