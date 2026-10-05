# Companion redemption backend (Phase 6A-3B.2A)

This foundation has no public redemption/release endpoint and no anonymous Auth creation. Only trusted server code can call its database operations.

## Admission and identity sequencing

`redeemCompanion(input, resolveSession)` in `lib/companion-redemption.ts` performs:

1. Commit the singleton global admission operation (100 submissions per 15-minute window).
2. Within that operation, resolve the target privately; consume its budget (5 per 15-minute window) only if an access row exists. Unknown/malformed targets allocate no rows.
3. Validate the PIN as a 4–6 ASCII-digit string and calculate its existing server-keyed HMAC.
4. Precheck the specific target's verifier and unmapped state. Obtain only a private credential-generation marker.
5. Invoke the deferred session resolver, then verify its current user with Supabase Auth `getUser()` and require `is_anonymous === true`.
6. Atomically recheck the target, verifier, generation, unmapped profile, and authoritative Auth anonymous flag, then claim the profile.

Each Supabase RPC call is a separate committed transaction. Never roll back admission when a subsequent precheck/claim fails. Successful claims, releases and PIN resets do not reset either admission budget. Windows use database wall-clock time sampled after acquiring the limiter lock; they are fixed windows, not sliding windows. The global row and target counters serialize concurrent admission across instances. Missing or failed admission infrastructure fails closed.

The global row is an MVP safeguard: saturation affects everyone. No IP-header trust, IP limiter, or production-scale limiter is introduced. Revocation destroys the target row/budget; recreation generates a new pairing ID and budget. No verifier values or submitted unknown identifiers are stored in a separate limiter table.

## Claims, resets and release

Claim locks the profile before the access row, matching caregiver set/revoke. It cannot replace any existing mapping and cannot map a permanent/deleted/nonexistent Auth user. The unique UID constraint also prevents one identity claiming multiple profiles. A PIN set rotates `credential_version`, including when the same PIN is chosen, preventing a pending precheck from surviving that reset. Pairing IDs and target counters remain unchanged on PIN set.

`releaseCompanion(resolveSession)` verifies the current anonymous user before passing its Auth-derived UID to the trusted release RPC. Release accepts no client-supplied profile ID. It locks and clears only that UID's existing mapping and leaves the entire access row intact. It does not sign out the session; the future logout handler must release successfully before signing out. Caregiver revoke remains unchanged.

All new RPCs are service-role-only (`PUBLIC`, `anon`, and ordinary `authenticated` execution revoked). Private table privileges and existing RLS policies remain unchanged. New singleton storage has RLS enabled and no browser-role access.

Helpers return `Cache-Control: no-store`. Unknown targets, wrong/malformed PINs, claimed profiles and ordinary identity/claim failures share the same generic 400 response. Rate denial uses generic 429; infrastructure failures use generic 503. No profile information, PIN, verifier, Auth UID or generation is returned to clients or logged.

## Remaining integration for 6A-3B.2B

The future POST handler must parse every submission (including malformed JSON) into the helper, using `null` for invalid input so it still consumes admission. It must bound request-body size and provide an appropriate same-origin request boundary. Its deferred resolver must establish/reuse a cookie-backed anonymous session only when invoked by this helper after precheck, without replacing a signed-in permanent caregiver account. Session creation, cookie persistence, retry/orphan-session behavior and logout/sign-out integration still need implementation and tests in that phase. Never create Auth first and then call this helper.

The final atomic check can reject a concurrent reset/revoke/claim after session creation; the session creation path must handle that result. Neither a pairing ID nor the private generation marker substitutes for PIN verification or a verified Auth session.

No parent UI, navigation, QR, assistant/chat end-user changes or message persistence is included.

## Verification

- `node --test tests/companion-redemption.test.mjs`: mocked backend ordering, leading zeros, malformed input, equivalent public failures, fail-closed admission, verified identity and release response checks. No live Auth/session creation.
- `supabase/tests/companion_redemption_foundation.sql`: administrative, rollback-only SQL assertions including synthetic anonymous/permanent Auth rows. Run after applying the migration; the entire test transaction must be rolled back.
- Live multi-connection verification additionally races distinct claims, caregiver reset/revoke against a blocked claim, and admission from separate connections. Its temporary synthetic fixtures and admission state are cleaned/restored after execution.
