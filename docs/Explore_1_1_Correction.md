# Explore 1.1 correction — visuals and simplified guide

Implemented locally on `pilot/caregiver-usability`, 4 November 2026. No commit, push, merge, deployment, database changes or dependencies. Unrelated work is preserved.

## Diagnosis and correction

The original reported failure's exact cause remains unconfirmed because its response metadata was not available. Confirmed code findings were an overly restrictive instruction to tag multiple-action steps `none`, plus missing metadata silently defaulting to `none`. Assets served correctly, supported enums matched, and matched-component tests passed. Earlier tests mocked model responses and did not prove live tagging quality.

The prompt now requests the primary supported action even for multiple-action steps, with examples. Safety, explanations, physical actions and genuinely unsuitable steps still use `none`. There is no keyword matching, forced image or new screenshot. The existing strict AI schema requires action/application on every generated step. Runtime validation deliberately retains useful text when metadata is missing/invalid, normalizing it to `none` and removing visual eligibility. Development-only diagnostics report step/field/missing-or-invalid reasons and normalized action/application/selected visual IDs. They never print instructions, task input, identities or raw invalid values. Production does not emit these diagnostics.

Visual IDs remain resolved by the existing server-side manifest. All five original action illustrations remain available; branded icons/screenshots remain permission-dependent and absent.

## Guide interface and Help

The hierarchy is title → one Help with this guide action → current step heading → optional visual → instruction and relevant safety → Previous/Next → collapsed About this guide. Sources, source-check detail, screenshot limitations, app-version context and optional all-steps review are inside the native About disclosure. A short source limitation remains beside the instruction without claiming independent verification. The general floating Ask a Question remains available and secondary in its reserved dock.

Generated steps now include `safetyNote`, required in the model schema, to keep essential safety visible next to instructions. General `notice` goes inside About. For legacy data lacking safety separation, the old notice stays visible rather than risking hidden safety advice. Runtime validation bounds and renders safety text plainly. English/Burmese labels are included; wording still needs human review.

Guide-level Help appends the overall guide title, numbered instructions, safety notes and current step to the existing editable chat draft. It does not send automatically, replace history, or create a new chatbot. Existing Back to Guide navigation preserves the mounted guide and current step. Individual step-help buttons were removed.

## Fresh live validation

One paid live Google Maps/iPhone walking-route request was run through the actual Explore route code in a temporary harness. It used the real SDK, structured-output schema, current prompt, source retrieval, validation, server matching and response serialization. Authentication and quota admission were synthetic stubs, so no learner/profile/database records or usage counters were accessed. This is not a test of an authenticated browser request or production authorization. Temporary harness files and the non-personal generated guide were kept outside the repository; no fixture or auth bypass was added to the app.

The request returned HTTP 200 with five steps:

| Step | Live action | Server visual |
| --- | --- | --- |
| Open Google Maps | none | none |
| Search for Your Destination | search | action-search-v1 |
| Tap Directions | tap | action-tap-v1 |
| Select Walking | tap | action-tap-v1 |
| Start Your Walking Route | tap | action-tap-v1 |

The search instruction combined tapping, typing and selecting, and received the primary `search` tag. Four eligible steps received illustrations; the open-app step remained text-only. The generated safety warning was retained in a visible step safety note, while app-install/version assumptions went in the collapsed About notice.

The live JSON was then rendered using the real Explore and ExploreVisual components in a server-rendering harness at the second step. Actual markup contained `/explore-visuals/search.svg`, localized accessible image descriptions, guide Help and a collapsed About disclosure. This confirms component rendering from live response data, not a screenshot or interactive browser result.

The browser connector again failed navigation. Therefore the actual user-facing mobile journey, visual placement, VoiceOver and browser dialog interaction remain unverified. No claim is made that mocked or server-rendered tests establish those results. Recheck a fresh guide in the paired learner browser, then test Help/return, enlargement/Close/Escape, large text and small-screen scrolling. Burmese descriptions and full-guide Help also need human wording review.

## Automated checks

176/176 tests passed, including multi-action tags, `none`, invalid/missing metadata diagnostics and text-only fallback, matching/withdrawal restrictions, image failures, English/Burmese descriptions, enlargement/focus, guide-level Help and return position, visible safety, collapsed details, and existing functional regressions. TypeScript, lint, diff checks, production build and Sharp runtime/route-trace checks passed.

## Main files

- `lib/explore.ts`: safety field, metadata diagnostics/fallback and full-guide Help context.
- `app/api/companion/explore/route.ts`: primary-action prompting, safety separation and development diagnostics.
- `app/assistant/explore.tsx`: hierarchy, single Help action and About disclosure.
- `app/assistant/assistant-client.tsx`: full-guide context passed into existing chat.
- `lib/explore-copy.ts`, `app/assistant/parent-chat.css`: localized labels and scoped presentation.
- `tests/explore.test.mjs`, `tests/learner-experience.test.mjs`: new behavior and regression coverage.
