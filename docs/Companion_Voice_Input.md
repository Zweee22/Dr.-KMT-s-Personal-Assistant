# Parent voice input

Voice input is available only in mapped anonymous Companion chat. The caregiver chat is unchanged. Tap the microphone, speak, then Stop. Cancel discards the recording. Recording stops automatically at 60 seconds; hiding the page cancels it. The transcription appends to the current editable draft. It never automatically sends a chat message.

The browser detects MP4 (Safari) or WebM recording support. Microphone capture requires HTTPS or a browser-trusted localhost origin. Plain HTTP LAN testing cannot reliably access the microphone. Permission denial, unsupported recording, and failed transcription leave typed text intact.

## Server and privacy

`POST /api/companion/transcribe` requires the existing same-origin check and verified mapped anonymous session. It accepts a raw audio body up to 2 MiB, checks the declared format and file signature, and uses `gpt-4o-mini-transcribe` with a 30-second timeout and no automatic retries. The browser also bounds recording size and waits at most 40 seconds for transcription. The 60-second recording cap is enforced by the browser; the endpoint's independent bounds are bytes and daily admission, not a decoded audio-duration check.

Audio is held in memory and sent to OpenAI for transcription. It is not stored in Supabase or application files, and no audio, transcript, identity, or credentials are logged. Microphone tracks, recording buffers, and pending requests are released on completion, Cancel, page interruption, and unmount. OpenAI's applicable processing/retention terms still apply; application cleanup does not imply provider-side deletion.

## Deployment and verification

Apply the reviewed forward migration `20261009180000_companion_transcription_limit.sql` before enabling this application version. It creates a private, RLS-protected counter and service-role-only admission RPC. Every valid admitted recording consumes one of 20 requests per profile per UTC day, including provider failures. The atomic upsert and profile lock prevent concurrent requests from exceeding 20, and recheck current anonymous mapping. Quota resets by database UTC date, not browser time. It neither consumes nor resets the separate 50-message chat quota. Without the migration, transcription fails closed and typing remains available.

Run `supabase/tests/companion_transcription_limit.sql` only against a disposable compatible Supabase database. It uses synthetic fixtures inside a rollback-only transaction. Never run it against production.

Manually verify iPhone Safari over HTTPS: permission grant/denial, MP4 recording, Stop/Cancel, automatic 60-second stop, interruption/backgrounding, appending to existing text, English/Burmese accuracy, editing before Send, quota feedback, and keyboard/safe-area layout. Installed iOS PWA support is not implemented or verified in this phase.
