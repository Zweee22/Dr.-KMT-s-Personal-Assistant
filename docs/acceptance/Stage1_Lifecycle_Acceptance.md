# Stage 1 — Email, passwords & account lifecycle: acceptance record

Branch: `stage1/auth-passwords`. Matrix source: `docs/Care_Companion_Developer_Handover.md` §5.

## A. Code checks (local)

| Check | Result |
|---|---|
| `node --test tests/*.test.mjs` | 346 / 346 pass (337 existing + 9 new) |
| `tsc --noEmit`, `npm run lint`, `npm run build` (+ Sharp), `git diff --check` | pass |
| Local smoke (dev server) | Login shows "Forgot password?"; `/auth/forgot-password`, `/auth/link-invalid`, `/auth/reset-password` render; bad callback code → `/auth/link-invalid`; recovery API rejects cross-origin (403), invalid email (400), non-JSON (400) |

New tests: `tests/password-recovery.test.mjs` (generic answer for success/failure/throw, no email in logs, trusted redirect only, origin fail-closed, request validation, callback redirects), `tests/change-password.test.mjs` (re-verify then single update, all rejection paths, weak-password retry), `tests/caregiver-login.test.mjs` (forgot link in login mode only).

## B. Email delivery setup (dashboard) — pending owner decision on provider

| Step | Done |
|---|---|
| SMTP provider chosen, sender domain verified (SPF/DKIM) | ☐ |
| Supabase → Auth → SMTP configured; email rate limit raised | ☐ |
| Site URL = production HTTPS origin | ☐ |
| Redirect allow-list: `<prod>/auth/callback`, `<prod>/auth/reset-password`, `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/reset-password` | ☐ |
| Vercel Production env `ADMIN_PASSWORD_RESET_ORIGIN=<prod origin>` (exact, no trailing slash) | ☐ |
| Confirm-signup and Reset-password templates use `{{ .ConfirmationURL }}` | ☐ |

Note: `ADMIN_PASSWORD_RESET_ORIGIN` is now used by both the admin reset and self-service "Forgot password". On a Vercel Preview the reset link returns to that configured origin, not the Preview URL.

## C. Live lifecycle matrix (shared live database — guardrails in `docs/ROADMAP.md`)

Record for every row: environment (localhost / Preview / Production), commit, role, expected vs actual, pass/fail. Test accounts: plus-addresses only.

| # | Test | Expected | Env | Result |
|---|---|---|---|---|
| 1 | New caregiver signup (working SMTP) | Auth user created; exactly one Pending row; no duplicate on retry | | ☐ |
| 2 | Confirmation email arrives (external inbox) | Link → `/auth/callback` → dashboard shows "awaiting approval" | | ☐ |
| 3 | Pending (confirmed) | Dashboard/API/DB/Storage access denied | | ☐ |
| 4 | Admin approves | Own-resource access works; other household denied | | ☐ |
| 5 | Reject Pending; approve Rejected | Only allowed transitions succeed | | ☐ |
| 6 | Suspend with an open session | Next protected request denied | | ☐ |
| 7 | Reactivate | Access returns; parent mappings unchanged | | ☐ |
| 8 | Two admins edit at once (stale revision) | One wins; other gets a conflict | | ☐ |
| 9 | Protected administrators | Cannot be demoted/deleted | | ☐ |
| 10 | Signup metadata tampering | No approval/admin gained | | ☐ |
| 11 | Parent QR/PIN pairing | Unaffected; never appears as Pending | | ☐ |
| 12 | Forgot password (separate browser) | Generic message; email arrives; new password works | | ☐ |
| 13 | Forgot password for unknown email | Same generic message; no email | | ☐ |
| 14 | Expired / reused reset link | Clear message + "Request a new reset link" | | ☐ |
| 15 | Expired / reused confirmation link | `/auth/link-invalid` explanation | | ☐ |
| 16 | Change password (dashboard) | Wrong current → error; success → next login needs new password | | ☐ |
| 17 | Change password while Pending/Suspended | Works; access status unchanged | | ☐ |
| 18 | Password change on Pending/Rejected/Suspended | Does not bypass approval | | ☐ |
| 19 | Non-admin to `/admin` and `/api/admin/*` | Denied | | ☐ |

Test accounts created (to reject/suspend afterwards):

| Plus-address | Created | Final state |
|---|---|---|
| | | |

## D. Exit gate

☐ Real emails delivered by custom SMTP · ☐ rows 1–19 pass · ☐ parents and both admins unaffected · ☐ PR merged to `main` with owner's OK · ☐ Production smoke test recorded (deployed SHA: ______)
