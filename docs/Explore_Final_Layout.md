# Explore final layout — 4 November 2026

Local branch: `pilot/caregiver-usability`. This pass changes only `app/assistant/explore.tsx`, `lib/explore-copy.ts`, `tests/explore.test.mjs` and this report. Earlier/unrelated working-tree changes remain untouched. No dependency, database, commit, push, merge or deployment changes.

## Starting page

Removed the visible duplicate question label and the phone/location disclosure, selects and country input. The task textarea is named accessibly by the retained What would you like to learn? heading. Task/voice input remains. The order is heading, textarea, Speak, Try a task and three suggestions, then Show Me How. Existing voice/privacy hints remain. The primary action is in normal flow, not a sticky overlay.

Suggestions now populate the editable task and expose selection with aria-pressed. They do not send a request. Show Me How submits the selected/typed/spoken question through the existing generation endpoint.

Internal device/country fields remain unknown/blank by default; no platform/location is inferred from the browser. Existing server interpretation of explicitly supplied task/clarification context and essential-device/location clarification behavior is unchanged. No configuration controls are required to generate a device-specific guide.

## Actual guide-rendering path

`Explore` in `app/assistant/explore.tsx` owns both the current-step article and inline completion branch. There is no separate completion component or shared new-task field. Inspection at the start of this pass found the previously removed new-task controls already absent from both branches. The reported field was not reproduced in the current source/rendered component tests; no unsupported claim is made about a cached/running client being its cause.

The primary task form is conditional on no result. It is absent from every guide step and completion. Unused English/Burmese new-task labels were also removed. Tests render the actual component after generation, navigate all steps and completion, and assert no form/input/textarea or Ask About Another Task control appears. This is structural removal/verification, not CSS hiding.

Home → Explore still mounts a fresh task input; chatbot return preserves the guide/step. The floating chatbot is implemented outside Explore and was not changed. Listen, visuals, safety, Previous/Next, voice transcription, sources and reliability checks are preserved.

## Validation

190/190 tests passed; TypeScript, lint, diff checks, production build and Sharp runtime/route-trace verification passed. Checks cover English/Burmese heading/naming, absent configuration controls, selected task population without automatic submission, suggested-task order, explicit submit payload with unknown device/blank country, clarification rounds, voice transcript editing, all-step/completion rendered structure, new-guide entry and chatbot/audio regressions.

Real-device browser layout and audible speech were not newly verified in this pass. Component rendering tests do not establish those results. If a device still shows a new-task field inside a guide, compare its running client with the current local build before attributing the cause; the tested current rendering path contains none.
