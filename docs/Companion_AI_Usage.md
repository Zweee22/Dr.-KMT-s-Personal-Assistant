# Minimal AI usage protection

Apply `20261009170000_companion_daily_ai_limit.sql` before deploying the route change. It depends on the caregiver approval foundation/private schema. Missing RPC or database failure blocks AI calls with a generic 503. No production SQL has been executed by this implementation.

Each profile has 50 admitted chat submissions per UTC calendar day, shared by caregivers and paired devices. History reads do not consume quota. Invalid/unauthorized requests are rejected before admission. Atomic UPSERT and profile locking prevent concurrent submissions exceeding 50 across serverless instances. One counter row per profile resets on the next admitted request after UTC midnight; no cron or cleanup service is needed.

Admitted failures consume quota and are not refunded: ambiguous API failures may already incur costs. One submission can use the existing maximum three model calls; each has an 800-output-token ceiling. Web tools and input context retain their existing behavior. This is a request safeguard, not a dollar spending cap.

OpenAI uses a 30-second per-attempt timeout and at most one SDK retry, with a shared 90-second abort deadline across tool rounds. Cancellation is best-effort and does not guarantee cancellation of provider billing. No global concurrency limit or usage dashboard is added.

The 429 UI message asks the user to return tomorrow and retains the unsent message. QR/PIN, identity mapping, saved photos and history persistence are unchanged.

Verification before release: run rollback SQL in a disposable compatible Supabase database; run parallel admission calls from multiple separate database sessions against a synthetic profile and confirm exactly 50 total admissions and a count of 50. A single transaction loop checks boundaries but does not reproduce concurrency. Verify the friendly 429 on phone and caregiver mode without using real participant quotas. Keep existing OpenAI external spend controls.
