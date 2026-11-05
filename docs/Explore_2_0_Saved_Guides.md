# Explore 2.0 Phase 1 — manually saved guides

## Scope

A learner explicitly saves a generated guide. No guide rows are created by generation, viewing, list loading, opening, or step navigation. There is no Recent Guides, progress tracking, automatic history, or localStorage persistence. Up to 30 snapshots belong to the stable learner profile, surviving logout/re-pairing. Existing one-identity-per-profile PIN behavior is unchanged; simultaneous device sessions are not enabled.

The starting screen lists saved titles. Guides reopen in the existing viewer at step one. Original content language controls Listen and illustration descriptions; interface controls use the current profile language. Back to Explore permits another task or saved guide. Save/Remove remains available at completion. Removing a saved guide retains the current in-memory viewer; it can be saved again explicitly.

## Provenance and authorization

Generation returns a snapshot envelope signed with HMAC-SHA-256, bound to the stable profile. A domain-separated signing key is derived from the existing server-only `COMPANION_ACCESS_CODE_HMAC_KEY`; no new secret or environment setting is introduced, and PIN verification is unchanged. The browser retains unsaved envelopes only in React memory. These signatures attest server generation, not factual correctness or current source verification. They do not expire while the key is unchanged; rotating the key invalidates unsaved envelopes. Already saved snapshots remain readable and receive fresh envelopes when opened.

The saved API checks the existing mapped learner session. Mutations check origin. No client profile ID establishes access. A streaming body bound and strict snapshot parser reject oversized, malformed, unsupported-source or non-guide snapshots. Only signed envelopes can reach the save RPC. The service-only save RPC rechecks identity under a profile row lock, preventing concurrent saves exceeding the cap and serializing with PIN remapping. Authenticated browser roles have SELECT/DELETE only, with mapped-learner RLS. There is no caregiver policy. No AI SDK, source retrieval, or AI admission is used by saved-guide operations.

Stored data: snapshot UUID/version, actual content language, resolved generation device, generation timestamp, guide text, safety notes, notices, historical source metadata and visual IDs. No raw task/clarification transcript is additionally stored. `saved_at` records explicit saving. The snapshot is bounded to 256 KiB (262144 bytes); PostgreSQL additionally checks its JSONB text representation. Original-generation validation is stricter than this ceiling. A primary UUID makes retries idempotent, including when the profile has reached 30 saves. Profile deletion cascades; logout and access-code replacement do not delete guides.

On reopen, sources retain historical timestamps; they are not fetched or presented as freshly checked. Visual IDs are rechecked against the current manifest, device, permission, status and review deadline. Ineligible/unknown/missing assets use the existing text fallback. Registered-source changes may require a versioned compatibility update for older snapshots; unsupported snapshots fail safely rather than being regenerated automatically.

## Changed implementation

- `app/assistant/explore.tsx`: save state, list/open/remove controls, existing viewer reuse and saved content language.
- `app/assistant/parent-chat.css`: small scoped layout/touch target rules.
- `lib/explore-copy.ts`: English/Burmese strings.
- `lib/explore-saved.ts`: shared snapshot/envelope/list types.
- `lib/explore-saved-server.ts`: signing, validation, bounded input and visual eligibility.
- `app/api/companion/explore/route.ts`: attach provenance envelope only for guides, without database writes.
- `app/api/companion/explore/saved/route.ts`: GET list/read, POST explicit save, DELETE explicit removal.
- `supabase/migrations/20261105120000_explore_saved_guides.sql`: one additive table/index/RLS/service-only function.
- `tests/explore-saved.test.mjs`, `tests/explore.test.mjs`: signature, validation, authorization/API and viewer interaction tests.
- `supabase/tests/explore_saved_guides.sql`: rollback-only disposable database tests.

No caregiver, PIN, Health, Home or chat implementation is modified. No dependency added.

## Validation and release status

The user reports that `20261105120000_explore_saved_guides.sql` was applied successfully to the existing Supabase project, with the expected SELECT and DELETE policies confirmed. This was not independently verified through a database connection by the agent. Do not rerun the migration or run fixture tests against Production.

Release checks: 196 Node tests, standard `npx tsc --noEmit`, ESLint, diff checks, and a fresh production build plus Sharp runtime/route-trace verification passed. The malformed ignored `.next/dev/types/validator.ts` was confirmed to be generated output. Only `.next/dev/types` was removed, then `npx next typegen` regenerated route types; no application-source workaround or TypeScript exclusion was needed. The build requires network access for the existing Google Fonts.

The user accepted proceeding without a separate database/runtime and approved committing, pushing to main and allowing the existing Vercel Production deployment. SQL tests are provided but were not executed. Actual RLS/grants, concurrent saves, payload/count limits, cascade and PIN-remapping races remain unverified through PostgreSQL execution. Synthetic-key tests confirmed unchanged PIN HMAC behavior and domain-separated, profile-bound saved-guide signatures. No new environment variables are needed.

After deployment, use a designated test learner to generate without saving, explicitly save, refresh/reopen at step one, log out/re-enter through PIN, and remove. Verify another learner and a caregiver cannot access the guide, saved operations leave the AI allowance unchanged, and original English/Burmese content controls Listen. Check small iPhone layout/VoiceOver plus existing caregiver login, Health/Home and chat. Live cross-device persistence and real-device audio/accessibility have not yet been verified. Existing single-identity-per-profile behavior is unchanged.

For application rollback, restore the previously successful Vercel deployment at commit `585c6ca1e765b20208b00417cb964498d21af279`. Leave the additive saved-guide table/function in place; the old application does not use them. Do not drop saved data or rerun migrations as part of an application rollback.
