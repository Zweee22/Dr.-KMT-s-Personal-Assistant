# Adaptive Explore: local Google Maps prototype

The Explore starting view offers **Google Maps — learn with questions** alongside the existing dynamic task form. No generated guide or Saved Guide is converted. Nine locally defined bilingual checkpoints cover recognition, opening, search, entry, result selection, Directions, travel mode, review and explicit completion. These are a bounded prototype, not a new generation schema or a topic allowlist.

Yes and No open a native modal with answer-specific text. Okay advances only after Yes; No closes the popup at the same checkpoint. The learner must perform/confirm the action before answering Yes. Completion is self-reported, never inferred from another application. Back resets the selected answer/help history for the previous checkpoint. Listen uses the existing voice-selection and stop behavior for questions and explanations. No autoplay.

## Isolated help

`/api/companion/explore/adaptive` reuses existing learner authorization and the existing durable daily AI admission RPC. GET provides server-owned checkpoints and eligible visual IDs without a model call. POST accepts only an allowlisted checkpoint ID, Yes/No and a bounded alternating user/assistant transcript. It reconstructs the task, question and explanation from local server-owned content. Client-supplied profile IDs, system roles, questions and instructions never establish authorization or replace checkpoint content.

The endpoint makes **no general message, history or memory reads/writes**. It uses `store:false` and a new request context containing only this checkpoint's help transcript, task and authorized learner name/language. Household records, other members' messages and general long-term memory are not retrieved. Names and transcript are untrusted data. Device is unknown unless stated in the help conversation. The model is instructed to qualify platform differences, avoid secrets and offer one patient action at a time. No screenshot sharing was added.

Opening help itself is free; each sent help message uses the existing shared allowance. The opening UI displays the current checkpoint and asks what is on screen; the AI responds after the learner sends a message. General Chat remains a separate option and is never used by Still need help.

## Resume and cleanup

One `care-companion:adaptive-explore:v1` sessionStorage entry stores only fixed checkpoint position, selected answer, popup/help state and the bounded help transcript. The opaque scope is derived by the existing server helper from profile/Auth identity; it is not an authorization token. Configuration is reauthorized on remount. The entry expires after eight hours and rejects malformed/oversized content, mismatched identity, unsupported roles and invalid completion state. No credentials or authentication state are intentionally stored. Learners should not enter secrets in help.

Refresh restores the adaptive view, checkpoint and popup/help state. Pause returns to the Explore starting view and keeps progress; selecting the adaptive option resumes it. Return to Explore from help restores the same answer and popup without advancement. Leaving the lesson explicitly, Learning Home, logout, starting a linear generation or opening a Saved Guide clears temporary adaptive state. Browser Back from help returns to the checkpoint through a small existing-history marker; it does not advance. Browser Back to Learning Home is an explicit exit and clears temporary state; use Pause to retain it. Reopening permanently Saved Guides still starts at step one. No automatic Supabase saving or guide history exists.

Session storage is same-tab/same-device, not cross-device; blocked storage leaves in-memory navigation usable. Browser/OS tab eviction can lose state if session storage is unavailable. An in-flight help request may already consume allowance when cancelled. New checkpoint/changed answer clears help messages; same unresolved checkpoint retains them. Help retains at most eight exchanges and offers Start fresh help. No history is written to the database.

## Visuals and limitations

The existing eligibility matcher supplies the official recognition icon, search-field illustration, and separate-state route overview. Travel-mode recognition is text-only to avoid immediately repeating the Directions image; route review can reuse it for a distinct check. Result selection has no suitable reviewed image and stays text-only. Existing provenance, withdrawal, review dates and example-screen notice apply. No assets or private references were added.

This prototype offers qualified common iPhone/Android guidance, not live screen recognition or verified installed-app detection. It does not install apps, start navigation or verify actual completion. Burmese copy and native dialog/voice behavior require a real-device review. Automated tests exercise state, rendered controls, API isolation/admission and existing regression suites; no live model batch or physical-device test was performed. No migrations, dependencies, commits or deployment are part of this local prototype.
