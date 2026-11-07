# Dynamic adaptive Explore — Stage 2 (local)

Explore has one task entry and one presentation for newly generated lessons. Google Maps, Google Translate, Grab, Wi-Fi and unfamiliar digital/financial-literacy tasks all use the existing `/api/companion/explore` generation call. Suggestions populate the input; Show Me How submits it. There is no prototype button, topic-specific new-generation bypass or mode selector. Clarification and unavailable responses retain their existing behavior and scope.

## Instructional content and validation

The existing `steps` format is extended additively:

- `heading`: short observable Yes/No question.
- `instruction`: Yes-specific explanation.
- `checkpoint: { version: 1, noInstruction: string, completion: boolean }`: bounded No recovery and final confirmation flag.
- Existing safetyNote, sourceIds, application/action/visualIntent and server-owned visualId remain.

New generation requires checkpoint metadata on every step. The parser rejects unsupported versions, missing/mixed metadata, unsafe URL/HTML strings and incorrect completion placement. Exactly the final checkpoint has completion=true. The count remains 1–10, with no preferred count or fixed teaching stages. Prepare → Do → Check → Tips remains proportional. Question observability, instructional accuracy and good sequence are model responsibilities, not semantically proven by schema validation.

Yes → Okay advances; No → Okay stays. The final Yes → Okay explicitly completes. Back clears the previous checkpoint's answer/help transcript. Leaving explicitly clears temporary state. Completion is learner-reported, never inferred from another app. Listen reads the original saved language, current question or explanation and relevant safety note. Essential safety notes remain visible beside questions and inside answer popups.

The existing financial retry/completion checks now inspect both Yes and No explanations. Server-owned consequential safeguards remain visible, unchanged and localized. Existing device/evidence filtering and fixed source retrieval are retained. Missing supporting evidence gets the existing plain-language uncertainty notice. Matching uses current semantic metadata and reviewed assets only; identical consecutive visuals are suppressed. Withdrawn, stale or incompatible assets fall back to text on reopening. No new assets were introduced.

## Persistence and compatibility — no database migration

The outer SavedSnapshot remains version 1, satisfying the installed save RPC's version/kind checks. The nested checkpoint payload is independently versioned. This is an additive JSON content extension, not a database schema change. Existing table, learner mapping, RLS, service-only save RPC, 30-guide and 256 KiB limits are unchanged.

Saving remains **explicit/manual only**. No Recent Guides, automatic database saves or history were added. The existing signing algorithm, profile binding, HMAC domain and environment key are unchanged. Old snapshots and signatures remain valid; old linear guides open in the existing viewer without conversion or a mode selector. Adaptive saved guides open at step one in their saved language. Sources and their checkedAt timestamps remain historical; opening never regenerates, refetches evidence or consumes AI allowance.

Instructional content stays in the signed snapshot; progress remains separate. The existing active-guide session entry stores the signed envelope and index/completion status; the bounded adaptive session entry stores snapshot ID, answer, popup, isolated transcript and checkpoint position, scoped to the existing profile/Auth-derived scope. On refresh the existing active endpoint authorizes and verifies the snapshot before rendering. The adaptive viewer accepts interaction state only for that snapshot ID and a valid checkpoint position. A different lesson or explicit saved-guide reopening does not inherit another lesson's help/progress. Eight-hour, same-tab/session-storage limits remain; blocked/evicted storage can prevent refresh recovery. Logout and identity changes retain existing cleanup.

The fixed nine-checkpoint Maps prototype and its authenticated GET endpoint are retained for compatibility and regression comparison; new tasks do not use them. Existing prototype session entries can still resume. There is no new visible way to choose the fixed prototype over generated lessons.

## Explore Help

The existing help POST endpoint now accepts the signed envelope for generated lessons and a stable `step-N` identifier. It authenticates the exact snapshot against the authorized profile, validates/normalizes its content, checks checkpoint bounds, and reconstructs title/task, device, saved language, question, chosen answer, explanation and safety context on the server **before quota admission**. Client-supplied questions/profile IDs do not establish context or authorization. Tampered/cross-profile envelopes fail closed. The legacy fixed-checkpoint context is still reconstructed server-side for old prototype sessions.

History remains an alternating, bounded user/assistant transcript scoped to this checkpoint. It is untrusted conversational data, not a system instruction. There are no General Chat history/memory reads or writes, no cross-household reads and no automatic long-term memory extraction. OpenAI store:false is retained. Only sent help messages consume the shared daily allowance; opening/returning/reopening/saving/removing do not. A cancelled request may already have consumed admission.

Return to Explore restores the same answer, popup and checkpoint without resolving or advancing. The UI keeps the current step/question as its primary help context, removes the extra Explore Help page heading, and hides repetitive speaker labels visually while retaining screen-reader identification. The global Ask a Question dock is hidden throughout Explore, including its landing page; Home and General Chat remain available. The one-row growing composer, safety reminder and conversation bubbles are retained.

## Checks and remaining limits

Focused mocked tests cover variable counts, schema rejection, No recovery, explicit completion, signed Help context, profile/role/origin isolation, quota admission, original language, manual persistence, legacy signatures, visual fallback, snapshot-bound resume and the generated viewer path. Existing regression tests cover General Chat, Saved Guides, audio, authentication and source/financial safeguards. No large live generation batch or production data access is part of this work.

Real iPhone/Android, VoiceOver, keyboard/scroll behavior, Burmese wording and browser speech quality still need manual review. Mocked fixtures verify plumbing and safeguards, not actual model instructional quality. No semantic validator can guarantee every generated question is observable or every procedure correct. Financial lexical checks retain their existing documented coverage limits. A small approved live review can assess those qualities before release.

No migrations, new dependencies, new secrets, deployment settings or additional model pipeline are required. Deploying the code makes new generations adaptive; rollback to pre-Stage-2 code would not understand new checkpoint metadata as adaptive content, so preserve this version if adaptive lessons have been saved. The existing legacy reader can still display their Yes instructions, but would omit No recovery; forward compatibility should not be assumed for an application rollback.

Implementation is local only: do not commit, push, deploy or change the database without approval.

## Targeted post-review corrections (local; no new live generations)

Based on `/tmp/Care-Companion-Stage-2-Limited-Quality-Review.md`:

- The existing transaction detector now recognizes ride-booking verbs followed by bounded provider/modifier words before taxi/cab/ride. The exact Grab request and other provider names are covered without provider-specific instructional sequences.
- A coarse missing-location gate returns the existing localized clarification response for ride bookings with no supplied country/clarification or explicit `in …` location phrase. It runs after the unchanged learner authorization and single daily admission, before source retrieval or OpenAI. It adds no model call, but the request still uses its existing admission. This gate checks presence, not geographic validity or actual service availability. A vague/unrecognized location can still need further clarification; it is not a geocoder.
- New adaptive payment instructions that request performing a payment must contain detectable review, positive learner-controlled authorization in a Yes explanation, and a later observable transaction-status checkpoint. Pure scam-awareness/understanding tasks are excluded. Missing phases, negated authorization and status-before-authorization fixtures are withheld using the existing unavailable response; there is no automatic rewrite or regeneration. The lexical checks cover tested English/Burmese wording, not every paraphrase, and may conservatively reject a valid unfamiliar formulation.
- Known cancellation-and-retry wording is withheld for consequential tasks unless status, cancellation rules, possible fees and confirmed cancellation are explicit in the supplied text. The existing missing-confirmation payment-retry checks remain. Negated warnings are not treated as instructions to cancel. These are narrow lexical defenses, not proof that every transaction procedure is safe.
- Wi-Fi output matching the observed indicator-implies-internet claim is withheld. Accepted Wi-Fi guidance receives a bounded, localized note distinguishing network association from internet access and suggesting a webpage the learner already trusts. No generated URLs are permitted. The note is idempotent; overflow withholds rather than truncates safety information.
- Exact repeated questions (case/spacing/question-punctuation normalized) are withheld only in newly generated adaptive lessons. Semantic/rephrased duplication is not reliably detected.
- Prompt instructions ask for observable questions, acknowledgment of already-completed actions, no redundant final result checkpoint, version-neutral control descriptions, a real connectivity check, explicit payment submission between review and status, conditional receipt handling, cautious security-indicator language and distinct booking/search/review/status phases. These are encouraged, not deterministically proven. No Google Translate tutorial was hardcoded.

All new checks run only in generation/reliability processing, not on opening signed saved lessons. The snapshot format, signature domain/key, Help isolation, UI progression, visual eligibility, authentication, daily budget and legacy readers remain unchanged. Already-saved instructional text is not silently rewritten. Historical problematic text remains historical; this pass does not claim it was corrected in existing snapshots.

Focused tests replay the observed failure patterns with mocked fixtures and verify positive, negative, awareness and Burmese cases. No additional live generation has been made. Real model compliance and paraphrase coverage remain unverified until separately approved limited testing.
