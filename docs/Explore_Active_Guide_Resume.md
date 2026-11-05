# Explore active guide resume (local implementation)

## Diagnosed cause

`AssistantClient` previously set `learnerView` to `home` on every `pageshow` and visible `visibilitychange` event. Opening Explore again incremented `exploreSession`, remounting the viewer and discarding its React state. There was also no refresh persistence. These mechanisms directly explain tab/app-switch and refresh loss; no evidence required changing authentication/session-refresh code. Ordinary Supabase token refresh retains the same Auth user ID.

## Fix

Explore and its contextual chatbot handoff are exempt from the visibility/pageshow Home reset. In-memory guide and step remain mounted. Existing default Home behavior in unrelated views remains unchanged. Listen still stops on backgrounding/hidden views and never autoplays on return.

One `sessionStorage` entry (`care-companion:active-explore:v1`) holds the current signed guide envelope, step index, completion flag, saved ID/status, historical flag, opaque scope and timestamp. It does not store raw task/clarification drafts, chat content, tokens, cookies, PINs or keys. Guide instructions can themselves contain personal text; storage is tab-local and is not encrypted against other same-origin scripts.

The scope hashes a namespace, stable profile ID and current anonymous Auth user ID. It is not an authorization credential, is unchanged by token refresh, and changes on identity/profile remapping. The authenticated page keys the learner UI to this scope. Stored input is length/UTF-8-byte bounded (256 KiB plus 4096 bytes of envelope/state overhead), expires after eight hours without a persisted update, and is cleared on scope mismatch, malformed/oversized state, explicit Home/Back to Explore/browser-back exit, new guide generation and successful logout. Storage denial is tolerated without breaking current React state.

On remount/refresh, content is not rendered directly from storage. A same-origin authenticated POST to `/api/companion/explore/active` rechecks the current mapped learner, scope, existing HMAC signature, snapshot/source validation and current visual eligibility. This endpoint makes no AI, daily-admission, source retrieval, saved-guide write, or database migration calls. It returns the original language and eligible visual references with a fresh signed envelope. The viewer restores its exact step/completion state. Unauthorized/invalid snapshots are discarded. Transient network/server failures retain the snapshot and show a localized validation-retry action; they do not generate a replacement guide. Validation requests have a 15-second timeout.

Only the active guide is overwritten; there is no Recent Guides, history list, automatic Supabase save or new table. Opening a permanently Saved Guide still starts at step one; refreshing that already-open guide may resume its active step. Existing signing format, keys, Saved Guides persistence, navigation controls and AI allowance logic are unchanged. The pending visual refinements remain in the working tree.

## Validation and limitations

Focused tests exercise real viewer logic with mocked browser storage/network: background/foreground retention, remount/refresh recovery, step and completion persistence, saved language/safety retention, retry without generation, expiry/size/malformed storage rejection, denied storage, profile/session mismatch, signature tampering, explicit exit and successful logout cleanup. Parent navigation tests dispatch visibility and pageshow callbacks and verify the Explore key remains unchanged through chatbot handoff. Existing Saved Guides tests retain step-one opening semantics.

These are automated simulations, not actual iPhone lock/unlock, Safari tab eviction, BFCache or VoiceOver tests. Server connectivity and a valid mapped session/signing key are required for refresh recovery. Storage cleared by the browser, session expiry, key rotation or an entry older than eight hours prevents recovery; permanent Saved Guides remains the durable option. Browsers may clone sessionStorage into opener-created tabs or retain it in browser session recovery; scope and authentication checks still apply. Saves removed elsewhere may have stale in-memory Saved status until reopened/list-refreshed; this fix does not change existing cross-device synchronization behavior.

No migrations, commits, pushes or deployments were performed.
