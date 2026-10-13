# Phase 2B.2C Step 1 — iPhone Web Push capability test

This is a manual capability test, not scheduled medication reminders. No database migration, scheduler, medication dispatch, acknowledgment changes, fetch handler, or offline cache is introduced.

## Verified result — Vercel Preview only

On October 13, 2026, the project owner reported successful testing on a real iPhone using branch `test/iphone-web-push` and a dedicated dummy parent profile:

- The Vercel Preview PWA was installed from Safari and the dummy profile paired successfully.
- Notification permission was granted and the private subscription export completed.
- The local administrator sender successfully delivered test notifications through the push service.
- A notification arrived while the PWA was not in the foreground.
- Tapping the notification opened `/companion/medications`, including when Chat had been the last active page.

These are **Preview-only, real-device capability results**, not Production verification. They do not establish guaranteed delivery, behavior after app termination/reinstallation, long-term session or Deployment Protection cookie persistence, or automatic medication scheduling. The exact iOS version and those additional cases were not recorded. **Automatic medication reminders are not implemented.**

## Troubleshooting lessons

- Save `.env.local` after editing. Validate key-pair matching and the `mailto:` subject without displaying values; a bare email address is invalid.
- The installed Node.js runtime required a CommonJS-compatible default import of `@next/env`, followed by `nextEnv.loadEnvConfig(...)`, in the local sender.
- A Downloads read denied by macOS access controls is not evidence of malformed JSON. Copy the export privately to `/private/tmp` before validation; do not print its contents.
- Exports expire after 10 minutes. Re-export when expired, and restrict the transferred file to mode `600`.
- A `.used` marker blocks reuse of a file path. For a fresh export, prefer a new filename ending in `.web-push-test.json`; preserve the old marker rather than blindly retrying a prior dispatch.
- Use one Preview hostname for installation, pairing and API requests. Generate pairing links from that Preview dashboard. A shared Supabase project still has shared parent mappings, so use a dummy profile instead of disrupting an active Production parent.
- Push-service acceptance and actual device delivery are separate results. Both were observed in this test, followed by successful notification-click navigation.

## Configuration

Use ignored `.env.local`: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (valid mailto contact URI), and `WEB_PUSH_TEST_ENABLED=true`. For hosted capability testing, configure these only for the approved Preview test branch; keep the test disabled in Production. Only the public key is returned to a verified paired parent. VAPID keys must match between the deployment that exports the subscription and the administrator computer. Never prefix private keys with NEXT_PUBLIC.

`web-push@3.6.7` is a development-only dependency for the local Node administrator script, not a production notification-sending API. Its standard encrypted Web Push sender was inspected before installation.

## Physical iPhone test

1. A real iPhone needs iOS 16.4+, an HTTPS origin, and the Home Screen installation. A plain HTTP LAN origin is unsuitable. Use an approved Vercel Preview deployment or reachable HTTPS development origin. Its session is separate from Production, but its Supabase mappings may be shared; use a dedicated dummy profile.
2. After configuring variables, create a new approved Preview build (or restart the development server). Install from the selected hostname. In the installed app, connect using that hostname's pairing link/PIN and open **Medications**.
3. Tap **Enable reminders**, then allow notifications. Permission is requested only from this tap. The control explicitly says medication reminders are not active.
4. Tap **Export private test file**. Save/download the JSON and transfer it privately to the administrator Mac (for example AirDrop). Never paste it into chat, email, logs or a Git commit. The file contains sensitive push endpoint/keys but no medication, parent identity, profile ID or pairing URL. Export requires the current verified parent mapping and active pairing row, same-origin POST, and enabled test flag. It is signed and expires after 10 minutes.
5. In the project directory, restrict permissions and invoke the local sender:

   ```sh
   chmod 600 /private/tmp/care-companion.web-push-test.json
   node scripts/send-web-push-test.mjs /private/tmp/care-companion.web-push-test.json
   ```

   Adjust the file location privately. Close the PWA during the 10-second delay. The script authenticates the signed export using the local VAPID secret, accepts only the Apple Web Push host, sends one generic encrypted push with a 60-second expiry, and records a local `.used` marker before dispatch. It never logs subscriptions or keys and never retries automatically.
6. Confirm a notification arrives with the app closed. Tap it and confirm `/companion/medications` opens. Test again with the PWA already open only by exporting a new file. Focus, device settings and network conditions may delay/suppress delivery; push-service acceptance is not proof of phone delivery.
7. Tap **Disable test subscription**, delete exported files and `.used` markers from both devices, and set `WEB_PUSH_TEST_ENABLED=false` when finished. The service worker stores no application content and has no fetch handler. Disabling the flag hides the control and blocks new exports/sends; it does not revoke a browser subscription by itself.

## Safety and limitations

There is no server notification-sending endpoint. The local administrator needs the VAPID private key and a valid signed export. Export signing attests to parent authorization at export time, not at later send time: the local sender has no database access and cannot detect logout/revocation during the short export lifetime. Do not use an export after logout; this is intentionally separate from production reminder subscription lifecycle. Never use this mechanism for actual scheduled doses.

The worker is `/companion/sw.js`, scoped to `/companion/`; this includes pairing and medication pages, while the stable `/companion` launcher redirects into a child route. No caregiver routes are controlled. It ignores arbitrary push payload content and always opens the fixed same-origin medication route. Medication information is retrieved only through existing authorization after opening the app.

This iPhone-first test accepts only `https://web.push.apple.com` endpoints. Other browsers/providers are intentionally unsupported. On permission denial, the parent can continue using the app. Following a reload, tap Enable reminders again to recover the existing subscription and show export/disable controls; it does not require regranting permission. If VAPID keys change, disable the previous subscription before enabling with the new keys.

Validate worker registration and notification clicks on real study devices before advancing. No automatic reminders, guaranteed delivery, or offline medication behavior is implied.
