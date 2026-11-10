# Care Companion administration — local implementation

Prepared 10 November 2026. Application code remains local. **The lifecycle migration was explicitly approved and applied on 10 November 2026; see the activation record below.** No test registration, caregiver status transition, password-reset email, commit, push or deployment was executed. Vercel protection is unchanged.

## Audit findings

Read-only inspection of project `hzaqjvplsbtfpzomrqme` found two permanent accounts, both CMS administrators and enabled entries in `private.approved_caregivers`; no other permanent accounts exist. Anonymous parent identities are separate (45 at audit time). One saved English CMS draft exists. No record was recreated or edited during the audit.

Caregiver email/password signup and login use Supabase Auth and SSR cookies. Parent QR/PIN entry uses anonymous Auth and the stable `profiles.end_user_auth_id` mapping. Caregiver ownership is `profiles.caregiver_id`; optional `family_id` represents household association. Dashboard and caregiver APIs already call `is_approved_caregiver`; sensitive service-only medication/allowance functions additionally lock/read the legacy approval registry. These existing checks are reused, not replaced with client navigation rules.

The live `is_approved_caregiver` helper checks enabled legacy approval and a confirmed non-anonymous identity. A Before User Created allowlist hook function exists; whether it is activated in Auth settings was not independently verified. Several live profile/health/conversation/household-data policies check ownership but do not themselves include approval. The prepared migration therefore adds restrictive status gates to existing policies rather than assuming the historical approval-enforcement migration was applied. Never bulk-apply old pending migrations.

## Administration routes

- `/admin`: two navigation options, Explore Lessons and User Management; caregiver dashboard has an Administration link only for the two approved administrators.
- `/admin/explore`: existing simplified Create Lessons / Edit Lessons / Review Drafts workflow.
- `/admin/users`: paginated permanent caregiver registrations with status filter, display name, email, registration date, email confirmation, and counts of parent profiles/household associations. No health content, parent names, conversation contents, private media or links into unrelated households are returned.
- `/auth/reset-password`: isolated private recovery-link flow; does not reuse or overwrite normal caregiver or parent session cookies.

The shared `/admin` layout and every admin API independently authenticate. Both the application resolver and prepared database helper pin administrator authority to the two existing Auth UUIDs plus existing membership. There is no public promotion or role-edit endpoint. No additional account has been created.

## Review Drafts correction

The local route already existed and the read-only database count confirmed a draft. The earlier library fetch combined draft and edition requests; an unrelated edition-query error could hide otherwise valid drafts, and loading failures had no dedicated retry state. The UI now requests `library=drafts`, and the existing GET API queries drafts independently. Errors show Retry rather than an empty-list claim. Draft rows include last modified date; Continue Editing, Preview and confirmed Delete Draft retain revision checks. Searches still traverse paginated results. `/admin` and `/api/admin` are added to the existing Supabase session-refresh proxy so expired admin cookies receive the same refresh handling as caregiver routes. No data migration/recreation is needed for drafts.

Offline endpoint/component tests cover the corrected path. A real authenticated browser trace of the reported failure was unavailable; these corrections must still be confirmed in the owner's browser. Do not claim the exact original deployed failure was reproduced.

## Minimal caregiver lifecycle

The new private `caregiver_accounts` table stores only account management metadata: Auth UUID, display name, Pending/Approved/Rejected/Suspended status, protected-admin flag, optimistic revision, updater/time and password-recovery request time. It is not a caregiver/parent household profile and grants no ownership of an existing family. It has no direct browser/service/Auth-admin table grants; trusted-owner functions handle the narrow operations.

Only the two already approved administrators are seeded Approved and protected. Other pre-existing permanent users are **not silently assigned a status**: installation aborts if any appear between audit and activation. Re-audit then obtain an explicit mapping decision; the proposed policy is to retain independently verified existing approved access and review every other existing account individually. Do not automatically approve everybody or silently suspend legacy caregivers.

After approved installation, normal new permanent signup creates Pending atomically through an Auth trigger, ignoring client role/status metadata. Genuine anonymous parents are skipped. The existing Before User Created function is revised to permit valid permanent registration, not caregiver access, and to continue permitting genuine anonymous creation; no hook setting is toggled. Existing email confirmation remains required for protected access.

Administrators may Approve Pending/Rejected, Reject Pending, Suspend Approved, Reactivate Suspended and edit display names. Transitions require the expected revision and row lock. Protected administrators cannot be demoted or deleted, including through the metadata-table trigger. No account-delete or email-change feature is implemented. All UI actions require confirmation. Admins can edit their display names without editing household/parent records.

Approval/reactivation and suspension/rejection update the existing private approval registry in the same transaction. This is necessary for service-only medication/allowance checks that use its locks rather than the session helper. Conflicting legacy identity bindings fail closed. Parent service eligibility remains unchanged. Session-based `is_approved_caregiver` checks the new canonical status on each protected request; RLS gates block Pending/Rejected/Suspended direct database access even with an existing JWT. This revokes future protected reads/writes, not information already delivered to an open browser. No blanket parent signout or household remapping occurs.

## Password recovery

The admin endpoint resolves the recipient from an authorized account RPC, not a supplied email, and makes one rate-limited Supabase recovery request (minimum 60 seconds per account). A public-key, isolated implicit-flow client avoids placing another person's PKCE verifier in the administrator browser. Supabase delivers the email; neither the recovery link nor any password is returned to the administrator or logged. The account owner sets the new password on the isolated recovery page. Normal caregiver approval remains required afterward. Resetting a password does not approve or reactivate an account.

Before testing, explicitly configure trusted server environment `ADMIN_PASSWORD_RESET_ORIGIN` as the exact application origin (HTTPS for deployed use; local HTTP only in development). Add `${origin}/auth/reset-password` to Supabase's approved redirect URLs if not already allowed. Verify the existing recovery email template honors the redirect and the existing SMTP/provider can deliver to intended users. These are **manual configuration decisions; none were changed here**. Never derive the recovery destination from an untrusted Host or a client-supplied URL. A missing/invalid configured origin fails before a reset request is claimed or sent. Supabase or delivery failure is reported; a claimed cooldown remains, so refresh and wait before retrying. No live recovery email was sent during implementation.

Sources: Supabase password recovery and implicit/PKCE behavior are documented at https://supabase.com/docs/guides/auth/passwords and https://supabase.com/docs/guides/auth/server-side/advanced-guide .

## Lifecycle migration — applied after explicit approval

Prepare/apply **only** `supabase/migrations/20261110200000_administration_caregiver_lifecycle.sql` after explicit owner approval and a fresh verified backup. Do not reapply the CMS/media migrations or batch pending migrations. The migration locks Auth registration while verifying the two existing approved identities and absence of other permanent users; creates the private lifecycle metadata and constrained RPCs/triggers; updates the existing eligibility/hook helpers; and adds restrictive approval gates to relevant caregiver RLS and both Care Companion Storage buckets. Existing ownership/parent policies remain authoritative; no care records, household mappings, published lessons or snapshots are edited. The legacy approval table is preserved.

Before approval, review migration owner privileges for Auth triggers, function ownership/search paths/grants, existing role inheritance and current policies. Real SQL compilation, trigger behavior, RLS, concurrency and email delivery remain untested until installation in an approved target. `supabase/tests/administration_caregiver_lifecycle.sql` is a prepared **disposable local database** acceptance script, not permission to write to this Supabase project. It must not be run in Production.

Before release, test real new signup → Pending → confirmation → approval, direct denied requests in each blocked state, own-resource access only after approval, suspension with an already-open session, both administrators' retained caregiver/CMS access, anonymous QR/PIN continuity, draft listing/edit/preview/delete, media/saved snapshots, and real recovery in another browser. Non-admin test-account creation and real account transitions require separate approval. Existing offline tests do not replace these checks.

Rollback must retain new media/snapshot readers. Reverting only the application will not undo database eligibility changes. Prefer an owner-reviewed forward correction; do not drop account metadata, bulk-enable the legacy registry, remove restrictive gates or restore a whole project without separate approval. No rollback was executed.


## Activation record — 10 November 2026

Only `20261110200000_administration_caregiver_lifecycle.sql` was applied to `hzaqjvplsbtfpzomrqme` as trusted owner `postgres`, with verified CA/hostname TLS. Committed at 19:50 CET (18:50 UTC). SHA-256: `f59d828a89bf3c003957599c8907583e2ce5d88be5a62f73b1c94b440a8583e0`. No unrelated migration or deployment ran. The direct hostname's system lookup was unavailable, so its resolved IPv6 address was used with the original database hostname retained for TLS verification; TLS validation was not disabled.

The installation rechecked exactly two permanent, already approved administrator accounts and verified the migration had not been installed. It seeded only their protected Approved lifecycle metadata. Both remained non-anonymous and confirmed. All nine functions have trusted ownership and empty search paths; both triggers are enabled; Pending is the new-account default; 15 restrictive status policies are installed across 14 application tables and Storage. Table/helper/RPC execution privileges matched the intended private administration boundaries. Existing Auth-user, profile/mapping, health, conversation, lesson, Saved Guide, legacy approval and Storage-object row fingerprints matched before/after installation. No new test accounts, status changes, image uploads or recovery emails were performed.

Recovery material: `/Users/zweoaksoe/.local/share/care-companion/backups/hzaqjvplsbtfpzomrqme/2026-11-10T17-24-23-142Z`. Database archive is 620,066 bytes, SHA-256 `8bf0777ea8aa87961b152566444cb1b3fa2bdb10d986f4f76e65da3183a144de`; separate Storage backup has four objects (three household reference images, one lesson image), 126,247 bytes, with verified sizes/checksums and matching database object references. Private permissions and database readability were rechecked before activation. Full combined restoration remains untested; database and Storage copies are separate snapshots.

A separate read-only database connection using **owner-simulated authenticated identity contexts, not real browser JWT sessions**, verified both administrators' Approved status and caregiver/admin eligibility; each sees only their own parent profiles; the admin list RPC executes and returns the two protected accounts. All three mapped anonymous parents remain outside caregiver lifecycle, see exactly their own profile, and cannot execute the administrator list successfully. A nonmember identity sees no profiles and has no caregiver/admin eligibility. Read-only hook-function probes permit valid permanent registration and genuine anonymous creation without creating accounts.

Pending: actual new signup/trigger acceptance, blocked-status/concurrency tests with separately authorized test accounts, real browser dashboard/CMS/parent QR-PIN checks, and recovery redirect/SMTP configuration and email delivery. Auth dashboard settings, Vercel protection and deployment configuration were not modified. The application remains uncommitted and undeployed.

## Small routing/layout correction — 10 November 2026

The Review Drafts link already targeted `/admin/explore/drafts`, and `app/admin/explore/drafts/page.tsx` existed with `mode="drafts"`. The running local development server nevertheless returned HTTP 404 and its development route manifest omitted this page. Restarting that stale server on the same address refreshed discovery: the URL now returns HTTP 200 with the administrator guard for an unsigned request. No alternate URL, authentication bypass, data migration or draft recreation was added. A regression test follows the rendered navigation link to the actual page file and checks its draft-view mode.

The shared `.lesson-cms` root previously combined auto width and `margin:auto` inside the root flex-column body. Its width therefore depended on content: short navigation pages could shrink while long editors filled the old 880px maximum. It now uses `width:100%`, border-box sizing, `max-width:72rem`, horizontal auto margins and 24px/32px responsive padding, matching the caregiver dashboard's general full-width/max-w-6xl geometry. The existing shared headings, controls, back links and card styles remain unchanged. All administration pages inherit this one container; the caregiver dashboard and parent reader were not edited.

A read-only administrator database role-context query confirmed the existing English draft remains visible, titled “Synthetic CMS practice 20261110-fefaed Edition 2”, with its modification date. Offline UI tests cover rendering existing drafts and Continue Editing/Preview/confirmed revision-bound Delete Draft. No draft content was edited. Actual signed-in browser observation and screenshots were blocked by browser-control failures; do not treat database visibility or viewport CSS contract tests (375px/1440px) as browser screenshot acceptance. Reload the existing administrator browser page against the restarted local server to complete that final visual check.


## Full-viewport administration background — local correction

The global `prefers-color-scheme: dark` rule sets the root body background to black. Previously only the bounded `.lesson-cms` content box was white, so short pages exposed black below and wide desktops exposed black beside the content. The shared `/admin` layout now places its existing content container inside `.administration-shell`: a full-width, growing flex child with `min-height:100vh` and modern `100dvh` override, the existing light theme variables, and `color-scheme:light`. The surface covers short pages and grows with long forms; it does not use fixed heights, clipping, viewport-width units or per-page patches. The inner 72rem maximum, top alignment, responsive padding and all buttons/cards stay unchanged. Global dark-mode styles, the caregiver dashboard, parent Explore, routes and authorization are untouched. The access-required view also receives the shared surface.

Tests check the common wrapper for short/long content and both authorization outcomes, its light theme, full width and minimum-height contract, and the existing mobile/desktop container rules. Actual browser viewport screenshots could not be obtained because the browser-control backend failed; this limitation must remain distinct from static layout and component regression checks.


## Shared caregiver and administration light theme — final local review

Caregiver dashboard routes now inherit the same explicit light surface as administration through the shared `.light-app-shell` in global CSS. A nested dashboard layout and the existing admin layout apply white/dark theme variables, light native controls and a full-viewport surface without changing their content geometry. System appearance no longer changes either section. Parent companion routes retain their existing theme. Regression checks cover both wrappers, short/long content, responsive geometry and readable text contrast; new desktop/mobile screenshot acceptance remains unverified because browser control was unavailable.

The owner reports the administration/CMS responsive browser workflow working. This observation does not establish real new-caregiver registration, approval/suspension/reactivation or password-recovery acceptance: those remain untested. Password recovery also requires trusted redirect/SMTP configuration. The three-session security acceptance remains deferred.

Release safeguard: read-only GitHub checks show Vercel-created deployments labelled Production for `main`, including current remote commit `2f975d671c35f21a1f7b8bb10204b25f8230751c`. A push must be treated as a potential Production deployment and remains stopped pending explicit approval. No deployment setting or protection was changed.

Final local validation: all 337 Node tests passed, standalone `tsc --noEmit` passed, ESLint passed, and the production build plus Sharp runtime/route-trace verification passed. Git diff whitespace checks and scoped credential-pattern scanning passed. All three applied CMS/media/lifecycle migration files match the hashes recorded at activation. These are local automated checks, not additional real-session database or browser acceptance. The initial commit/push was paused for the Production deployment safeguard; the owner subsequently explicitly approved pushing to main with the Production deployment consequence.


## Production release follow-up

The owner approved the main-branch Production push. Keep Vercel access protection enabled. Automated validation and a successful deployment are not production browser acceptance. Follow up with an explicitly authorized dedicated caregiver account: confirm pending registration and blocked protected routes; approve and verify access; suspend and verify denial; reactivate and verify access; check stale/concurrent status changes without changing protected administrators or parent mappings. Confirm trusted Supabase recovery redirects, `ADMIN_PASSWORD_RESET_ORIGIN` and email delivery configuration before testing password recovery and completion privately. The three-session CMS security acceptance remains deferred. No additional migrations or database record changes are part of this release.
