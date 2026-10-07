# Caregiver Companion pairing QR

Configured Companion Access displays a QR alongside the existing copyable link. Both use the same `pairingUrl` created by the existing status loader from the dashboard's current origin and the active pairing identifier. The QR component receives only that URL and a disabled flag; it never receives a PIN, verifier, profile identity, Auth identity, or session.

## Generation and export

`qrcode.react` 4.2.0 is pinned as the only new runtime dependency. It supports React 19, includes TypeScript declarations, has no runtime dependencies, and generates the QR locally. No URL is submitted to a QR service.

The SVG is black on white, 288 pixels wide, with Q error correction and a four-module quiet zone. It scales down on narrow screens. **Download QR** serializes the displayed SVG with its namespace and white background into a local Blob, downloads `care-companion-qr.svg`, then revokes the Blob URL. The neutral filename and SVG title contain no profile information. SVG remains scalable for later physical-card placement; card layout and graphics are outside this phase.

The caregiver explanation is: “Scan this QR code to open Care Companion. The PIN is still required to connect.” The parent Companion has no QR controls.

## Security and lifecycle

The QR is navigation only. The destination remains the existing `/companion/[pairingId]` route, with unchanged session, PIN, admission-limit and mapping checks. Revocation destroys its pairing target; configuring access again creates a new target and QR. A PIN-only change preserves the target and QR. PIN verification and mapped-profile authorization are unchanged. No database migration, policy or grant change is introduced.

An old downloaded SVG cannot be recalled; after revoke its URL cannot redeem access. A QR generated on localhost encodes localhost, just like Copy link. Phone use requires the caregiver dashboard to be opened at an address reachable by that phone; this phase introduces no separate public-origin configuration.

## Development origin compatibility

`next.config.ts` reads comma-separated `DEV_ALLOWED_ORIGINS` only in development for Next.js dev resources. Keep machine-specific values in ignored `.env.development.local`; no current LAN address belongs in tracked files. Use exact hostnames, without a scheme or port, for Companion route validation. Tests use the synthetic hostname `lan-test.example` without network access.

Both redemption and logout use `lib/companion-request-origin.ts`. Production retains the canonical request-URL origin boundary and ignores development configuration. Development validates Origin against the incoming Host, restricts that hostname to localhost/loopback or explicitly configured hosts, and requires the protocol and port to match Next's request URL. Forwarded headers do not supply an alternate authorized origin. Missing, malformed, null and mismatched origins fail closed. The Host-based development branch compensates for Next.js normalizing a LAN request URL to localhost; it is application compatibility code, not test scaffolding.

Clipboard automatic copying still depends on the browser's secure-context rules. Plain HTTP LAN pages retain the existing selectable-link/manual-copy fallback; no clipboard workaround is added.

## Verification

Focused tests cover shared link/clipboard/QR contents, configured-only rendering, PIN change, revoke/reconfigure, export and error cleanup, and caregiver API ownership boundaries. An independent local SVG rasterizer and QR decoder verify exact URL-only payloads at screen/export sizes for several origin lengths. Existing pairing, chat, history and logout tests exercise the unchanged security boundaries.

Live lifecycle checks use rollback-only disposable rows. Browser checks use a disposable caregiver/profile fixture, then remove it and its Auth account. Legitimate profiles, mappings and sessions are preserved. The caregiver confirmed successful real-phone scanning, PIN pairing, personalized chat, reload/session persistence, text and saved-photo history persistence, logout to PIN entry, and re-pairing with the same QR and PIN while retaining history.
