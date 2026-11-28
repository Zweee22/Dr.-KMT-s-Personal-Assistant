# Phase 1 Explore database boundary

The [forward migration](../supabase/migrations/20261128120000_explore_approved_access.sql) changes permissions and functions. It adds no tables, changes no saved records, and requires no backfill.

| Surface | Proposed access |
| --- | --- |
| `public.explore_saved_guides` | Browser roles lose direct read and delete access. The service-only read, save, and remove functions use the verified learner’s Auth user and profile mapping. Save and remove lock the profile row. |
| `public.explore_lesson_editions` | Existing CMS administrators keep direct reads through their existing Auth session and caregiver lifecycle guard. The service role receives read-only access to the columns the app needs. Learners and ordinary caregivers cannot read edition rows directly. |
| `storage.objects` for the `explore-lesson-media` bucket | Existing restrictive policies remain in place and the read predicate permits CMS administrators. The learner image route checks pairing, language, publication, review date, and reviewed media before the server downloads an object. Other buckets retain their existing policies. |

The database excludes pre-approval generated saves from the limit and from the new read and remove functions. The old generation route never supplied curated provenance. A curated marker is used for database bookkeeping. The application separately compares the snapshot with the reviewed built-in or exact published edition before returning its instructions. Previously approved snapshots that later expire still occupy a saved slot. Superseded CMS editions that remain within review can continue to open from a saved record.

All editions currently published through the CMS are platform-wide for paired learners in the matching language. Household-private courses and new public approval workflows have no access path in this migration. Before adding either audience, require an explicit audience and approval check in server catalog lookup, saved-guide revalidation, chat and featured discovery, and media delivery. Keep learner clients off the raw tables.

## Compatibility and release order

| Application | Database | Result |
| --- | --- | --- |
| Baseline | Baseline | Legacy learner generation and direct reads are still available. |
| Baseline | Phase 1 | The legacy app can still offer generated lessons. Its direct saved-guide and Storage reads lose access, and it lacks the server catalog grant path. Keep learner routes gated. |
| Phase 1 | Baseline | The new saved-guide functions and server catalog grant are missing. Direct reads still have the old permissions. Keep learner routes gated. |
| Phase 1 | Phase 1 | Both sets of controls are in place. Reopen traffic after authenticated smoke tests pass. |

1. Verify remote main still matches the reviewed baseline, prerequisites are present, CMS administrators can authenticate, and the server-only Supabase secret and snapshot-signing key are available. Confirm the actual method for gating learner traffic, including old deployments and API routes. Take a recovery point.
2. Build the candidate with the same configuration intended for release. Gate traffic, then apply the forward migration as the trusted owner. Wait for the API schema reload. Activate the matching application only after the database is ready. This order closes direct database reads first while keeping the incompatible old application away from learners.
3. Run the authenticated checks below against the deployed candidate, then reopen traffic. Stop with routes gated if either change or any smoke test fails. The app and migration must be approved and coordinated as one release.

## Outstanding release requirements

Authenticated Supabase HTTP, Auth, and Storage testing is deferred to the developer responsible for staging validation. These checks, the real learner and CMS journeys, and a staging cutover and rollback rehearsal remain release requirements. The 491 passing local application tests and disposable PostgreSQL migration and rollback tests are supporting evidence. Production approval is pending authenticated sign-off.


Use a disposable Supabase project with the prerequisite migrations, paired test learners from two households, an approved caregiver, and an approved CMS administrator. Use synthetic data and keep test credentials in the environment.

1. Run [database acceptance](../supabase/tests/explore_approved_access.sql) on the disposable database. It rolls back fixture writes. The [local bootstrap](../supabase/tests/explore_approved_access_stubs.sql) supplies base tables and Supabase role helpers for standalone PostgreSQL tests.
2. Run [CMS HTTP acceptance](../scripts/accept-explore-cms.mjs) with `CMS_ACCEPTANCE_PHASE1=YES` and `CMS_ACCEPTANCE_DISPOSABLE_TARGET=YES`, plus the existing explicit target and write confirmations. This uses real Auth tokens and retains immutable test editions in the disposable database. Verify administrator draft creation, changes, validation, preview, publication, edition browsing, and rejection of unauthorized changes. Verify the ordinary caregiver can open their own profile.
3. Through the authenticated learner app, open an approved built-in and a CMS lesson from Home or Explore. Verify a reviewed illustration and an uploaded CMS image. Save, reopen, resume, and remove an approved guide. Try an unmatched search and confirm the no-match message. Open checkpoint Help, listen to the approved explanation, and send a test message to the caregiver if Help is enabled. Verify it reaches the correct household.
4. With both learner sessions, check direct Supabase edition and saved-guide reads and direct private bucket downloads. Test the approved media through the app and deny unpaired sessions and expired or unreviewed media. Try another household’s saved-guide ID and a legacy generated guide ID through the app. Verify expired editions stay out of discovery and cannot reopen. Exercise the rollback sequence on staging before production approval.

## Rollback procedure

Keep learner traffic gated while diagnosing an unsuccessful cutover. Prefer a forward fix with the restrictive database permissions in place.

1. Stop traffic to the affected routes and select the matching pre-migration application revision. Restore that revision only in coordination with database rollback.
2. Use the [rollback SQL](../supabase/rollback/20261128120000_explore_approved_access.sql) only after an explicit decision to restore the previous access model. It restores prior function bodies and grants, removes the new functions and grant, and reloads the API schema. It preserves existing records and restores the former direct reads and quota, including legacy entries. Database rollback changes those direct permissions immediately, even during app maintenance.
3. Verify the application and database revisions match. Verify CMS publication, caregiver profile access, and learner search and saves. Public reopening under the baseline requires a separate decision because it restores the old learner content paths. Review the migration ledger before any later reapplication.
