# Milestone 4 — Explore 1.0

Implemented locally on `pilot/caregiver-usability`, 4 November 2026. Baseline: [Product Vision v1.0](Care_Companion_Product_Vision_v1.md) and [Explore plan](Product_Vision_Review_and_Explore_Plan.md). No commit, push, merge, deployment, migration or live database test is included.

## Delivered behavior

Learner Home now has Explore, Games, My Health and My Home. Ask a Question stays available. Games retains the existing four-suit card experience, physical-card browser and optional arrangement game. The caregiver dashboard, references, chatbot, memory and existing medication features remain in place.

Explore accepts arbitrary typed tasks and has Google Maps, Grab Taxi and Wi-Fi suggestions. Suggestions invoke the same generation path as typed questions. Existing voice transcription fills an editable task or clarification answer; it does not automatically submit. Phone and country/city details are optional at entry. Essential missing details are requested through a clarification response, preserving the original task and earlier answers across rounds.

A guide renders one numbered step at a time with Previous, Next Step, Ask for Help, View All Steps and a clear end state. No scores, levels, unlocks or assessments are added. Ask for Help appends the title, current step number, heading, instructions and a localized question to the existing editable conversation draft. It does not automatically send. Existing conversation history remains available, and Back to Guide returns to the mounted guide at the same step. Returning Home also retains the guide during that visit; a full reload does not persist it.

Instruction type is 22px at the default root size; controls are at least 56px high. Labels, landmarks, focus movement, a live step counter, wrapping navigation and reduced-motion styles are included. English/Burmese UI copy, preferred-language generation and Burmese font fallbacks/line spacing are provided. Burmese wording still requires human review, and actual font availability varies by device.

## Generation and boundaries

`POST /api/companion/explore` uses the existing same-origin check and authenticated profile resolution; only a currently mapped end-user session is accepted. Request bodies and fields are bounded. It shares the existing durable `admit_companion_ai_message` budget with chat, including clarification requests. No new database objects are needed. Existing admission infrastructure must already be installed for this feature to work, just as for chat.

The endpoint reuses the installed OpenAI SDK, Responses API and `gpt-4.1`. It requests strict JSON-schema output, disables API response storage, checks completion status and validates the result again before returning it. The model can return a guide, clarification or an unavailable explanation. Invalid output, refusals, interrupted responses, timeouts and quota failures produce recoverable error states rather than partial guides.

Only the submitted task, device, country/city, clarification transcript, selected public source excerpts and preferred output language enter generation. Caregiver notes, Health/Home records, photos and conversation history are not loaded for guide generation. No task query or private profile detail is sent to source websites; retrieval URLs are fixed. Guide requests/results are not explicitly logged or persisted by this feature. An explicitly sent Help question enters the existing chat pipeline and its normal history/memory behavior.

The Explore instructions are separate from chat's source-hiding constitution. Existing conversational behavior is preserved. Generated text is rendered as plain React text; arbitrary model URLs, HTML and invented source IDs are rejected. There is no second chatbot.

Structured-output usage follows the [official OpenAI guide](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses). The installed Next.js route-handler and client-component guides were read before implementation.

## What source checking means

The first resource registry covers official Google Maps directions and Wi-Fi setup on iPhone/Android:

- Google Maps Help: `support.google.com/maps/answer/144339`, with explicit iOS/Android and English parameters.
- Apple Support: `support.apple.com/en-us/111107`.
- Android Help: `support.google.com/android/answer/9075847?hl=en`.

These pages were reviewed for the intended topic during development. Runtime selection uses recognized Google Maps/Wi-Fi task wording and an explicitly supplied device; an explicit iPhone/Android answer in clarification can supply that device. English brand names and limited Burmese topic matching are supported. This is a small registry, not general web search or semantic coverage of every possible task phrasing.

Before use, the server fetches the exact registered URL with no redirects, a six-second fetch timeout and a 2.5 MB decoded-body limit. It requires successful HTML retrieval, the expected article title and expected topic/action markers. Scripts, styles and navigation markup are stripped; a bounded plain-text excerpt is passed as untrusted evidence. Failures, consent pages, unexpected content and oversized pages are withheld. Links and labels are supplied by the registry, never by model output. The model may reference only provided source IDs and must associate them with relevant steps. Only used resources are displayed, with check dates and step numbers.

**This is an automated retrieval/topic check plus model-selected grounding, not independent verification of each generated step, interface version, translation or country-specific applicability.** The UI states this distinction. No page is labeled simply “verified.” A title/marker match cannot guarantee page accuracy or detect all interface drift. The model can still misunderstand evidence; real task/device review remains necessary.

When no usable resources exist, the guide explicitly says that supporting instructions could not be checked. Unsupported individual steps also carry a limitation. Grab and arbitrary tasks may produce qualified text guidance or clarification without links. There is no arbitrary URL fetching, invented tutorial link, video verification or screenshot pipeline. All guides are text-only with an explicit screenshot limitation. The registry can later be expanded through editorial review; do not treat search discovery alone as verification.

## Files

| Files | Purpose |
| --- | --- |
| `app/assistant/explore.tsx` | Input, suggestions, clarification, step reader, source display and error/retry/cancel states. |
| `app/api/companion/explore/route.ts` | Authenticated generation, shared admission budget, evidence retrieval and strict output handling. |
| `lib/explore.ts` | Request/result types, schema, validation and editable Help context. |
| `lib/explore-sources.ts` | Fixed official resource registry and bounded retrieval checks. |
| `lib/explore-copy.ts` | English/Burmese Explore copy. |
| `app/assistant/assistant-client.tsx`, `learner-home.tsx`, `lib/learner-copy.ts` | Separate destinations and preserved guide/chat return state. |
| `app/assistant/voice-input.tsx` | Optional language prop and Burmese status/error rendering for Explore; existing callers retain their previous behavior. |
| `app/assistant/parent-chat.css` | Scoped large-text Explore styles and responsive/reduced-motion rules. |
| `tests/explore.test.mjs`, `tests/learner-experience.test.mjs`, `tests/companion-chat.test.mjs` | New functional coverage and updates to existing navigation/test dependency fixtures. |

## Validation

Final checks: **164/164 automated tests passed**, TypeScript passed, lint passed, `git diff --check` passed, and the production build plus Sharp runtime/route-trace verification passed. The first sandboxed build could not fetch the existing Google Fonts; the network-enabled build succeeded.

- Automated tests cover typed/suggested tasks, structured output rejection, missing/invalid sources, device-specific fixed URL selection, bounded retrieval failures, origin/auth/budget denial, language selection, private-context exclusion, multi-round clarification, step navigation, Help draft/history preservation, return to the mounted guide, end state, editable voice transcript handoff, text-only rendering and retry after failure.
- Existing chat, authorization, caregiver, medication, image, voice, history and reference tests are included in the full suite. These use mocks; no real learner information or live database writes were used.
- All four registry pages passed a live retrieval/topic check through the actual retrieval helper after its initial download cap was corrected for Google's larger HTML pages. No learner data was sent.
- Live paid AI generation and real microphone recording were not exercised. Model wording, source-to-step correctness and actual Burmese output therefore remain provisional.
- The requested iPhone-sized visual journey could not be completed: the browser connector failed to navigate, and native Chrome access was not approved. A temporary synthetic review route was removed and its development server stopped. No browser fixture or authentication bypass remains in the application. Responsive styles and component tests do not substitute for a real-device visual/accessibility review.

## Local testing

1. Run `npm run dev` using the existing environment configuration. Open a previously paired learner session through the normal Companion entry. Explore is learner-only; caregiver preview mode keeps its existing conversational interface.
2. Open Explore. Choose Google Maps, or type a task. Expand Phone and location details to choose iPhone/Android, or answer the clarification question. Choose Show Me How. Source retrieval and live generation require network access and the existing API credentials; generation uses the normal daily AI allowance.
3. Move forward and back, open View All Steps, and select Ask for Help on a middle step. Confirm its draft is editable, existing chat is intact, nothing was sent automatically, and Back to Guide restores the same step.
4. Finish the guide, review the last step, try a new arbitrary task, and check Grab/Wi-Fi suggestions. Confirm a task with no checked resources shows the honest text-only/source limitation.
5. Repeat using a Burmese-language profile. Where recording is supported and microphone permission is granted, check Speak → stop → review transcript → explicitly submit. Test denied permissions and offline/retry behavior.
6. On a real iPhone, review 390×844 and smaller screens, large text, keyboard appearance, VoiceOver, focus, external-resource navigation and background/reopen behavior. Check Home, Games/card lookup, Health, Home references and chatbot still work. Returning from background retains the pre-existing default-Home behavior; reopen Explore to resume its in-memory guide.

Run checks with `node --test tests/*.test.mjs`, `npx tsc --noEmit`, `npm run lint`, `git diff --check` and `npm run build`. The existing Next.js Google Fonts setup requires network access during an uncached build.
