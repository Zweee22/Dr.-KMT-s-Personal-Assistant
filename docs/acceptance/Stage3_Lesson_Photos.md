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
