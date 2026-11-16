# Live database security audit — 16 November 2026

Read-only audit of the shared Supabase project (Session pooler, `postgres`, `READ ONLY` transaction) plus an outsider test with only the public (anon) key through the Supabase API. Closes the "needs live DB check" items in `docs/TAKEOVER_REVIEW.md` §6 / P0-adjacent finding #7–#8.

## Results

| Area | Finding | Status |
|---|---|---|
| Row-level security | Enabled on every `public` table | ✅ |
| Household tables (`health_info`, contacts, `home_services`, `memories`, `messages`, `reference_photos`) | Public key refused; policies: caregiver = owner + non-anonymous, parent = own profile (SELECT), restrictive approval guard on all | ✅ |
| New tables (`help_threads`, `help_messages`, `push_subscriptions`, `app_settings_versions`) | Public key refused | ✅ |
| Storage buckets | `care-companion-reference-photos` and `explore-lesson-media` private, 5 MB, image MIME allow-lists; restrictive anon guards | ✅ |
| Trusted functions | Every `SECURITY DEFINER` function in `public`/`private` has a fixed `search_path` | ✅ |
| Public views | None (no RLS bypass via views) | ✅ |
| **`public.profiles` grants to `anon`** | Table + column `SELECT` (names, date of birth, notes) granted to the public key. RLS showed **0 rows**, so no leak, but only one layer of protection | ⚠️ → **fixed** |
| `anon` EXECUTE on `enforce_reference_photos_limit`, `set_care_companion_updated_at` | Trigger functions; cannot be invoked meaningfully outside triggers | ℹ️ left as is |

## Fix applied (owner approval)

`supabase/migrations/20261116180000_revoke_anon_profiles.sql` — `REVOKE ALL ON TABLE public.profiles FROM anon` (also revokes column privileges). SHA-256 `9b869ead626a2232698d1ba1b7959280eccc666c3fbb532898952daaa0bbd913`, single transaction.
- Tested first in disposable Docker Postgres (anon table + column privileges removed; `authenticated` unchanged).
- Post-checks: `anon` has no table or column privilege; `authenticated` and `service_role` keep SELECT; outsider API request now **refused (401)** instead of "allowed, 0 rows"; server key still reads profiles; app pages respond.
- App impact: none — every app read of `profiles` uses a signed-in session (caregivers, and parents via their anonymous login, are role `authenticated`) or the service role.
- Undo: `GRANT SELECT, REFERENCES, TRIGGER ON TABLE public.profiles TO anon;`

## Note for future migrations
Supabase's default privileges can grant `anon`/`authenticated` access to newly created tables in `public`. Every new table must explicitly `REVOKE ALL … FROM PUBLIC, anon, authenticated` (as the Stage 2 migrations do) and grant only what is needed.
