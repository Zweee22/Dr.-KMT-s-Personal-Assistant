# Stage 3 (photo part): caregiver photos in Explore lesson steps — acceptance

Date: 16 November 2026 · Branch `feature/lesson-photos` (not yet released) · Database: shared live project, **TEST profile only** ("Test - Chat Check").

## Automated
- Full gate green: 404/404 tests, tsc, lint, build, diff check.
- Matcher: Wi-Fi steps match a router photo, unrelated photos don't, explicit keywords win, the newest photo wins a tie, Burmese works.
- Routes:
  - Forged envelopes and envelopes issued to another profile → 400.
  - Caregiver sessions and cross-origin requests → refused.
  - Switch off → `feature_disabled`.
  - Unticked photos and photos of another profile → 404, and storage is never read for them.
  - Served images are `private, no-store` with `nosniff`.
- CMS: old lesson JSON is unchanged; `photoKeywords` survives validation and publishing; invalid keywords get a clear per-checkpoint error.
- Migration G: Docker test passed, then applied live (record in `docs/Admin_Settings.md`).

## Browser walkthrough (headless WebKit; iPhone 13 and iPad sizes)
1. Admin: turned on **Explore lessons: caregiver photos** (settings version 5).
2. Caregiver (phone): added "TEST – Living room router" with "Use in lessons" ticked (on by default). The new checkbox appears on each saved photo.
3. Parent, "Connect to Wi-Fi" lesson (AI-written):
   - The router photo is shown on the Wi-Fi steps (network list, password, connected), above the lesson's own illustration. It's labelled "Your photo: …" and "Saved by your caregiver".
   - The "open Settings" step shows no photo.
   - Checked at phone and tablet sizes.
4. Untick:
   - The TEST photo disappeared from the lesson.
   - The caregiver's other ticked router photo took its place.
5. Delete: the TEST photo was removed; the database confirms only the caregiver's own photo remains.

## Found and fixed during the walkthrough
- The first photo took about 3 s to arrive, so the earliest matching step showed it late. Fix: matched photos now preload as soon as the matches arrive, and the photo shows from the first matching step.
- The caption lines had a large gap between them; tightened.

## Notes
- Production ignores the new switch until this code is released (it only keeps setting keys it knows).
- Matching is generous for Wi-Fi lessons (the router shows on most Wi-Fi steps). Lesson authors can narrow this with `photoKeywords`.
- Burmese strings are listed in `docs/Stage2_Burmese_Review.md`.

## Caregiver photo settings: sharing and the per-person switch (17 November 2026)

Branch `feature/photo-sharing`. Migration H applied (record in `docs/Admin_Settings.md`).

### Automated
- 409/409 tests.
- Sharing helpers (`tests/photo-sharing.test.mjs`):
  - A link makes a copy in the other person's folder.
  - A failed copy or a full photo limit leaves nothing behind.
  - The lessons toggle and a replaced image reach every copy.
  - Removing one copy keeps the other and unshares it.
  - A failed refresh restores the old image path.
- Parent routes: with the person's switch off, they return no matches and a 404 for the photo, and storage is never read.

### Browser walkthrough
Headless WebKit at iPhone size. A dedicated, approved test caregiver `+photoshare-test` with two people, "TEST – Father" and "TEST – Mother".
1. Added "TEST – Living room router" for Father with **Both** selected. The database shows two linked copies, each in its own person's folder, each with its image. The "Also show for" box is ticked on both sides.
2. Mother's parent device, Wi-Fi lesson: the shared photo appears on the Wi-Fi steps.
3. Turned Mother's **Show these photos in her lessons** switch off. Her lesson returns no matches and shows no photo.
4. Father unticked **Use in lessons**. Both copies changed.
5. Father unticked **Also show for Mother**. Mother's copy and its image were removed; Father's photo is no longer shared.
6. Re-shared, then removed the photo on Mother's side. The confirm message says Father keeps his copy, and he does.
7. Cleanup: removed the photos through the UI, deleted both TEST people in one guarded transaction, and deleted Mother's anonymous parent login. The test caregiver account is kept, with no people, for future checks.

### Notes
- On a fresh parent session, the match request and the first photo can arrive after the first steps. This is tracked in the next performance pass.
