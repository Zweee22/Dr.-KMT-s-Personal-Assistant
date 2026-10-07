# Companion logout and device release

Mapped end users access **Log out** through the secondary **⋯** options disclosure in a persistent sticky Care Companion header. Both the labelled keyboard-accessible opener and the logout item have a minimum 48-pixel tap height; Escape closes the disclosure. A confirmation explains that the PIN will be needed to connect again. Cancel leaves the current session untouched. A successful logout reloads the same validated `/companion/[pairingId]` route to show the PIN form; it does not create an identity or redeem access automatically. Caregiver mode does not render this control.

## Server boundary and ordering

`POST /api/companion/logout` requires the request's Origin to match its own origin. Responses use `Cache-Control: no-store`. No client-supplied profile, Auth identity, or pairing target is used.

The server verifies the existing Supabase session with `getUser`, requires a genuine anonymous identity, and checks its current mapping. It invokes the existing service-role-only `release_companion_access` RPC with only the verified identity. That RPC locks the mapped profile and clears only the identity's current mapping. No new database operation, grant, policy, or migration is needed.

Release precedes local Auth sign-out. If release fails and the mapping remains, logout returns a generic error and preserves the session. If an ambiguous RPC response is followed by a successful mapping read proving the mapping absent, session cleanup can proceed. A failed mapping check fails closed.

After confirmed release, Auth sign-out uses local scope. The response independently expires this configured project's session, PKCE, user-storage cookies and all observed/staged numbered chunks, even if the provider's sign-out fails. Other projects' cookies and unrelated cookies are untouched. The cleared mapping denies further Companion API access even if an old access token remains valid or cookie cleanup encounters a failure. No identity is deleted by normal logout.

## Preserved state

Logout does not delete or update the access row. Pairing ID, PIN verifier, credential generation marker, issuance timestamp and target/global admission state survive. Existing chat messages and saved Reference Photo history remain with the profile. Another unsigned device can pair with the same link and PIN and receive its own anonymous identity.

Closing a browser without choosing Log out does not release its mapping. Existing caregiver PIN change/reissue remains the recovery path for abandoned sessions.

## Verification

Focused tests cover origin rejection, verified identity authority, permanent/unmapped identity rejection, release failure, ambiguous release reconciliation, provider sign-out failure, project-scoped cookie expiration, confirmation/cancel, generic non-JSON failures, and caregiver-only versus parent-only controls. Existing pairing, chat and saved-photo history tests remain applicable.

Live end-to-end verification uses disposable profiles, real temporary Auth sessions and a saved-photo fixture through localhost. It checks device A pairing/logout/PIN return, old-session API denial, device B pairing with unchanged credentials and historical photo recovery, caregiver access, and ignored client-supplied target identifiers. Only disposable test data and its isolated limiter consumption are cleaned up; legitimate mappings and sessions are preserved.
