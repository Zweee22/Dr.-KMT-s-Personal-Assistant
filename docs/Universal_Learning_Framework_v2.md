# Universal Learning Framework v2 — current MVP scope

Explore supports digital inclusion and digital/financial literacy for older adults: practical digital skills, smartphone and internet use, digital services, online transactions, scam awareness and financial literacy. Future relevant topics remain supported; the six MVP topics are evaluation examples, not an allowlist.

Prepare → Do → Check → Tips remains the instructional foundation throughout that domain. These are responsibilities, not four mandatory headings, screens or steps. Use the existing 1–10 steps, visible prerequisites, manageable actions, observable checks, conditional preparation and useful tips. Complete instructions must remain useful without a matching visual. Avoid duplicate warnings, completion-only steps, unsupported settings paths and assumptions about devices, accounts or location.

For out-of-domain Explore requests, use the existing `unavailable` response with no steps and a brief, respectful explanation/redirection in `question`, in the learner's language. Do not create detailed household, appliance or gardening tutorials. No new classifier, model call, routing system or UI was added. This is a generation instruction, not a deterministic semantic domain filter.

Ordinary companion conversation keeps its broader scope: factual questions receive direct answers, social/supportive exchanges remain natural, and practical questions can use the same teaching principles proportionately. Explore's domain restriction does not apply to all chat.

## Preserved safeguards and architecture

Existing server-owned consequential-action notes, status/retry checks, evidence retrieval/applicability, conservative visual matching, URL validation, authentication and AI allowance remain. No new schema fields, viewer sections, dependencies or database changes. Saved snapshots/signatures are not rewritten; safety notes continue through the existing Saved Guides, resume and Listen paths. Source retrieval is not proof that every generated statement is correct.

The experimental length-conversion validator and physical/equipment-specific instructions have been removed. Explore does not implement an appliance-safety or general numerical-verification system.

## Current evaluation scenarios

| Scenario | Review focus |
| --- | --- |
| Google Maps walking route | Relevant permission context, destination/mode checks, safe navigation and matching visuals |
| Google Translate text | Language pair, input and recognizable output; no guaranteed translation accuracy |
| Uber ride | Pickup/destination/price review and reliable booking-status checks |
| Generic online food ordering | Items, delivery details and charges; status before retrying |
| Generic online payment | Legitimate form entry versus unsafe disclosure, merchant trust and uncertain payment status |
| Generic online booking | Service/date/time/fees and confirmation reference |
| Change smartphone accessibility text size | Necessary OS clarification only; no unsupported settings paths |
| Recognize a suspicious payment request | Independent verification and no disclosure of credentials or approval codes |
| Manage app microphone/location permissions | Required versus optional access, explicit device context and useful checks |

Use unfamiliar digital tasks beyond these examples to check generalization. Also test out-of-domain redirection in Explore and factual/social/general requests in ordinary chat. Include English/Burmese, known/unknown device, missing evidence and no visual match.

Score preparation, sequence, recognizable cues, checks, useful tips, safety/accuracy, cognitive load, visual independence and appropriate length (0–2 each). Appropriate omission earns credit; filler does not. Unsafe instructions or unsupported external success claims fail regardless of total. Compare followability and reading/listening burden, not minimum length.

## Validation and release review

Scope-alignment tests inspect the instructions actually sent to the model and exercise existing guide/clarification/unavailable paths using mocked responses. They do not prove live model compliance. No live model calls were authorized or made for this correction; no synthetic result is presented as a fresh AI evaluation.

Historical reports below contain real outputs from earlier, broader experiments. Physical-task findings no longer define the MVP release gate. Digital/financial evidence, safety and usability findings remain useful, with their original limitations. Live Burmese quality and iPhone usability still require human review.

- [Focused Phase 1.1 comparison — historical](Universal_Learning_Framework_v2_Phase_1_1_Evaluation.md)
- [Repeated generations — historical](Universal_Learning_Framework_v2_Release_Evaluation.md)
- [Evidence and financial safeguards — historical evaluation](Explore_Reliability_Improvements.md)

No commit, push or deployment is part of this scope-alignment pass. Technical check results and remaining release-review limitations are reported separately.

Scope-alignment validation: 232 automated tests, TypeScript, lint, production build/Sharp verification and diff checks passed. The corrected implementation is technically ready for controlled MVP release review. Out-of-domain generation behavior is prompt-driven and has not been freshly tested with live model calls in this pass. Owner approval is still required before commit, push or deployment.
