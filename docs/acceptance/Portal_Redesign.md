# Release 4 — Caregiver portal + My people redesign (acceptance record)

Branch `release/2026-12-01` (from `exp/ui-elearning`, based on `main` `2bcff7b`). Design source: `DESIGN.md`; product record: `PRODUCT.md`.

## Scope
Explore (`/`), `/learn`, `/learn/[language]/[lessonId]`, `/courses`, `/courses/create`, `/courses/[id]` (editor), `/courses/published/[courseId]`, `/dashboard` (My people: About, Help requests, Health & Healthcare, Medications, Home & Services, Reference Photos, Companion Access, Shared lessons), caregiver lesson catalogue, Shared courses, caregiver access-status page, account menu and Account settings.

Out of scope (unchanged, Astryx): parent companion app, login/sign-up, administration and the admin lesson CMS.

## Behaviour
Presentation only. Every fetch, RPC, API route, permission check and state machine is unchanged. Two read-only additions: `publicCourses` items carry `steps` (checkpoint count) and `publicLesson` returns `topic`. No migration, no settings change.

## Checks (all passed at the release commit)
- `node --test tests/*.test.mjs` — 530/530. Tests that read rendered trees were updated only where the markup changed (Astryx fakes → plain elements); every behaviour assertion kept.
- `tsc --noEmit`, `npm run lint` (0 errors), `npm run build`, `git diff --check`.
- Playwright, signed in as the test caregiver, at 1440 / 820 / 390:
  - every page and all 8 My people sections load without page errors and without sideways scrolling;
  - text sizes only 12/16/20/25/31/39px, weights only 400/600;
  - every gap/padding/margin on 4·8·12·16·24·32·48·64;
  - 100% of structural box edges on the 8px grid;
  - interactions: add person (real save, TEST person), editor edit/reorder/add/delete-dialog/suggestion lock, AI form enabling, medications chips and dose times, health and photo add forms.
- Impeccable design detector: 0 findings.

## Not verified in a browser (write to the shared live DB or call OpenAI)
Generate draft, Save/Publish/Share, About save, timezone save, PIN, medications/health/home saves, photo upload, help replies. Their code paths are unchanged.

## Known limits
- `calc-size()` (content-sized grid rounding) is Chromium-only; Safari/Firefox fall back to natural sizes (a few px off the grid).
- 12px form labels and captions are an owner decision; watch readability with older study participants.
- Test data left on the shared DB: person "TEST – Father" under the `+photoshare-test` caregiver (no other data attached).
- Local-only preview routes `/zz-preview/portal*` return 404 in production builds.
