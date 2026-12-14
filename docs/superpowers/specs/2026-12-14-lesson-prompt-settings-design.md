# Lesson prompt settings — design

Owner decisions (14 Dec 2026): what caregivers may create with AI is controlled **only by instruction prompts in Settings**, not by code checks; the **safety rules are editable too** (owner chose this over keeping them locked). Approved design.

## Intent
Caregivers (currently trusted contributors) should be able to create any lesson the admins allow. The app-name check ("Uber" ⇒ Uber category) blocked "order food from Uber Eats" under Food ordering, and every new app would need another exception.

## Approaches
1. **Chosen — two editable prompt boxes in Settings → AI lesson creation**, pre-filled with today's text; code checks on category removed.
2. Keep allowed/blocked topic fields and add exceptions per app — the owner rejected per-scenario exceptions.
3. Keep safety locked, scope editable — owner chose editable safety.

## Design
- `lessonAuthoring` becomes `{ dailyPerCaregiver, dailyGlobal, categories, scopeInstructions, safetyRules }`; `allowedTopics`, `blockedTopics`, `blockedReply` are removed. `scopeInstructions` and `safetyRules`: text ≤ 8000; defaults = today's prompt text (scope paragraph; consequential-action safety, financial privacy, no personal identifiers, no invented controls), so behaviour is unchanged until an admin edits them.
- Prompt: the scope box replaces the fixed "Explore supports…/out-of-domain/no gardening" sentences; the safety box is placed **last** in the generator rules. The category is described to the AI as a label only. The server app-name check is removed.
- Unchanged code checks (not instructions): secret/contact/link filter on AI lesson text, publish-time "try again" check on order lessons, consequential safeguards added by the server, daily-limit admission, category switches.
- Admin UI: two TextAreas (rows 12) with a warning banner on the safety box, like "Core safety rules".
- Database: validator accepts the old block shape (in case it was saved) and the new one; old saved versions stay valid.
- Builder's call: the "untrusted input", evidence and one-question rules stay in code (they protect against prompt injection and API misuse, not lesson scope).

## Release
Release 13 (includes the Uber Eats fix branch). Migration applied with owner approval before merge.
