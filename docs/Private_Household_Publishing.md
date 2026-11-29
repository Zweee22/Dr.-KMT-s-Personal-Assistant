# Private Household Publishing

Phase 5 extends the caregiver draft editor with **Publish privately**. Save changes, preview, and confirm that you reviewed the lesson and have permission to use its illustrations. Publishing creates a private edition. Household members receive access only when the caregiver shares it from the course’s **Household access** section.

## Editions and access

- **My courses** shows one entry per course. Open a published course to preview its history and manage access. Continue a working draft, or create one from a published edition after deleting the previous working draft.
- Existing recipients keep their pinned edition when a new edition is published. The household section identifies people on an earlier edition and offers an explicit update. Updating replaces their grant. Withdrawal and archiving show a confirmation and block saved copies, resume and private images on the next access check.
- The private media and learner routes verify the exact grant against the current owner, household relationship, language, approved caregiver status, edition state and review window. Private active progress stores only the grant reference and progress in the browser. Reopening or returning to the learner view revalidates access. Content previously displayed cannot be recalled.
- The app sets a 90-day review window at publication. The caregiver can still preview and revise an expired edition. Private listening uses voices available on the device. Checkpoint help can still notify the caregiver, but stored help context omits private lesson text.
- Uploaded source CMS images have no machine-verifiable adaptation permission in the current data, so replace or remove them before publishing. Bundled reviewed illustrations remain subject to the registry. The caregiver confirms rights on their uploaded images. Published copies have their own private Storage paths. Deleting or revising a draft does not remove them.

## Deployment and rollback

Apply `supabase/migrations/20261129130000_explore_private_editions.sql` as the trusted migration owner after backing up the database, and before deploying the matching app with Deployment Protection still on. No new environment variables are required. The Phase 4 app continues to use its existing draft and CMS paths. Existing recommendations keep their existing edition references. Deploy only after migration metadata and protected-flow smoke checks are ready.

Use `supabase/rollback/20261129130000_explore_private_editions.sql` to disable private publication and learner grants, then restore the Phase 4 application. Keep edition, grant, saved-guide, and Storage data. A later re-enable uses a reviewed forward migration. Preserve production records for review rather than dropping the new table or bucket.

## Failed publication cleanup

Each publication first stages a private row containing the exact destination image manifest. Staging rows and files cannot be shared or opened. The application activates the edition only after verified image copies exist and the draft revision is still current. A failed upload or revision conflict marks the staged edition failed and attempts cleanup. An interrupted publication can remain staged for an hour. A subsequent publish attempt marks stale staging rows failed and retries removal of recent failed objects.

For older failures or a course without a retry, an operator can mark a stale staging row failed through the service-only `manage_explore_private_edition` sweep action as an approved owner, then remove only the keys named under that failed edition’s ID through the Storage API. On a suspended or deleted owner account, a trusted operator can set the stale row’s state to failed in maintenance. Check the state immediately before cleanup. Retain active and archived media because they belong to the published history. A lost activation response must be resolved before removing any files.

## Required live validation

Use designated test profiles on a disposable or staging Supabase stack with Vercel protection enabled while testing.

1. Phase 4 regression — create and reopen an incomplete draft, upload and preview an image, adapt a public edition, test deletion, and verify cross-caregiver and learner denial.
2. Publish without choosing a learner. Preview the edition, share it, and open it through the learner’s existing QR/PIN session. Check Yes/No, media, local Listen, Save, and Resume. Test direct private table and bucket access with real Supabase Auth tokens as an owner, another caregiver, a paired learner and an unauthenticated client.
3. Publish a revision and confirm the original grant stays pinned. Update access, withdraw it, and verify former saved guides disappear without consuming capacity. Repeat with caregiver suspension, ownership transfer and archive. Try the private identifiers through the public catalogue and public media routes.
4. Replace an unreachable or unlicensed illustration, cancel an archive or withdrawal, and check that deleting a draft never damages its edition’s media. Rehearse failed or interrupted publication and rollback with populated data. Verify public lesson discovery, administrator CMS, People, household recommendations and QR/PIN entry.
