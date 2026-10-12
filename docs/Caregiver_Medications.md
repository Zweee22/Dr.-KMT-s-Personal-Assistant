# Phase 2B.2A — caregiver medication schedules

Phase 2B.2A is deployed and manually tested, as reported by the project owner. No production SQL has been executed by Codex. The scope below describes 2B.2A; see [Phase 2B.2B reporting and history](Medication_Acknowledgments.md) for the subsequent local implementation pending review.

## Scope and workflow

Approved caregivers manage linked profiles' manually entered medication dose slots under **Medications**. Create accepts 1–8 distinct daily times; each time becomes a separate schedule in the same transaction. Select all weekdays for daily recurrence or a subset for selected weekdays. Each slot can be edited, paused, resumed or archived. Archives are terminal; create a new schedule to replace an archived slot. There is no hard-delete action.

Names/instructions come only from caregivers. There are no occurrences, acknowledgment records, medication-history UI, reminders, notifications, appointments, or AI medication tools in this phase. Archived/versioned configuration is not evidence of ingestion.

## Version and timezone behavior

Creation is effective immediately, in the current profile timezone. Past dose times do not trigger reminders or imply missed doses. Changes take effect at the next midnight in the current parent timezone, never earlier than an already queued transition. All earlier version contents remain unchanged; only their validity end is closed.

Version validity uses half-open UTC intervals, not ambiguous dates across timezone changes. An edited future version may have an empty interval when superseded before taking effect; it remains configuration audit history. `version` is the optimistic-concurrency token. A stale edit returns conflict and requires reloading.

Changing `profiles.timezone` through the approved endpoint now calls a database RPC. Profile timezone and future non-archived medication versions change atomically. The profile/AI clock uses the new zone immediately. Current medication versions preserve the old snapshot until the next midnight calculated in the **previous** zone. Paused slots are versioned too; archived slots remain historical. The dashboard shows current and upcoming snapshots separately, including exact effective local time/zone. A later queued boundary is never moved backward.

This replaces the earlier direct privileged timezone UPDATE. Future code and administrator changes must use the same transactional path; direct SQL timezone edits would bypass medication versioning. No existing caregiver approval policy is changed.

Every version has `dst_gap_policy = 'require_review'`. Configuration can contain 02:30, but no UTC dose occurrence is resolved here. Phase 2B.2B must detect nonexistent local dose times and require explicit caregiver review before materialization; Phase 2B.2C must not deliver those unresolved doses. Repeated local times must become one reviewed/deterministic occurrence, not two. A configuration policy flag is not an implemented DST review UI.

## Authorization and transaction boundaries

Two public tables have SELECT-only caregiver policies, requiring current approval and profile ownership. Anonymous users have no table privileges. Authenticated users cannot mutate either table or execute either trusted RPC. Browser SELECT on schedule identity excludes creation request IDs and payloads.

The trusted server verifies Auth, approval and ownership. Each mutation RPC independently locks/rechecks profile ownership, genuine permanent confirmed non-deleted identity, and enabled UUID approval. Lock order is profile, Auth identity, approval, schedule versions. Only `service_role` executes public mutation RPCs. Internal private helper execution is revoked from application roles. All functions use an empty search_path and qualified object references. No medication content or identity values are logged.

Create uses a stable request UUID and normalized payload. Identical retries return the existing slots; changed payload reuse conflicts. Profile-row serialization, version checks and one-open-version uniqueness protect concurrent changes. Every mutation is atomic.

## Deployment checklist

1. Establish participant retention, deletion and research disclosure procedures before recruitment. RESTRICT foreign keys intentionally block accidental profile deletion when schedules exist; a reviewed erasure operation is still required.
2. Verify production has the applied caregiver approval foundation, `profiles.timezone`, its validation helper, and the expected roles. Do not apply deferred S06-A enforcement or enable its Auth hook as part of this release.
3. Review `20261011120000_caregiver_medication_management.sql` and run the rollback-only SQL test against a disposable Supabase database. Local PGlite verification uses synthetic Auth/profile bootstrap objects, not the complete production baseline.
4. Manually apply this migration via the trusted Supabase SQL Editor, before deploying the updated timezone endpoint. The new endpoint fails closed if its RPC is absent.
5. Read-only checks: inspect new `pg_policies`, table/column privileges and function ACLs; confirm browser DML/RPC execution is denied and service_role RPC execution is allowed. Never inspect actual medication values for privilege verification.
6. Deploy reviewed application changes after SQL succeeds.
7. Test owner/unapproved/foreign/anonymous access; multi-time creation and retry; edit/pause/resume/archive; queued changes; timezone change and reload; existing profile editing, pairing, parent clock, chat, photos, voice and quotas.
8. Test Safari/iPhone labels, time fields, weekday checkboxes and horizontal dashboard navigation.

No production migration, commit or deployment is part of implementation verification. SQL tests roll back all synthetic rows. Concurrent stale-version/idempotency paths are tested sequentially; genuine multi-connection concurrency still merits disposable-Supabase validation.

## Rollback and limitations

Do not revert the application to the old direct timezone-update endpoint while medication records exist. That would bypass versioning. Retain the atomic timezone RPC route while disabling the new Medications UI if an application rollback is needed. Do not drop tables with stored configuration or use CASCADE. Prepare any rollback as a separate reviewed forward change.

The UI edits dose slots individually; updating all times of a medication is multiple explicit edits. Initial implementation supports up to eight times in a creation operation. Health text remains private to the approved caregiver-owned profile; parents will gain narrowly scoped read/acknowledgment access in a later phase.
