# Stage 2 — "Ask my caregiver" help messages

Plan: owner decisions 16 Nov 2026 — owning caregiver only; in-app + phone push; text + lesson-step context; "your caregiver will reply when they can" (not for emergencies).

## Milestone 1 — in-app help threads (built 16 Nov 2026)

- **Parent:** "Ask my caregiver" on a lesson step's explanation and on the AI Help screen. The sheet shows exactly what is shared (lesson, step, the parent's Yes/No answer). Home tile "Messages from my caregiver" with unread count; conversation view; replies.
- **Caregiver:** dashboard header badge "Help requests (n)"; per-person **Help requests** tab with a context card (lesson, step N of M, question, answer, instruction shown, device), replies, Resolve / Reopen.
- **Trust:** the server rebuilds the context from the signed lesson issued to that profile (or the built-in Maps lesson); client text never becomes context. All writes go through service-role RPCs that re-check the parent mapping or approved owning caregiver (`private.caregiver_accounts`). Request ids make sends idempotent; parents are capped at 20 messages/day. Context snapshot and messages are immutable.
- **Switch:** Admin → Settings → Features → "Ask my caregiver" (`features.caregiverHelp`, default off). Push notifications (`features.pushNotifications`) arrive in milestone 2.
- **Not yet:** push notifications (M2), Burmese review and accessibility pass (M3).

## Activation record

**16 November 2026 — Migration C applied** (`20261116120000_caregiver_help.sql`, SHA-256 `34c8e53f066e2b7402dda93930ad7af1851196a56521e767c82bc5d84a08cdb2`) with explicit owner approval; single transaction as `postgres` via the Session pooler.
- Pre-checks: no help tables or colliding function names; `gen_random_uuid`, `private.caregiver_accounts`, `public.profiles` present.
- The settings validator now accepts the two new switches **and** the previous shape, so the admin page deployed in Release 1 can still save.
- Post-checks: RLS on both tables, empty; no `anon`/`authenticated` access; `service_role` SELECT only; the four RPCs executable only by `service_role`, definer with empty search_path; both immutability triggers present; saved settings version 2 still valid.
- Undo prepared: drops the new objects and restores the previous validator definition.
- Disposable SQL tests: `supabase/tests/caregiver_help*.sql` (Docker Postgres 15) — all cases passed before applying.
