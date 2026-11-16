# Stage 2 — "Ask my caregiver" help messages

Plan: owner decisions 16 Nov 2026 — owning caregiver only; in-app + phone push; text + lesson-step context; "your caregiver will reply when they can" (not for emergencies).

## Milestone 1 — in-app help threads (built 16 Nov 2026)

- **Parent:** "Ask my caregiver" on a lesson step's explanation and on the AI Help screen. The sheet shows exactly what is shared (lesson, step, the parent's Yes/No answer). Home tile "Messages from my caregiver" with unread count; conversation view; replies.
- **Caregiver:** dashboard header badge "Help requests (n)"; per-person **Help requests** tab with a context card (lesson, step N of M, question, answer, instruction shown, device), replies, Resolve / Reopen.
- **Trust:** the server rebuilds the context from the signed lesson issued to that profile (or the built-in Maps lesson); client text never becomes context. All writes go through service-role RPCs that re-check the parent mapping or approved owning caregiver (`private.caregiver_accounts`). Request ids make sends idempotent; parents are capped at 20 messages/day. Context snapshot and messages are immutable.
- **Switch:** Admin → Settings → Features → "Ask my caregiver" (`features.caregiverHelp`, default off). Push notifications (`features.pushNotifications`) arrive in milestone 2.
- **Not yet:** Burmese review and accessibility pass (M3).

## Milestone 2 — push notifications (built 16 Nov 2026)

- Parent message → push to the owning caregiver's devices ("New help request"); caregiver reply → push to the parent's devices ("Your caregiver replied", English or Burmese). Lock-screen text is fixed: **no names or message text** in the payload.
- Opt-in buttons: parent — on "Messages from my caregiver" and on the "Sent" confirmation; caregiver — in the Help requests tab. Permission is asked only from that tap.
- iPhone: parents need the Care Companion Home Screen app; caregivers add the dashboard to the Home Screen (new dashboard manifest). Desktop Chrome/Edge/Firefox work without installing.
- Delivery only to the profile's *current* mapped parent and an *approved* owning caregiver; gone endpoints (404/410) removed, 10 consecutive failures removed.
- Needs both switches on (Admin → Settings: "Ask my caregiver" and "Push notifications") and VAPID keys: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` address). **Use the same keys locally and in Vercel**, because subscriptions are tied to the key and stored in the shared database.

## Activation record

**16 November 2026 — Migration C applied** (`20261116120000_caregiver_help.sql`, SHA-256 `34c8e53f066e2b7402dda93930ad7af1851196a56521e767c82bc5d84a08cdb2`) with explicit owner approval; single transaction as `postgres` via the Session pooler.
- Pre-checks: no help tables or colliding function names; `gen_random_uuid`, `private.caregiver_accounts`, `public.profiles` present.
- The settings validator now accepts the two new switches **and** the previous shape, so the admin page deployed in Release 1 can still save.
- Post-checks: RLS on both tables, empty; no `anon`/`authenticated` access; `service_role` SELECT only; the four RPCs executable only by `service_role`, definer with empty search_path; both immutability triggers present; saved settings version 2 still valid.
- Undo prepared: drops the new objects and restores the previous validator definition.
- Disposable SQL tests: `supabase/tests/caregiver_help*.sql` (Docker Postgres 15) — all cases passed before applying.

**16 November 2026 — Migration D applied** (`20261116150000_push_subscriptions.sql`, SHA-256 `6b89edc341dca51857db15acc52a4a7040451d0559a5146029c59153a2dac40d`) with explicit owner approval; single transaction via the Session pooler.
- Pre-checks: no table or colliding function names; `private.lock_help_actor` present.
- Post-checks: RLS on, table empty; no `anon`/`authenticated` access; `service_role` SELECT only; the four RPCs definer and executable only by `service_role`.
- Undo prepared: drops the four functions and the table.
- Disposable SQL tests: `supabase/tests/push_subscriptions.sql` — all cases passed before applying.
