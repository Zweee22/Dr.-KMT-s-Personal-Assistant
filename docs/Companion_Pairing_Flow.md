# Parent pairing entry (Phase 6A-3B.2B)

`/companion/[pairingId]` renders a simple Care Companion PIN form. Neither valid nor invalid links reveal profile/caregiver information, target existence, or claim state. The page is dynamically rendered, has no-index/no-referrer headers, and renders the shared Care Companion chat only after verified anonymous ownership of the exact pairing target. It returns no internal profile ID or Auth UID to the client.

The form uses a masked, mobile numeric input; leading-zero PINs stay strings. Errors are generic, clear the PIN and restore input focus after re-enabling it. Rate denial asks the user to wait. Successful submission navigates back to the same URL; server-rendered mapping checks recognize the persisted cookie session. No assistant/chat access is added.

## Request and session boundary

The same-origin JSON POST at `/api/companion/[pairingId]/redeem` uses the path's pairing ID, never a client-supplied profile/identity field. Its streamed body is bounded to 1 KiB. Invalid JSON, malformed PINs, oversize/non-JSON bodies and rejected origins still reach admission with an invalid PIN, preventing Auth creation while consuming the appropriate budgets. The endpoint is not matched by the session proxy, so no session resolver runs before the existing admission and PIN precheck.

The 6A-3B.2A helper retains global/target admission and atomic claim semantics. Its deferred resolver creates a request-specific Supabase SSR client. It reuses a verified current identity or, only with no incoming Auth cookies/session and after precheck, invokes Supabase `signInAnonymously()`. The helper independently verifies that resulting user with `getUser()` before the final SQL claim, which rechecks the authoritative anonymous flag and credential generation.

A valid permanent caregiver session is preserved and produces the ordinary generic pairing failure. It is not signed out, replaced or converted. Incoming Auth cookies that cannot be verified also prevent replacement; the user must resolve that session or use a separate browser/device. Verified existing sessions may publish legitimate refresh cookies even when a claim fails.

New session cookies are staged and published only on successful claim. An ambiguous final RPC failure is reconciled against the exact verified session/target before recovery. Otherwise, only this request's newly created Auth identity is discarded using the server-only administrative Auth API; no existing identity is deleted, and no failed new-session cookies overwrite the browser's session. Cleanup is best effort if the provider/network itself is unavailable; an Auth signup whose response is lost cannot provide a UID for immediate cleanup. These failures return a generic unavailable response, not provider details.

The existing session proxy now also refreshes `/companion/*` page sessions. It does not create anonymous identities. Redemption responses use `Cache-Control: no-store`. Next.js dev-mode page responses override page caching headers with `no-cache, must-revalidate`; production dynamic rendering remains uncached.

No schema changes, logout endpoint/control, QR, full assistant/chat authorization, messages or memory changes are included.

## Verification

- `node --test tests/companion-redemption.test.mjs tests/companion-pairing.test.mjs`: admission/session ordering, input/origin/body limits, cookie publication, caregiver and unverifiable-session preservation, failed/ambiguous claims, and exact-target ownership checks.
- Live local HTTP/Supabase tests: invalid links reveal no profile data; malformed/wrong/unknown/rate-denied requests create no Auth users; a leading-zero PIN creates and maps genuine anonymous Auth; cookie-backed reload/reopen skips PIN without consuming attempts; another device cannot overwrite the mapping; a mapped identity cannot claim a second profile.
- Chrome checks: masked PIN form and focus behavior; correct test PIN with a permanent caregiver session returns the generic failure; caregiver dashboard authentication and Companion Access survive reload.

Disposable live profiles, access rows, mappings and Auth users are removed after testing. The singleton admission state is restored to its pre-test value; no browser test identity is retained.

## Mapped end-user chat (Phase 6A-3B.3B)

The parent page and chat GET/POST share `resolveCompanionAccess`, which verifies Auth through `getUser`. Permanent caregivers must select an owned profile; anonymous users resolve exclusively through their current `end_user_auth_id` mapping. Supplied anonymous profile IDs must match that resolved profile. Parent rendering additionally checks the URL against the same profile's active pairing row. Only greeting text and the presentation mode reach the parent chat client; its requests omit profile IDs. Dashboard and `/assistant` entry explicitly exclude anonymous users.

Context, history and reference images remain under the caller's existing RLS/Storage policies and the server-resolved profile. Caregiver name capture and message inserts remain unchanged. End-user exchanges persist only through the service-role `persist_companion_end_user_exchange` RPC; a lost mapping causes failure without returning the generated reply or falling back to another insert. End users cannot edit profile fields.

Chat/history responses use `Cache-Control: no-store`; UI failures are generic even for non-JSON responses. User images remain in memory: JPEG/PNG/WebP, nonempty, at most 5 MiB, with matching signatures. The multipart request stream is bounded to 6 MiB. Saved reference-photo allowlists, profile/path matching, MIME/size bounds and one-image limit remain intact.

Verification: `node --test tests/companion-*.test.mjs` covers both authorization paths, parent request payloads, route boundaries, context isolation, image limits, photo restrictions and lost-mapping persistence. Live HTTP/Supabase verification used disposable caregiver/profile/anonymous fixtures, real leading-zero pairing and SSR cookies, real model text/image responses, and private reference-photo retrieval in both modes. Reload restored persisted history; wrong-profile requests and anonymous caregiver-route access were denied. All disposable profile/context/message/access/Auth/Storage data was removed, with pre-existing mappings and message/Auth counts retained. No browser automation connection was available; visual browser validation remains a manual check.

No migration, policy/grant change, logout control, QR, conversation model, Wi-Fi password privilege change or redesign is included.
