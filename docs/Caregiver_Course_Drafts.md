# Caregiver course drafts

The [learning roadmap](ROADMAP.md#learning-platform-phases) schedules Private Household Publishing for Phase 5, AI-assisted Course Creation for Phase 6, and public submission and review for Phase 7.

Phase 4 adds private manual authoring for approved caregivers. Open **Course Library → My courses** to create or reopen a draft, or use **Adapt this lesson** on a currently approved public edition. **Shared courses** manages existing household recommendations separately. Creating or editing a draft does not require a learner profile.

Drafts may be incomplete. Preview validates the same lesson structure and safety rules used for CMS lessons, then renders the existing Yes/No learner viewer with local listening and without account actions. Selecting an illustration upload saves any pending editor changes first so the upload attaches to the correct step and revision. A draft can be deleted after confirmation. For concurrent edits, reopen the draft after a revision conflict.

Adaptation preserves the source title, language, course ID, and exact edition. An adapted draft’s text is independent. Reviewed bundled illustrations follow their own registry. An uploaded CMS source image remains available in the draft only while its exact source edition is currently eligible for the public catalogue and still references the reviewed image. If the image becomes unavailable, the editor asks for a replacement and the text still previews. Caregiver uploads belong to a single draft and can be used only in that draft. There is no publication or learner access in this phase.

## Migration and rollback

Apply [the additive migration](../supabase/migrations/20261129120000_explore_caregiver_drafts.sql) as the trusted migration owner before deploying the matching app. The previous application does not use the new table, mutation function, or bucket. No new environment variables are needed. Use an approved caregiver session to check an owned draft, a second caregiver and a learner to check denial, and the administrator CMS and household recommendations to check compatibility. Verify the new bucket is private through Supabase Storage.

For an unused installation, revert the app first and then use [the guarded database rollback](../supabase/rollback/20261129120000_explore_caregiver_drafts.sql). Once production drafts exist, roll back only the application and keep the table and private bucket so caregiver work can be recovered.

Storage is separate from PostgreSQL transactions. Replacing or removing an image or deleting a draft revokes app access as soon as the revision commits. Old object keys stay in the draft row’s retirement list until Storage cleanup succeeds. Normal draft writes retry cleanup. For a deleted draft with a nonempty retirement list, an operator can retry removal through the Storage API using the exact owner, draft ID, and retired filenames, then clear those retired entries. Failed or interrupted uploads and deleted Auth users can leave unreferenced private objects. In maintenance, compare objects with draft manifests and retirement lists and remove confirmed orphans through the Storage API, avoiding any active upload window. The draft media route never serves an object solely because it exists in Storage.

## Verification

Run the Node application tests, lint, TypeScript, and the production build with Sharp tracing. The disposable PostgreSQL test `supabase/tests/explore_caregiver_drafts.sql` runs after the existing Explore, caregiver lifecycle, recommendation and public edition migrations. Run the earlier permission and recommendation tests again after applying Phase 4. Supabase Auth, PostgREST and Storage HTTP checks require a linked disposable or staging stack.

### Live checks before unrestricted public launch

- **Supabase Auth:** Sign in as an approved caregiver, a second approved caregiver, a pending or suspended caregiver, and a paired learner. Verify that approval and session expiry or revocation are enforced on the next draft request.
- **PostgREST:** With real session tokens, verify that the owner can read only their own active drafts. Verify that unauthenticated clients, learners, other caregivers, and suspended accounts cannot retrieve those drafts. Verify that client roles cannot directly write drafts or execute the service-only mutation.
- **Storage:** Verify that direct anonymous and authenticated access to the draft bucket is denied, including listing and download of known object paths. Verify that the owner’s application media route serves a normalized upload and denies another caregiver and a learner. Test replacement, deletion, and loss of source approval. Verify existing CMS and approved public illustrations still load.
- **Authenticated browser:** Create a draft without choosing a learner, save it incomplete, reopen and complete it, preview Yes/No steps, and confirm deletion. Adapt a published edition and confirm its original text remains untouched. Recheck administrator CMS, household recommendations and withdrawal, and paired learner QR/PIN entry. Keep deployment protection enabled while testing.
