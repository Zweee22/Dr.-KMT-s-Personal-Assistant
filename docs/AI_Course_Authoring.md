# AI-assisted course creation

Approved caregivers can choose **Create with AI** or **Create from scratch** from the existing **Create a lesson** action. The seven supported publishing categories remain unchanged. Generation creates a private draft and labels it **Started with AI** in the editor. Adaptation, human review, private publication and sharing retain their existing workflow.

The form keeps the request and teaching preferences through clarification, failure and quota messages. The manual option carries over the selected topic and language. It leaves lesson text blank so private instructions are not copied into learner content. A local location check can ask a focused question before a paid call. Generation accepts one clarification answer and then returns either a usable draft or a manual fallback.

Optional personalization verifies the selected person belongs to the caregiver. The model receives only the three explicitly selected device, pace and starting-point values, plus the lesson request and applicable evidence. Step suggestions use only the selected saved step's question and Yes/No text, topic and language. Accepting a suggestion edits the working copy; it requires a separate save and publication action. A change to the source step or revision invalidates the suggestion.

## Configuration and release

The feature reuses the existing OpenAI credential, Explore model settings, source allowlist, teaching instructions, reliability rules and reviewed visual registry. The model cannot choose generated URLs or upload images. Source retrieval and the ungrounded-instruction filter are safeguards, not proof of factual accuracy. Caregivers must review the draft and illustrations before publishing.

- Administration → Settings → **AI lesson creation** (Release 12) sets the daily drafts per caregiver (default 8, 0–100; 0 turns AI drafting off) and for the whole app (default 100, 1–10,000), which categories AI may draft, and (Release 13) the editable **Lesson scope instructions** and **Lesson safety rules** prompts; the category is only a label. The former `EXPLORE_AUTHORING_DAILY_PER_CAREGIVER` / `EXPLORE_AUTHORING_DAILY_GLOBAL` environment variables are no longer read. The safety-rules prompt is placed last; server checks (secret/link filter, order-lesson publish check, payment safeguards) are code and not affected by the prompts.
- One request per caregiver can be in flight. Requests have a 150-second admission lease and a model execution limit of 65 seconds. Paid attempts, including failed calls and model clarification turns, count toward quota. A local preflight question uses no allowance.
- Request IDs are durable and store only a keyed request fingerprint, action, timestamps, status and generated draft ID where applicable. A lost response can recover the generated draft ID without another call. Step suggestions and clarification text are transient; after a lost result, the caregiver can choose a new attempt. No prompt or suggested wording is stored in the ledger.

Apply `supabase/migrations/20261129140000_explore_ai_authoring.sql` before the matching app. The additive migration does not change Phase 5.1 routes. The rollback file disables admission and completion while retaining generated drafts, their origin marker, and the request ledger. No new environment variables are required at default limits.

## Validation before release

In a disposable or staging project, test approved and denied accounts, one in-flight request across simultaneous sessions, configuration and UTC quota boundaries, abandoned requests, and private draft and suggestion behavior with real Supabase Auth and PostgREST.

Use a dedicated authorized model credential to run real English and Burmese generation. Compare the exact generated text to platform-specific official documentation for observable controls, check the progression and No branches, and have a Burmese speaker check naturalness and terminology. Record actual outputs and errors before accepting teaching quality. Automated test fixtures exercise the application contract and are not live generation evidence.
