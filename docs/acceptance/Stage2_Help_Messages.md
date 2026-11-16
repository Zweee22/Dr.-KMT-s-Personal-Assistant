# Stage 2 — "Ask my caregiver" acceptance record

Branch `feature/caregiver-help`. Feature notes: `docs/Stage2_Caregiver_Help.md`. Burmese review list: `docs/Stage2_Burmese_Review.md`.

## A. Automated checks (16 Nov 2026)

| Check | Result |
|---|---|
| Node tests | 387 / 387 pass (10 help-thread + 7 push tests new) |
| `tsc`, lint, production build (+ Sharp), `git diff --check` | pass |
| Disposable SQL tests (Docker Postgres 15): `caregiver_help.sql`, `push_subscriptions.sql` | all cases as expected (actor checks, cross-household denial, idempotency, daily cap, immutability, targets limited to current parent / approved owner, gone-endpoint cleanup, no browser access) |

## B. Live database

Migrations C (`20261116120000_caregiver_help.sql`) and D (`20261116150000_push_subscriptions.sql`) applied with owner approval, pre/post-checks and undo scripts — see the activation record in `docs/Stage2_Caregiver_Help.md`.

## C. Manual acceptance

| # | Test | Environment | Result |
|---|---|---|---|
| 1 | Switches off → no button, no tab, APIs `feature_disabled` | localhost | ✅ (tab hidden until "Ask my caregiver" switched on) |
| 2 | Parent sends "Ask my caregiver" from the step explanation popup; context shows lesson, step, answer | localhost, desktop browser | ✅ after fix `0cfd38b` (sheet was hidden inside the closing popup) |
| 3 | Caregiver sees Help requests tab with context card (step 2 of 6, answer "No") | localhost | ✅ |
| 4 | Caregiver turns on notifications | localhost, Safari (macOS) | ✅ after fix `aa8b49c` (opt-in hung: worker scope vs `/dashboard`) |
| 5 | Parent message → caregiver push notification delivered | localhost, Safari (macOS) | ✅ (subscription shows a successful delivery, 0 failures) |
| 6 | Caregiver reply appears in parent "Messages from my caregiver" | localhost | ✅ |
| 7 | Parent opts in → caregiver reply → parent push notification | localhost | ☐ not yet tested |
| 8 | Real iPhone: parent Home Screen app receives reply notification with app closed | Production (HTTPS) | ☐ after Release 2 |
| 9 | Real iPhone: caregiver dashboard added to Home Screen receives request notification | Production (HTTPS) | ☐ after Release 2 |
| 10 | Resolve / reopen; parent reply reopens | localhost | ☐ |
| 11 | Parent daily cap message (21st message) | SQL-tested only | ☐ optional in UI |
| 12 | Screen reader (VoiceOver) + 200 % text on the Ask sheet and messages view | device | ☐ |
| 13 | Burmese wording reviewed | — | ☐ deferred (owner decision) |

## D. Accessibility pass (code, 16 Nov 2026)

Focus moves into the message box when the Ask sheet opens and to the conversation heading when a thread opens; privacy and emergency notes are linked to the text box (`aria-describedby`); status changes use live regions; new buttons ≥ 48 px with a visible focus outline; caregiver vs AI/parent messages are labelled and styled differently.

## E. Exit gate

☐ rows 7–10 pass · ☐ Release 2 deployed with VAPID keys in Vercel · ☐ Burmese review before the study
