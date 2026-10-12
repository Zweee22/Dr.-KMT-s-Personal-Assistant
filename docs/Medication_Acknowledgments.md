# Phase 2B.2B — medication reports and history

Implementation pending review and production rollout. No production SQL has been executed by Codex.

## Experience

The parent header links **Medications** inside the existing `/companion` PWA scope. The daily screen shows immutable medication information, time and timezone, **Taken**, **Not yet**, **I'm not sure**, report timestamps and previous reports. Missing reports read **Not confirmed**. These are self-reports, not verified ingestion. Past reports may be corrected by the current paired parent; correction time is when the report was submitted, not a backdated intake time.

Caregiver Medications includes date-based read-only intake history. A separate DST review section allows the approved caregiver to choose a valid replacement time in the original timezone or skip the occurrence. Caregivers cannot submit or correct intake reports. A completed time review is immutable; it does not alter the recurring schedule or acknowledge intake.

Use Today or choose a history date and tap Refresh medications. Today comes from the server and `profiles.timezone`; the browser clock never establishes dates. The 90 dates include today and the previous 89 dates. This is a query/UI window, NOT a deletion policy. No notifications, AI integration, background jobs, push permissions, or service workers are introduced.

## Occurrence identity and historical dates

One occurrence per **recurring dose slot + original local date**, not per schedule version. Slot identity is the existing `medication_schedules.id`. Distinct dose slots may legitimately share a time/name. Occurrences copy medication name, instructions, local date/time and timezone from their applicable version. These snapshots, scheduled UTC times and original calendar dates cannot be edited or deleted through normal application operations.

A read materializes only one authorized, nonfuture day. It serializes on the profile row, using the same lock as schedule edits/timezone changes/device release, resolves candidate instants against half-open version intervals, and inserts only one unambiguous active candidate per slot/date. Empty, paused, archived, not-yet-created and out-of-interval versions do not create doses. If two versions could produce a dose for the same slot/day, neither is guessed: the response displays an ambiguity warning. Existing snapshots are preserved even if additional candidates would now exist. Historical materialization never creates acknowledgment events.

History queries use stored `local_date`, never recalculate dates in the new profile timezone. Changing timezone may change which date is Today, but it does not move records between dates. Cards keep their original timezone and report timestamps are displayed in that timezone. Mixed-zone days sort by actual scheduled UTC instant; unresolved gap entries follow known instants. Original and caregiver-adjusted times are both retained.

## DST resolution

The bounded database resolver round-trips minute-resolution instants across +/-16 hours of the nominal UTC date/time. This covers modern IANA offsets for the 90-day window. No round-trip match means a gap: store an unresolved occurrence with no invented UTC dose time. Multiple matches use the earliest UTC instant (one dose for an overlap). Nonexistent dates/times must not be normalized into a different dose time silently.

Caregiver review records either skip or a replacement HH:mm that round-trips in the original date/zone and falls within the original version's validity interval. Original snapshots remain unchanged; the decision is a separate append-only record. Skipped/unresolved occurrences cannot receive parent reports. This MVP does not offer a correction workflow for a finalized time-review decision; review the selection carefully before saving. Ambiguous historical versions remain flagged, not automatically repaired or interpreted as missed doses.

## Authorization, reliability and bounds

The server verifies Supabase Auth and resolves parent mapping without parent-supplied profile IDs. Database RPCs independently verify current anonymous identity, mapping and existence of the pairing access row. Caregiver reads/reviews require confirmed permanent identity, enabled approval and ownership. RLS independently gates direct browser reads. Browsers have no mutation/RPC privileges, and audit actor/request UUID columns are excluded from browser SELECT and API responses.

Only service_role executes trusted public mutation/materialization RPCs. Private helpers have no application-role execution. Functions use empty search_path, qualified objects and static SQL. Profile locks precede occurrence locks. Schedule, timezone, approval, mapping and session lifetimes are not changed by this migration.

Reports use a stable request UUID and expected revision. Same request/payload returns its original result; stale corrections/changed retries conflict. All events remain immutable, protected by append-only triggers as well as grants. At most 128 relevant slots are examined per day; exceeding the bound fails the request atomically instead of returning a partial list. At most 100 reports per occurrence bound audit response size and accidental repeated corrections. Reaching the correction limit gives explicit feedback; no earlier events are deleted. Time review permits one final decision per occurrence. These bounds are not retention policies.

The client prevents double taps. A timed-out or uncertain write is never automatically retried: Refresh medications checks saved state before another write. Idempotency UUIDs persist in component memory across retry attempts, not permanent browser storage. Reloaded screens use database reports as authoritative state.

## Rollout and verification

1. Review/apply `20261012120000_medication_occurrences_and_acknowledgments.sql` only after the caregiver approval foundation, timezone migration and deployed Phase 2B.2A migration exist. No deferred S06-A enforcement or Auth hook activation is part of this phase.
2. Run `supabase/tests/medication_occurrences_and_acknowledgments.sql` in disposable Supabase, as postgres, after these migrations. Tests are synthetic and rollback-only. Local PGlite uses a minimal synthetic Auth/profile baseline; it is not full production schema parity or multi-connection verification.
3. Before production SQL, verify object-name absence, existing helper signatures/roles and profile/version schema. Apply once in SQL Editor; do not rerun a successful migration or use a bulk push that applies unrelated migrations.
4. Verify table RLS/grants, browser denial of DML and trusted RPC execution, service-role execution, and no browser actor/request UUID access.
5. Deploy application after SQL. Test parent/caregiver/foreign/unapproved access, release/logout/PIN-change invalidation, reports/corrections/retries, original-date history, DST review, schedule/timezone boundaries, and unchanged chat/voice/photos/quotas.
6. On actual iPhones test PWA links, date/time pickers, large buttons, network loss, refresh recovery and reopening across parent-local midnight. No private data is added to offline caches.
7. Before recruitment establish study consent/disclosure, retention and an explicit erasure procedure. RESTRICT foreign keys and immutable triggers intentionally prevent routine cascading deletion. Authorized erasure needs its own reviewed administrative process; do not drop triggers or use CASCADE as an ad hoc workaround.

For genuine concurrency tests in disposable Supabase, issue two same-key materialization/report requests concurrently and verify one occurrence/event; issue two different corrections with the same expected revision and verify one success and one conflict. Race acknowledgment against device release and verify serialization: no acknowledgment may be accepted after release completes. Race materialization against timezone/edit mutations and verify one slot/date snapshot. These multi-connection checks are not replaced by sequential SQL assertions.
