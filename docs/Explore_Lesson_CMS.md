# Admin-only curated Explore CMS

## Local status and access

The original CMS migration and two approved administrator grants were applied on 10 November 2026; see Explore_CMS_Acceptance.md for the activation record. The owner reports the basic functional CMS workflow passed. The subsequent media/management improvements are local only: their separate Storage migration was subsequently approved and applied; browser media acceptance remains pending, and no commit, push or deployment was performed. The app uses existing Supabase session cookies and environment variables; no new authentication or secrets.

Start the existing app with `npm run dev` and visit `http://localhost:3000/admin/explore` after signing in through the normal sign-in page with an explicitly authorized, non-anonymous Auth account. Merely being a caregiver, having an email address or supplying a role does not grant access. The administrative shell is English; authored content may be English or manually reviewed Burmese. No automatic translation is performed.

## Architecture and boundaries

- `explore_admins`: explicit Auth-user allowlist. Users can read only their own membership; only the trusted database owner assigns/revokes it. Anonymous learner sessions cannot be administrators.
- `explore_lesson_drafts`: global instructional content with administrator-only RLS and optimistic revision checks. No profile/household data belongs here. All administrators manage the same small curriculum; caregiver ownership grants no authoring privileges.
- `explore_lesson_editions`: published-only, immutable versioned content. Authenticated learners can read instructional content, not draft rows or publisher Auth IDs. Direct browser inserts/updates/deletes are not granted. A trigger rejects updates/deletes even if a privileged connection accidentally attempts them.
- `publish_explore_lesson`: empty search_path security-definer function, explicitly checks current administrator membership, locks publishing and the draft, verifies its revision, rejects identical republishing and conflicting aliases, allocates a new version and inserts an edition. No administrator is seeded automatically. The trusted migration owner owns these objects; application users must never own them.
- `/api/admin/explore`: authenticates every request independently. Mutations require the existing same-origin check, bounded JSON and server validation. Creation/editing/import/preview cannot publish; publishing is an explicit action and uses the stored draft, never unsaved browser content.
- `/admin/explore`: small form editor, not a second lesson renderer. Preview uses `AdaptiveExplore` with `preview=true`, no session-storage reads/writes, no progress callbacks, no Save controls, disabled Help and no AI requests. Preview's dummy envelope is never accepted by learner APIs, which still require a real profile-bound signature.

The database functions secure authorization, atomic version allocation and immutability. Full guide/source/visual validation is application-side on save/publish and AGAIN before learner selection. An administrator writing malformed content through a direct database client cannot make the learner server sign it: invalid editions are skipped. Database fixtures have not been executed locally, so these SQL properties still require the post-migration checks below.

## Approved reference edition

The four requested wording corrections are in `content/explore/google-maps-directions.en.v2.json` and `content/explore/google-translate-text.en.v2.json`. IDs remain stable, and checkpoint counts/order, safety notes and semantic visual references are unchanged. Version-1 files remain intact. The built-in registry now selects approved version 2. First database-published editions for these two IDs begin at version 3; new IDs begin at version 1. Publication chooses the version; imported version metadata cannot choose or overwrite it.

Maps checkpoint 2 now asks “Can you see a map on your screen?” and helps with covering permission prompts. Maps checkpoint 7 explicitly teaches changing an unintended starting point and checking the destination. Translate checkpoint 3 distinguishes the written text's language from the learner's native language. Translate checkpoint 6 says: “You can read the translation or tap the sound button, if available, to hear it spoken aloud.”

## Create, import, edit, preview and publish

1. Open `/admin/explore` and choose Create Lessons, Edit Lessons or Review Drafts. Create Lessons offers Manual Setup and Import Lesson (JSON). Manual setup assigns an internal stable ID automatically; choose a title, category and language. The title supplies a new lesson’s default matching question. Existing matching questions are preserved and remain editable under Advanced.
2. Author 1–10 Question / If Yes / If No checkpoint cards. Add Checkpoint inserts after its card, immediately before Remove Checkpoint. Move up/down reorders cards. Only the last checkpoint remains the completion confirmation. Optional safety advice is under More checkpoint options. Complete required content before saving; incomplete drafts are not accepted by the unchanged backend validator.
3. Add an optional instructional image and complete its description, source/permission and explicit review. Existing registry illustrations remain under More checkpoint options. Expired, withdrawn or incompatible images retain the existing warning/text fallback. An illustration never proves what the learner’s actual interface looks like.
4. Import accepts a complete UTF-8 JSON envelope, maximum 256 KiB, preserving its supported fields. Raw guide-only JSON receives a generated ID and a title-based matching question; check category/language defaults afterward. Import never saves or publishes. Source edition version metadata cannot choose or overwrite the next publication version. No DOCX/PDF import is provided.
5. Validation happens automatically; there is no separate Validate button. Preview uses the existing Yes/No popup, Back, overview and Listen without changing real learner progress. Help is disabled only in preview. The three editor primary actions are Save Draft, Preview and Publish.
6. Review Drafts offers Continue Editing, Preview and confirmed Delete. Edit Lessons lists published editions for read-only review. Create draft from edition checks existing draft work and requires replacement confirmation before preparing an editable copy. Nothing persists until Save Draft. Concurrent changes retain the existing revision conflict protection.
7. Publish requires a saved, unchanged draft and explicit confirmation. Authoritative validation and image review checks still apply. Each publication creates an immutable edition. Identical content cannot be republished solely to increment a version. Draft deletion does not delete published editions, Saved Guides or media.

Only pre-existing allowlisted documentation IDs can support factual instructions. Import does not add new sources. Authoring-source timestamps remain the historical 9 November 2026 documentation checks, NOT the publication/preview time. Editing a lesson does not claim that its interface was reverified. Payment/booking/order content retains existing reliability safeguards, must identify the action in its title for Help safety context, and requires careful human review beyond structural validation.

## Learner selection and compatibility

After existing learner authorization, the handler reads published editions using the session client/RLS, with a short timeout. A latest valid, in-date edition is eligible when its ID matches the existing built-in curated task selection or an administrator's exact request alias matches. Drafts never enter this path. Published content can introduce other topics without a classification call through explicit aliases, not arbitrary regular expressions. Edition selection scans deterministic 100-row pages, considering only each lesson’s latest edition, under the existing three-second deadline. A timeout retains the existing fallback; there is no fixed 100-edition truncation. Built-in JSON lessons remain a fallback if CMS is absent/unavailable, expired or no edition matches. An invalid latest edition is not silently promoted to a different old CMS version; built-in/AI fallback remains possible.

Published content uses the existing adaptive viewer and profile-bound signed snapshot with immutable edition ID/version metadata. Manual Saved Guides retain their complete original snapshot, language and visual references, not a live registry pointer. Publishing newer editions cannot rewrite saved lessons. Automatic resume, Review and legacy linear/prototype paths remain intact. Burmese content is selectable only when an administrator actually publishes a reviewed Burmese edition with a matching alias; otherwise existing Burmese AI fallback remains. No new caregiver escalation/notifications.

## Manual setup — do not execute without approval

1. Confirm the intended Supabase project and usable backup/recovery point.
2. Review and apply ONLY `supabase/migrations/20261109180000_explore_lesson_cms.sql` with the trusted migration owner. It creates the three new tables/functions/policies; it does not alter existing profile, PIN, health, chat or household tables. Do not run other pending migrations.
3. Identify the intended existing human Auth account's UUID privately in the trusted Supabase dashboard. Verify it is not anonymous. Using the migration-owner connection, assign the exact UUID:

```sql
-- Replace the placeholder with the independently verified human Auth UUID.
INSERT INTO public.explore_admins(auth_user_id)
SELECT id FROM auth.users
WHERE id = '<verified-auth-uuid>'::uuid AND is_anonymous IS FALSE;
```

Check that exactly one row was inserted. Do not accept a user-supplied role/email as proof. No automatic administrator assignment or application service-key role-management endpoint exists. Revoke with owner-only `DELETE FROM public.explore_admins WHERE auth_user_id = '<verified-auth-uuid>'::uuid;`.

4. Before deployment, verify as separate ordinary caregiver, anonymous learner and administrator sessions: non-admin role insertion/draft reads/mutations/publish RPC fail; published reads succeed for authenticated learners; admin form operations succeed. Verify direct edition INSERT/UPDATE/DELETE fails, two same-revision saves cannot both win, concurrent publishes allocate unique versions, and identical republishing fails. Check retired/incompatible images use text fallback.
5. Verify app preview does not change a learner's stored progress, Save list or AI allowance. Import/export a reference, publish a new edition, open it as an authorized learner, save it, publish another version, then reopen the saved snapshot and confirm original content/version. Test English/Burmese fallback and Help isolation.
6. No new environment variables. Deploy only after separate approval and these checks. Until then the code and migration remain local.

## Recovery and limitations

Retain the prior application deployment and backup. Application rollback preserves existing saved snapshots, but old applications cannot select CMS editions. Before dropping CMS storage, export drafts and published content; first revert the application selection path. A trusted owner may then drop the new functions/tables in dependency order, preserving existing application tables. Do not bypass the immutable-edition trigger to rewrite history. Never bulk-apply migrations as a rollback.

No real database runtime or test project was installed for this task. SQL/RLS/concurrency checks are prepared/reviewed but NOT executed. Automated tests cover authorization boundaries, endpoint behavior with a simulated database, import/export, reordering, preview isolation, safe selection and existing compatibility; static SQL checks are not proof of PostgreSQL execution. Real responsive-browser, screen-reader and full migration-to-publish testing remain manual. This is ready for code/content review, not an unqualified production-security certification.

## Pre-migration hardening and acceptance

See [the executable acceptance procedure](Explore_CMS_Acceptance.md). The unapplied migration now rejects null/stale RPC revisions, validates a bounded structural publication contract, stamps monotonic owner-managed draft revisions, checks alias ownership against latest editions, and explicitly revokes unintended default service-role/helper privileges. The API uses the returned database revision. Alias comparison uses shared edge-whitespace trimming/ASCII case folding rather than locale-dependent lowercasing. All real database and session checks remain pending.


## Local completeness improvements — 10 November 2026

Implemented locally; **media migration/Storage configuration approved and applied on 10 November 2026**. No commit, push or deployment. The earlier CMS migration and two administrator grants are already installed; do not rerun them.

### Editions and pagination

The library has separate 20-row draft and edition pages (one extra row detects continuation). Published rows explicitly open **Review edition**, with fields read-only and Preview available. **Create draft from edition** fetches the current draft revision. If a draft exists, confirmation is required before copying edition content into the editor; cancellation preserves the draft. Nothing persists until Save draft. A concurrent save produces the existing conflict response rather than replacing newer work. With no draft, Save creates one using the same lesson ID/language. Reopen **Edit draft** to continue authoring. Published content remains immutable. The version list provides history across pages; pagination is not a snapshot of concurrent library edits.

### Private instructional images

Each checkpoint supports PNG/JPEG/WebP upload, up to 5 MiB, through the CMS-admin-only same-origin server endpoint. Existing membership authorizes the two approved administrators; no new accounts or grants are added. Non-admin caregivers and learners cannot upload. The server checks signatures, decodes the image, rejects animation and excessive dimensions/pixel counts, rotates/resizes within 2048 pixels, converts to WebP with installed sharp and removes metadata. Original uploads are not retained. Unique UUID object keys and `upsert:false` prevent replacement. There is no delete endpoint or automatic cleanup: detaching an image only removes the draft reference.

Optional checkpoint `media` contains `key`, `width`, `height`, `alt`, `attribution`, `reviewed`. It never contains URLs, access tokens or file bytes. Supply a meaningful description in the lesson language and a plain-text source/reuse attribution. Review the actual preview for accuracy, privacy and reuse permission, then explicitly check the review box. Changing description/attribution clears that review. Uploads start unreviewed; publication rejects unreviewed images both in the API and the prepared database validator. This is administrator attestation, not automated verification of copyright or factual accuracy. Save/import/preview checks that the private object exists; exports carry references, not image files, and cannot import arbitrary external image URLs.

Uploaded media takes precedence over a checkpoint's selected static registry visual. Removing it restores the existing registry/text behavior. Preview, adaptive checkpoints, lesson review and Saved Guides use the same renderer and private authenticated image route. Missing images leave the complete text and a localized unavailable notice. A meaningful English or Burmese description is authored manually; no translation call is added.

Signed version-1 Saved Guides retain the optional media reference and original lesson text. No expiring URL is signed or stored. New media copies must use a new key; all published and saved references continue to point to their original objects. Existing snapshots without media retain the same parsing and signature behavior. Compatibility is forward-additive: a rollback build must retain media-aware readers to display new media-bearing snapshots.

### Owner-approved setup (applied 10 November 2026)

Installation used separate explicit approval to apply **only** `supabase/migrations/20261110180000_explore_cms_media.sql` as the trusted migration owner. It creates the private `explore-lesson-media` bucket (normalized WebP only, 5 MiB), narrowly scoped Storage policies and a private-media read predicate, and extends the existing publication structural validator. No application/household tables are added or modified. Client-role mutations of this bucket are denied even if unrelated broad Storage policies exist. The existing privileged server client uploads only after CMS-admin authorization; never expose its key. Ordinary authenticated users may read images referenced by immutable published editions; administrators may preview unpublished uploads. The mapped learner can also read their historical saved references. The read route uses the user's session and Storage RLS, not a public URL or unrestricted privileged proxy.

Before applying, verify the bucket/policies do not already exist, confirm a current recovery point and review owners/grants. This migration deliberately fails on existing setup rather than silently replacing it. The publication validator now reads Storage existence and is STABLE rather than IMMUTABLE. SQL compilation, installed policy definitions, ownership/grants and read-only validator checks passed during activation. Real-session Storage enforcement and live browser uploads remain pending acceptance.

### Backup, recovery and focused acceptance

A database dump contains Storage metadata, **not Storage file bytes**. Back up every object in this bucket separately, preserving keys, content types and checksums alongside database recovery material. Test a combined restore before claiming full media recoverability. Never drop or empty the bucket during application rollback. Keep a reader-compatible rollback build; do not replace images in place or delete files still referenced by editions/Saved Guides. Unattached uploads are retained intentionally for this MVP.

After setup, test admin PNG/JPEG/WebP upload and preview; corrupt, spoofed, oversized and animated rejection; non-admin/anonymous upload denial; draft-only media isolation; review gating through API and direct RPC; publication and learner display; signed Saved Guide reopen after a new edition uses a different image; unchanged old image bytes; missing-object text fallback; registry visuals and legacy snapshots. Test edition-to-draft cancellation, stale revisions, more than 20 library rows and learner selection beyond 100 editions. Do not treat offline mocks as real RLS/browser acceptance. No new live AI generations are needed.


## Simplified administrator UI — local update

This update changes administrator presentation only. No backend route, migration, Storage policy, authentication, lesson validation, parent Explore component or snapshot format changes are included.

- `/admin/explore`: exactly three navigation choices — Create Lessons, Edit Lessons, Review Drafts. No editor, file picker, reference lessons or library lists on this homepage.
- `/admin/explore/create`: Manual Setup or Import Lesson (JSON). Both open the same editor. Manual setup generates an internal stable ID and a review date 90 days ahead. Its title supplies the default exact matching question; after a save, title edits preserve existing matching questions. No identifier needs to be entered or displayed.
- `/admin/explore/edit`: searchable, paginated published edition list. Review edition opens exact immutable content read-only. Preview uses the existing isolated reader. Create draft from edition retrieves the current draft revision and confirms replacement if one exists; nothing is persisted before Save Draft, and concurrent saves retain backend conflict protection.
- `/admin/explore/drafts`: separate searchable, paginated drafts. Continue Editing reopens existing content. Preview opens without progress mutation. Delete requires confirmation and the listed revision must still match; only the draft is removed, never editions or media.

All routes are protected by the shared administrator layout; every API retains independent authorization. Search traverses existing paginated list responses and filters by title, friendly category or language, without a backend search change. Pages contain up to 20 items. Published lists label edition numbers for history, but omit internal IDs, revisions and timestamps.

The editor presents Lesson Title, Category, Language and checkpoint cards with Question, If Yes, If No and optional image. Advanced matching questions, review date and notes are collapsed. Optional safety advice and reviewed registry illustrations remain under More checkpoint options. Add Checkpoint inserts immediately after its card and is placed directly before Remove Checkpoint. Reordering preserves existing source and visual metadata and recalculates final confirmation consistently. The three editor primary actions are Save Draft, Preview and Publish; there is no separate validation action. Fields are checked automatically, complete lessons receive debounced server validation, and all three actions still use authoritative backend checks. Required fields must be complete before saving, as before. Uploaded image descriptions, source/permission and explicit review remain mandatory for publication. Friendly errors do not bypass backend safety rejections.

Complete JSON envelopes retain their supplied IDs, aliases, language, category, checkpoint/source/visual/media metadata and review settings. Import does not save or publish. Raw guide-only JSON receives an automatically generated ID and title-based matching question; administrators must review its default category/language. Importing a complete file whose ID already has a draft still produces the existing safe save conflict: reopen that draft through Review Drafts instead. Matching remains exact and existing built-in routing precedence is unchanged. The UI does not silently replace existing matching aliases.

Mobile styling provides 48-pixel controls, stacked cards and narrow-screen layout, field labels, inline error descriptions, keyboard focus and preview focus. Actual browser/iPhone and screen-reader acceptance of the redesigned navigation remains pending. Previously approved backend/security/media acceptance status is unchanged; this presentation update performs no live model calls or database writes.

## Photo keywords per checkpoint (Stage 3, 16 November 2026)

Caregivers can save **reference photos** of the parent's own devices (for example "Living room router"). When the admin switch **Explore lessons: caregiver photos** is on, a lesson checkpoint can show the parent's own matching photo above the lesson image. The lesson image is still shown and labelled as an example.

Matching is automatic: it uses the checkpoint question and explanations, and common synonyms such as router, Wi-Fi, modem and internet box. If you want to choose the match yourself, add the optional field **`photoKeywords`** to a step:

```json
{
  "heading": "Can you see the network name on your router?",
  "instruction": "Good. Choose that name in the Wi-Fi list.",
  "checkpoint": { "version": 1, "noInstruction": "Look for a sticker on the back of the router.", "completion": false },
  "photoKeywords": ["router", "Wi-Fi"],
  "sourceIds": [], "action": "none", "application": "other", "visualIntent": "none", "safetyNote": ""
}
```

- **Optional.** Old lesson JSON without the field imports and publishes exactly as before.
- **Limits:** up to 8 keywords per step, each up to 40 characters, letters, numbers, spaces and hyphens only. English or Burmese.
- **How it changes matching:** when present, only these keywords are used for matching that step, not the question text. An empty list is not allowed; leave the field out instead.
- **Editor:** *More checkpoint options → Photo keywords (optional)*, comma-separated.
- **Privacy:** keywords are part of the lesson. Caregiver photos are never written into lessons, editions or saved guides. The match is worked out on the parent's device session each time.

## Public editions and release procedure

Publishing a CMS edition keeps the existing learner and household access rules. To approve it for the public catalogue, open that published edition in **Edit Lessons**, preview its text and illustrations, record the review using the checkbox, and choose **Make public**. Review the exact edition for accuracy, rights and privacy, including uploaded images. Each language has its own approval. **Withdraw from public** closes the public lesson and media links while retaining the CMS edition and household recommendations. A new CMS edition requires its own public approval.

1. On staging, apply [the additive migration](../supabase/migrations/20261128140000_explore_public_editions.sql) after Phase 1 and Phase 2. It creates an empty approval table. Keep Deployment Protection on while validating.
2. Deploy the matching app on staging. Verify anonymous homepage, login and registration links, direct QR entry, catalogue search, public lesson completion and copying the stable URL. Approve synthetic editions only in staging. Verify that an ordinary CMS revision leaves the public URL on the approved version until a separate approval, and that withdrawal and expiry close the page and media paths.
3. Verify access to private, expired, and unapproved editions and unrelated uploaded images is denied. Verify existing administrator publishing, caregiver approval and sharing, paired learner saves, and QR/PIN access. The [disposable SQL suite](../supabase/tests/explore_public_editions.sql) checks the database grants and state transitions.
4. For production, apply the migration first and deploy the app after release approval. A deliberate Vercel settings change is required before anonymous browsers can reach the production domain if All Deployments protection is still in effect. Keep old deployment URLs protected and verify the production access rules from a signed-out browser. Check hosting rules for reasonable traffic limits on the public lesson and media routes before opening access.

For rollback, restore the previous application while leaving the additive table and stored approval records in place. If public access must close immediately, restore deployment protection where available or run the [permission rollback](../supabase/rollback/20261128140000_explore_public_editions.sql) before restoring the app. The rollback disables the public catalogue access and approval mutations without changing saved decisions or existing CMS and sharing permissions. To resume Phase 3 after the permission rollback, restore the service role’s column-level read grant and the authenticated role’s approval function grant from the migration, then reload PostgREST and verify the public endpoints before opening production access.
