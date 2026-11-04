# Explore 1.1 — local action visuals

Implemented on `pilot/caregiver-usability`, 4 November 2026. No commit, push, merge, deployment, dependencies or database changes are included. Existing caregiver, Health, Home, Games and physical-card implementation files were not changed for this milestone. Earlier uncommitted work and unrelated local changes remain in place.

## Available visuals

Five original static SVG illustrations live in `public/explore-visuals/`: tap, swipe, type, search and go-back. They use high-contrast shapes, contain no third-party artwork or real application interfaces, and have English/Burmese descriptions. Swipe is direction-neutral: the written step supplies the direction. The illustrations explain gestures; they do not identify real app buttons.

No Google Maps or Grab icons or screenshots are shipped. Those remain permission-dependent. This release does not claim any screenshot has been verified. Future branded assets require recorded provenance, permission, relevance and attribution before activation.

## Architecture and matching

- `lib/explore-visuals.ts`: typed, local asset manifest. Each asset records action, application/device restrictions, dimensions, origin, reuse basis, attribution, reviewer/date, review deadline and localized descriptions. Current artwork is project-original. Implementation review does not substitute for learner comprehension or Burmese-language review.
- `lib/explore-visual-matching.ts`: server-only matcher. It requires an active, permission-established, reviewed asset matching the semantic action. Wrong applications/devices, expired reviews, missing provenance/attribution and incompatible context are rejected. Screenshot eligibility additionally requires exact recorded app/OS versions and interface language; unknown context fails closed. Current guide input does not collect these screenshot details, so screenshot use remains deferred. Generic assets deliberately apply across applications/devices.
- `lib/explore.ts`: structured output adds a primary `action` enum (tap/swipe/type/search/go-back/none) and application identifier (google-maps/grab/other). Missing metadata in older responses defaults to none/other. The model schema requires these fields for new generation. Unknown tags are rejected.
- The existing Explore endpoint requests conservative action tagging, then assigns `visualId` on the server. Model-supplied IDs are discarded by parsing; generated URLs are never used. Matching depends on actions, not step position or English text searches. It adds no AI calls and leaves the existing admission budget, authorization and source retrieval unchanged.
- `app/assistant/explore-visual.tsx`: looks up IDs in the local manifest and renders local files as images, without injecting SVG markup. It supports localized alt text, a generic-illustration caption, enlargement with a native dialog, visible Close, Escape and focus return. Leaving Explore closes an open dialog. Broken images show a localized written-step fallback; unknown IDs render nothing. Step changes remount the viewer so one failed image does not suppress subsequent visuals.

AI semantic tags can still be mistaken. The prompt explicitly forbids attaching a visual just to fill space and uses `none` for non-screen, safety, planning and uncertain actions. The server enforces eligibility, not full semantic truth. Human sampling remains necessary. Arbitrary questions remain accepted, with text-only steps where no useful action visual matches.

## Google Maps iPhone reference

The tested synthetic guide uses Google Maps on iPhone, but is not a prewritten course:

| Action in generated instructions | Result |
| --- | --- |
| Open Maps without an explicit gesture | No app icon; text only (`none`). |
| Search for a destination | Generic search illustration. |
| Enter a place name as the primary action | Generic type illustration. |
| Tap Directions | Generic tap illustration, not a picture of the Directions button. |
| Review the route or consider safety | Text only (`none`). |
| Swipe or go back when explicitly instructed | Matching generic gesture illustration. |

Reordering steps does not change the match. A different platform can use the same universal gesture illustration; platform-specific screenshot fixtures are rejected when device or required context differs. No real screenshots, personal locations, app sessions or learner records were used for tests.

## Interface refinements

- The contextual action is now **Help with this step**, with Burmese copy, and is emphasized inside the step. The existing editable chatbot handoff, history and return-to-step behavior remain unchanged.
- Only while Explore is active, the general Ask a Question dock becomes white/outlined with no shadow. It retains its label and large target. The existing dock remains a separate, non-shrinking layout region rather than an overlay.
- Task and clarification inputs use two rows instead of three. Local form spacing is tighter while text remains large and inputs remain resizable.
- Visuals preserve aspect ratio and have a bounded inline width; the enlarged dialog fits the viewport and scrolls. Instructions retain 22px default text and controls retain 56px minimum height. Existing reduced-motion and Burmese typography rules apply.

## Validation and remaining limitations

Final results: **173/173 automated tests passed**; TypeScript, lint, `git diff --check`, production build and existing Sharp runtime/route-trace verification passed.

Automated coverage includes action-based matching, reordered steps, Google Maps iPhone endpoint assignment, invented IDs, platform/locale/version mismatch, withdrawn/pending/overdue assets, local SVG integrity, missing images, English/Burmese descriptions, native dialog open/Close/Escape/focus return, dismissal when leaving Explore, contextual help and trusted visual rendering. Existing full-suite regression tests also run.

All five SVGs were rasterized and visually inspected together. Mobile layout rules and accessibility semantics were checked in component tests. The browser connector again failed navigation during the attempted mobile viewport review; a second development server also could not run alongside the user's existing dev server. The temporary synthetic review page was removed, and the user's existing server was left running. No visual browser/real-iPhone, VoiceOver, actual microphone, paid model generation or Burmese-speaker validation is claimed.

Review the illustrations with older adults: do they clarify the action rather than distract? Review Burmese descriptions with a fluent speaker. Repeat device review before the study. Assets currently have a review deadline of 4 February 2027; the server withholds them after that deadline until their review metadata is refreshed. A future app update or reported mismatch should also trigger review of any branded screenshot assets.

## Local review

Use the existing paired learner session and open Explore. Generate a Google Maps task on iPhone; steps explicitly instructing search/type/tap should show suitable generic visuals. Some steps should remain text only. Enlarge an illustration and close it with Close or Escape. Try Help with this step and Back to Guide, checking the step and illustration remain unchanged. Repeat with a Burmese-language learner and an arbitrary non-screen task. Check offline/broken-image fallback, enlarged text, keyboard navigation and small-phone scrolling.

Checks: `node --test tests/*.test.mjs`, `npx tsc --noEmit`, `npm run lint`, `git diff --check`, `npm run build`. The build's existing Google Fonts downloads require network access.
