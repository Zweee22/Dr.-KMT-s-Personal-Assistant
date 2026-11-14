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
