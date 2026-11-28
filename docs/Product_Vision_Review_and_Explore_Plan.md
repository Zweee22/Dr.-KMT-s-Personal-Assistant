# Product vision review and proposed Explore plan

Reviewed: 4 November 2026. Baseline: [Product Vision & Scope Reference v1.0](Care_Companion_Product_Vision_v1.md), decision date 3 November 2026.

This is a source-code review and a proposal, not an implementation or a live-system audit. No new features, database operations, or runtime validation were performed. The supplied vision is preserved verbatim. Its product decisions guide this proposal; historical implementation claims in the document are not independent evidence of current Git or deployment state.

For future product decisions, use the agreed vision as the baseline. Older documents such as `Project_Scope.md`, `CARE_COMPANION_MASTER.md`, `learning-focused-ux.md`, and `interactive-card-game.md` remain useful implementation/history references, but their older navigation and milestone proposals should not override it. They have not been rewritten in this review.

For future Explore work, follow the [confirmed decisions of 28 November 2026](#confirmed-decisions-for-future-explore-work). The sections below retain the earlier review and proposal.

## Current alignment

| Area | Evidence in current source | Recommendation |
| --- | --- | --- |
| Caregiver dashboard | `app/dashboard/dashboard-client.tsx` retains profile selection, About, Health & Healthcare, Home & Services, Reference Photos, Companion Access, and medications. | Retain configuration and access flows. No dashboard redesign for Explore. |
| Learner foundation | `app/assistant/assistant-client.tsx` starts at Home, keeps the card component mounted, retains conversation state during navigation, and exposes Ask a Question outside chat. | Reuse the shell, focus handling, and conversation/draft behavior. |
| My Health | `app/assistant/reference-information.tsx` and `lib/learner-reference.ts` render saved medicines, allergies, emergency contacts, conditions, and healthcare information. A medication-page link is present. | Retain as saved information, with its existing treatment-plan disclaimer. Preserve existing medication functionality; defer expansion. |
| My Home | The same reference components display Wi-Fi network name, household instructions, utility contacts, and household details. Reference projections exclude a Wi-Fi password. | Retain reference access and existing privacy boundaries. Do not add automation or sensitive-password storage. |
| Flexible companion | `app/api/chat/route.ts`, `lib/buildContext.ts`, and `lib/constitution.ts` provide personalized conversation, preferred-language instructions, image support, history, card context, and conditional web search. | Preserve chat and card-aware questions. Use it for clarification of a guide rather than requiring a card. |
| Physical deck | `lib/learning-catalog.ts` combines the card library and artwork manifest for 52 cards. Browser, suit/rank lookup, printed text, enlargement, and editable card-question handoff exist. | Keep as an optional tangible entry point; preserve locked designs and plan a reviewed Burmese edition. |
| Accessibility and language foundation | English/Burmese core labels in `lib/learner-copy.ts`; labeled controls, focus movement, image dialog, voice input, and safe basic reply rendering in learner components. | Reuse and extend selectively. Human language review and real-device accessibility remain necessary; source inspection does not establish usability. |

## Adjustments and gaps

1. **Explore is currently a card/game destination.** `learner-home.tsx` labels it “Explore Games”; `assistant-client.tsx` opens `CardLearningGame`. `learning-explorer.tsx` is a card browser, not a free-form how-to guide. There is no distinct structured Explore input/result flow in these components.
2. **Separate Explore and Games in the existing shell.** Proposed principal destinations: Explore, Games, My Health, My Home, with Ask a Question readily available. Keep the present learner display and caregiver interface as the foundation.
3. **Guide reliability needs an explicit workflow.** `lib/router.ts` enables chat search through keywords; an ordinary “How do I use Google Maps?” does not itself trigger search. `lib/constitution.ts` suppresses sources unless asked, and the chat response principally returns reply text and optional card/reference-photo payloads. Existing chat does not supply a dedicated checked-source and authentic-screenshot contract for Explore. Resolve this with explicit Explore behavior rather than assuming the general chat pipeline satisfies verification.
4. **Existing images serve different purposes.** Deck artwork and private caregiver Reference Photos are useful, but neither establishes a maintained collection of authentic app screenshots. Do not repurpose private photos as a shared tutorial library.
5. **Games currently reinforce card order.** `card-learning-game.tsx` offers all four suits directly and an optional A–K arrangement challenge. No topic-access lock was found in that flow. Completion displays next-level Coming Soon placeholders; this can suggest progression despite the absence of a real course. Keep the game optional and frame completion only as arranging cards. Practical scam decision scenarios are still missing from this flow.
6. **Topic names and localization need selective adjustment.** Digital Maps and Staying Connected are narrower than Directions and Home System; align new digital navigation without redesigning printed cards. Core Burmese labels exist, but editorial card titles and printed content remain English, and not all messages are localized. Review Explore instructions and scam explanations with Burmese speakers.

## Deprioritize, without deleting

- More card-order mechanics, celebrations, completion tracking, and next-level/course scaffolding. Maintain current functionality; do not use completion as knowledge evidence or an access condition.
- Building thirteen lessons per suit or prebuilding comprehensive courses. Begin with one useful task and a small evidence-backed content set.
- New decks, visual redesign of locked cards, extensive dashboard redesign, medical-platform expansion, home automation, and sensitive credential features.
- Arbitrary automated screenshot generation/retrieval promises. A text-only answer with an honest limitation is preferable when authentic supporting assets cannot be checked.

## Proposed implementation sequence — requires approval before feature work

### 1. Design a concrete Explore journey first

Use “How do I find a route with Google Maps?” as the first design case. Define task input, optional voice input using the existing transcription experience, preferred language, and only necessary device/country/app clarification. The result should contain a clear task title, short prerequisites, concise numbered actions, relevant optional screenshots, separately listed checked sources, and an action to ask about a specific confusing step.

Show loading, retry, missing context, unavailable sources/images, and honest text-only states. Let the learner ask without a physical card and without any game completion. Initial entry may offer a few task suggestions, but must accept the learner's own question. Do not advertise Grab coverage until a suitable device/country-specific example is checked.

Reviewable output before coding: an Explore screen specification and one fully sourced example, including a text-only fallback and English/Burmese copy for review. Exact layout remains a design decision.

### 2. Define a feasible evidence and image workflow

Start with a small manually reviewed source/asset registry for pilot tasks, while allowing open questions to receive qualified text guidance. Prioritize official help, then relevant independent tutorials, including YouTube only where checked. Treat search results as candidates, not verified evidence.

For each source record: exact URL, publisher, task/step relevance, language, device/platform, country constraints, reviewer/check method, checked date, and recheck status. A working URL alone is insufficient: inspect the content and confirm it supports the associated steps. For videos, review the relevant segment and retain its timestamp. Define verification narrowly as checked applicability at that time, not an accuracy guarantee.

For screenshots: obtain official assets with appropriate reuse permission or capture the real interface on a test device; record provenance, app/device/version/date, applicable step, permission basis, and accessible description. Exclude personal account details. Never substitute generated illustrations for real screenshots. Check for interface drift; withhold stale or unreviewed assets and links and explain their absence.

Define how any future automated fetching handles untrusted external content, unsafe URLs, redirects, and personal information before implementing it. Keep source content as evidence, not model instructions. Agree who reviews sources and when updates trigger rechecking. Do not promise live verification for arbitrary questions in the MVP.

### 3. Implement the smallest Explore slice after design approval

Reuse learner authorization, language preference, accessible controls, voice support, and existing conversation capabilities. Add a distinct structured guide contract and display with steps, context qualifiers, source records, and optional approved images. A model-produced URL or image must not become a checked asset merely by appearing in generated output.

Keep task context and the selected step available for an explicit Ask a Question handoff; preserve editable drafts and existing history. Avoid including private Health/Home information in external searches. Prefer request-local guide state initially; justify persistent storage or schema changes separately. Read the installed Next.js guides before writing application code, as required by `AGENTS.md`.

Review and validate this single end-to-end journey before expanding task coverage. General questions without evidence coverage must remain possible with explicit limitations or clarification; the registry must not become a new course gate.

### 4. Adjust navigation and introduce a small scam game set

Within the current learner shell, give Explore the primary position and Games its own destination. Retain Health, Home, chat, physical-card lookup, and the legacy arrangement game in a clearly optional location to be agreed during design. Preserve existing game state without turning it into progress requirements.

Then add approximately three short reviewed scam scenarios, such as an unknown link, an urgent money request, and a caller requesting a code. Ask for a safe next action, explain the reason, allow retry, and avoid punitive scoring. These scenarios are a proposed scope, not approved content or implemented features.

### 5. Validate usefulness and prepare Burmese materials

Check guide applicability on the target device, screenshot provenance, source/step relevance, stale/unavailable evidence handling, arbitrary questions, preferred language, and step-specific chat handoff. Run relevant existing authorization, chat/history, voice, image, reference, and learner-navigation checks when implementation changes those paths. Verify no game completion is required and existing dashboard/Health/Home/medication flows still work.

Test on real phones with older adults: can they find a relevant guide, follow a step, identify the next action, ask for clarification, and choose a safe response? Observe assistance required, comprehension, and confidence; do not infer mastery from card-order success. Include large text, keyboard/screen-reader access, poor connectivity, and Burmese comprehension. Prepare the Burmese deck edition with human language and production review while keeping the locked designs.

## Immediate proposed next step

Approve a design-only Explore specification and one sourced Google Maps example before feature implementation. Resolve the target test device/country, screenshot acquisition method, source-review owner, and exact placement of optional card activities through that concrete design review. No application changes are authorized by this report.


## Confirmed decisions for future Explore work

Confirmed 28 November 2026.

- Older adults receive human-published lessons only.
- Authorized caregivers can publish private lessons directly to their own household without external approval.
- Public community lessons require peer review and formal approval before publication.
- Caregiver content creation is optional. Caregivers can browse, share, request, rate, and provide feedback on existing lessons.
- Sharing a public lesson references the original course and keeps a single copy.
- AI can assist with course development. Publication requires an authorized person.
- Preserve the existing UI and UX, visuals, design patterns, and reusable components. The developer responsible for visual design owns future UI and UX improvements.

These decisions guide subsequent development. Phase 2 requires a separate start decision.
