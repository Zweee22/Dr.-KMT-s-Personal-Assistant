# Care Companion — Master Project Document

Last updated: 2026-10-08

**Status: Core MVP complete; entering Study-Ready MVP.** This is the high-level current-state reference for development, thesis work, future Codex sessions, and study preparation. Implementation, forward migrations, and tests remain authoritative for technical details. This document describes repository state and the project owner's reported manual verification; it is not a fresh audit of remote infrastructure or live data.

## 1. Project Overview

Care Companion is a Master's thesis prototype that gives an older adult a simple, personalized AI Companion. A caregiver configures factual information about that person; the older user interacts with the Companion without managing a conventional account or dashboard.

**Caregiver → End User → Individual Companion**

Each profile has its own context, history, and saved Reference Photos. The caregiver can also open that person's Companion for testing and assistance. The research prototype is not a production healthcare product, medical record system, or substitute for professional care. The existing product brief proposes five caregiver/end-user pairs for evaluation; this is a study sample, not an application capacity limit or a claim that recruitment has occurred.

## 2. Product Principles

- Keep interaction simple, respectful, and accessible for older users.
- Let caregivers manage factual context; define Companion behavior centrally through system instructions rather than caregiver-created personalities.
- Keep caregiver configuration and end-user interaction separate.
- Preserve privacy and isolation between profiles and households.
- Minimize the older user's authentication burden while retaining authorization checks.
- Exclude sensitive credentials from normal AI context. A saved photo must not become a way to disclose a visible password or PIN.
- Do not represent AI conversation as verification of real-world actions. A future medication feature may record a user's confirmation, but cannot verify ingestion.
- Preserve working functionality and build the smallest approved increment.

These are product principles, not guarantees that model responses will always comply. Production and study review must assess actual behavior.

## 3. User Roles

| Role | Implemented capabilities and boundary |
| --- | --- |
| Caregiver | Permanent Supabase email/password account; sign-up/login; caregiver dashboard; creation and management of up to two profiles through the current UI; factual configuration, photos, access configuration, and access to an owned profile's Companion. |
| End user | Older user entering through a pairing URL/Joker QR and a caregiver-chosen 4–6 digit PIN; genuine Supabase anonymous Auth identity; access to the currently mapped profile's Companion only. No caregiver dashboard privileges. |

**Implemented:** one active end-user Auth identity per profile. The nullable `profiles.end_user_auth_id` has a uniqueness constraint, so one identity cannot map to multiple profiles. “Anonymous” means no conventional email/password account; it still has a verified Supabase session and uses the `authenticated` database role. It does not mean unrestricted unauthenticated access.

**Known limitation:** the two-profile maximum is a UI/query guard, not a database-enforced per-caregiver maximum. End-user device access is intentionally single-identity, not simultaneous multi-device support.

## 4. Current User Journeys

**Caregiver:** sign up/log in → select or create a person → About, Health & Healthcare, Home & Services → upload Reference Photos → Companion Access → configure PIN → copy pairing link or display/download QR. Configuration sections can be revisited; there is no requirement to complete every optional field before use.

**End user:** scan Joker QR/open `/companion/<pairing-id>` → enter PIN → personalized Companion → chat, recent history, user image input, and saved photos → optional Log out. A still-valid mapped cookie session bypasses PIN entry when revisiting its own pairing route. The pairing page does not reveal profile identity before authorization.

**Device transfer:** Log out → confirm → release server mapping and clear local session → PIN entry → another unsigned device uses the same QR/link and PIN. History and saved photos remain with the profile.

**Known limitation — abandoned session:** closing a browser/private session without Logout can destroy the local anonymous session while leaving the server mapping active. A new device then cannot claim the profile. Current recovery is caregiver PIN change/reset, which clears the mapping while preserving the pairing ID/link/QR. An explicit caregiver **Disconnect Device** action is a Study-Ready task, not implemented functionality.

## 5. Caregiver Configuration

The People dashboard manages the selected person's five sections. Fields below reflect current UI and schema, rather than proposed future forms.

| Section | Implemented information |
| --- | --- |
| About | Full name (required), preferred name, date of birth, gender, primary language, other languages (stored as an array), notes. |
| Health & Healthcare | Health conditions, medications, allergies, important medical notes; family doctor (name, practice/clinic, phone, address); specialists (name, specialty, clinic/hospital, phone, address, notes); pharmacy (name, phone, address, notes); emergency contacts (name, relationship, phone, alternative phone, notes). |
| Home & Services | Home address, home type, floor, elevator, home notes; internet provider/service phone, Wi-Fi network name and password; electricity, gas, and water provider/service phone/notes; other notes. |
| Reference Photos | Up to ten saved photos per profile, with required name, optional description/location, and private image upload; editing/replacement and deletion. |
| Companion Access | Set/change a 4–6 digit PIN, view configured access status, copy/select pairing URL, view QR, download PNG, revoke access. The stored PIN cannot be retrieved. |

`lib/buildContext.ts` combines the AI Constitution, basic profile fields, health information, healthcare and emergency contacts, home/service information, and recent stored memories. The chat route selects only the intended context columns. Reference Photo metadata is appended separately as a tool-selection index.

**Important exclusions and differences:** Wi-Fi password is deliberately absent from chat's SELECT and context-builder type/output. Pairing credentials, Auth/session secrets, and access-row internals are not model context. Other languages are editable/stored but are not selected into the current shared profile context; primary language is included. Legacy `doctor_visit_frequency` and free-text `emergency_contact` can still enter context, although the new UI uses structured contacts and does not edit those legacy fields. Free-text notes are contextual data, not a new configurable personality system.

## 6. Companion Chat

**Implemented:** caregiver and end-user modes share `app/assistant/assistant-client.tsx`, `/api/chat`, the same context builder, and model pipeline. `/assistant` is caregiver-only; the parent uses `/companion/[pairingId]`. `lib/companion-authorization.ts` verifies the session with `getUser()`: caregivers request an owned profile; end users resolve exclusively from their current mapping. Client UI mode or a supplied profile ID never establishes authorization. Parent requests omit profile IDs, and parent page rendering additionally checks the exact active pairing target.

The server uses the OpenAI **Responses API**, with **`gpt-4.1` hard-coded in the current chat route**, for text and image understanding. A keyword router conditionally enables `web_search_preview`; this is a heuristic, not comprehensive current-information detection. Saved-photo retrieval is a bounded function tool. Responses are returned as completed JSON rather than token streaming.

The AI Constitution (`lib/constitution.ts`) specifies respectful short responses, incremental teaching, stored-context personalization, no diagnosis/invented medical facts, and honesty about missing information. Each chat request receives a fresh authoritative UTC timestamp and parent-local date, weekday, time, timezone, and offset from `lib/companion-time.ts`; tool follow-ups reuse that request snapshot. Profiles store a validated IANA timezone, defaulting to `Asia/Yangon`. The production-applied migration is `20261010120000_companion_profile_timezone.sql`. There is no caregiver timezone selector yet; add caregiver-managed selection before medication scheduling.

Parent history initially loads **20 recent message rows**. **View earlier messages** uses profile-scoped cursor pagination with timestamp/role/ID tie-breakers and preserves the reader's scroll position. Initial positioning occurs before history is revealed; historical photos reserve fixed layout space. The parent-only floating **↓ Latest messages** control appears more than 200 px above the bottom, hides near the bottom, and scrolls only when tapped, respecting reduced motion. Caregiver history and AI text context remain independently bounded at **100 messages**. Up to **20 most recent memories** enter context. The MVP retains one continuous profile history, not separate conversation threads.

Parent voice input records supported MP4/WebM audio for up to 60 seconds in the browser, with a 2 MiB upload bound. Server-side `gpt-4o-mini-transcribe` returns a transcript that the client appends to an editable draft; sending remains manual and existing typed text is preserved. Audio is not stored in Supabase or application files. The server independently enforces size and admission, not decoded duration. See [voice implementation and limitations](Companion_Voice_Input.md).

User image selections support nonempty JPEG/PNG/WebP originals up to 5 MiB; oversized selections are resized/compressed locally to at most 2 MiB before transmission. Server MIME/signature, decode and dimension validation remains authoritative; complete multipart bodies are bounded to 4,000,000 bytes. See [image compatibility](Companion_Image_Compatibility.md). **Known limitation:** uploaded chat images are transient client/model input. Only text persists for those messages; reload cannot restore the upload or provide its pixels to later turns. Saved Reference Photos use a separate durable association described below.

Caregiver text matching the existing “my name is …” capture can update that owned profile's name; end-user mode cannot edit profile fields. The chat route reads memories but does not implement automatic memory extraction/write-back. A memories table is not evidence of a complete conversational learning feature.

## 7. Reference Photo Architecture

**Implemented path:** caregiver private upload → per-profile metadata index → model requests a saved image only when useful → server validates the request and reauthorizes profile/photo/Storage access → private image becomes vision input → optional display with assistant response → opaque photo association persists for history.

- Private bucket: `care-companion-reference-photos`; object paths have exactly two parts, `<profile-id>/<file-name>`.
- Database enforces a maximum of ten metadata rows per profile, including concurrent inserts through a per-profile advisory transaction lock.
- Bucket and application restrict supported MIME types to JPEG, PNG, WebP and size to 5 MiB. The saved-photo loader and chat upload both perform server signature/decode validation, with decoded dimension/pixel bounds.
- The model sees only the authorized index (photo ID/name/description/location), not Storage paths. Tool requests must be valid photo IDs present in that request's allowlist.
- At most one saved image is retrieved per chat request, with at most two tool rounds. The loader rechecks photo/profile matching, two-part path/profile prefix, MIME, size, and session-scoped Storage permission.
- Metadata is treated as data rather than instructions. Tool guidance forbids transcribing visible credentials and requires honesty if retrieval fails. These prompt safeguards require adversarial/privacy testing; they are not a deterministic redaction filter.

`messages.reference_photo_id` associates an assistant message with a same-profile photo. Composite/standalone foreign keys enforce scope and clear the association when the photo is deleted without removing message text. History returns message IDs and `hasReferencePhoto`, not photo IDs or private paths. `GET /api/chat/messages/[messageId]/reference-photo` verifies current authorization and the stored association, then returns only photo name and a bounded, at-most-2-MiB display derivative data URL with `Cache-Control: no-store`. Text remains usable if an attachment is inaccessible or deleted.

**Known limitations:** this stores an association, not an image snapshot. Replacing the saved photo changes what historical messages display; exact version persistence is future work. Old messages lacking an association cannot be reliably backfilled. Historical image bytes are reconstructed for display, while subsequent model history uses message text rather than automatically replaying all saved image pixels.

## 8. Authentication & Pairing Architecture

Caregivers use permanent Supabase Auth accounts and SSR cookie sessions. Parent pairing uses the existing URL route plus PIN, followed by a verified anonymous session.

**Pairing ID:** 32 cryptographically random PostgreSQL `pgcrypto` bytes, encoded as canonical unpadded base64url (43 characters), unique and non-null per active access row. The migration explicitly checks for `extensions.gen_random_bytes(integer)`. The identifier selects a profile; possessing it alone grants no access. It may appear in a URL/QR, but should still be handled as a private navigational link rather than shared in logs or analytics unnecessarily.

**PIN:** caregiver-chosen ASCII digit string of length 4–6; leading zeros survive. The server computes HMAC-SHA-256 using dedicated server-only `COMPANION_ACCESS_CODE_HMAC_KEY` (minimum 32 UTF-8 bytes). The database stores an exact 32-byte verifier, not plaintext. Verifiers are not globally unique: different profiles may share a PIN. Verification always targets the pairing ID's row, never a global verifier lookup. Key changes need an explicit credential migration/reissue plan; current rows depend on the configured key.

**Redemption sequence:** global admission → private target lookup and target admission → PIN validation/HMAC → target-specific precheck → establish/reuse session only after precheck → verify anonymous identity through Auth → atomic database claim → publish new SSR session cookies only after success. A permanent caregiver session is not replaced. Unverifiable existing Auth cookies prevent silent replacement. Failed newly created identities are cleaned up best effort; ambiguous claims are reconciled against the verified identity/target before recovery.

**Persistent limits:** singleton global row permits 100 submissions per 15-minute fixed window across the MVP. Each existing target permits five submissions per 15-minute fixed window in its access row. Database wall-clock time is authoritative; row locking serializes concurrent admission. Unknown identifiers allocate no per-target rows. Infrastructure failure fails closed. Later failures and successes do not roll back/reset admitted budgets; PIN changes and release do not reset them. Revoke deletes the target and its budget. This is an MVP-wide safeguard that can deny service to all users when saturated, not production-scale abuse protection. No IP limiter exists because a trusted client-IP source has not been established.

**Atomic lifecycle:** claim locks the profile before rechecking its access row, verifier, credential generation, unmapped state, and genuine non-deleted anonymous Auth identity. Concurrent claims cannot overwrite a mapping. Every PIN set rotates the generation marker, even for the same PIN; stale prechecks cannot survive PIN change or revoke/recreation. PIN change clears the mapping and refreshes issuance while preserving the pairing ID. Revoke clears mapping and deletes the access row; new configuration creates a new pairing ID.

Redemption/logout require a valid serialized same-origin Origin. Production compares it to the canonical request URL and ignores development hosts. Development compensates for Next.js LAN URL normalization using the incoming Host, only localhost/loopback or exact `DEV_ALLOWED_ORIGINS` hosts, and matching protocol/port. Forwarded headers cannot authorize an alternate origin. Missing, malformed, or cross-origin requests fail closed. This must be revalidated for any production proxy topology rather than adding blind forwarded-header trust.

Logout verifies the current anonymous identity, releases only its mapping, then signs out locally and expires project-scoped cookies. Release preserves PIN, pairing ID, budgets, history, and photos. If release cannot be confirmed, the UI keeps the session and returns a generic error. Normal logout does not delete Auth users. The secondary parent-only sticky `⋯` disclosure has labelled keyboard support and minimum 48px targets; confirmation/Cancel remain explicit.

## 9. Database & Storage Architecture

Profile IDs are text; Auth identities are UUIDs. Many child tables use the legacy column name `user_id` to mean **profile ID**, not Auth UID.

| Structure | Current role/relationships |
| --- | --- |
| `profiles` | Personal details; caregiver Auth foreign key; nullable unique end-user Auth mapping. Mapping writes reserved for trusted paths. |
| `health_info` | One row per profile (`user_id` unique); health text and retained legacy fields. |
| `healthcare_contacts` | Per-profile family doctor/specialist/pharmacy records. |
| `emergency_contacts` | Per-profile named contacts and phone/relationship/notes. |
| `home_services` | One row per profile; home, internet/Wi-Fi and utility information, including network name and general instructions; no dedicated password storage; the removal migration was applied to production on October 9, 2026. |
| `memories` | Profile-linked type/content/timestamp rows; recent rows feed context. |
| `messages` | Profile-scoped role/content/timestamp history, plus nullable assistant-only saved-photo association. Profile deletion sets message profile reference to NULL rather than necessarily deleting history. |
| `reference_photos` | Profile-owned descriptive metadata and private Storage path, timestamps, path constraints, and ten-row cap. |
| `companion_access_codes` | Private one-row-per-profile access configuration: verifier, pairing ID, issuance/update times, credential version, target limiter state. |
| `companion_redemption_global_limit` | Private singleton bounded admission state, shared across server instances. |

Auth accounts/sessions belong to Supabase Auth; image objects belong to private Supabase Storage. Most configuration children cascade with profile deletion. Message orphan behavior and independent Storage object lifecycle need explicit retention/deletion review before study use; a foreign key does not prove full erasure of all data or objects.

**Migration interpretation:** the tracked migration sequence extends an existing prototype database; it does not contain complete original CREATE TABLE definitions for all baseline tables (notably profiles, health_info, messages). Old unassigned profiles/messages and legacy health fields must not be mistaken for current onboarding design. `main-user`/`wife` concepts in the early brief are historical, not the active authorization model. A fresh-environment bootstrap/backup plan should verify the missing baseline rather than assume migration files alone rebuild everything.

**Production migration workflow:** For the October 9, 2026 Wi-Fi password removal, the Supabase migration-history schema was not visible during verification. Whether version `20261009120000` is recorded remains unconfirmed; schema absence must not be inferred from lack of visibility. A consistent migration application, history reconciliation, and verification workflow remains to be established. Do not rerun the already applied removal SQL to reconcile history.

## 10. Security Model

**Implemented protections:**

- RLS restricts caregiver CRUD to owned profiles and mapped end-user SELECT to the currently mapped profile/context/history/photos. Anonymous accounts are excluded from caregiver policies and page entry.
- Browser roles cannot write `end_user_auth_id`; profile creation/edit grants enumerate allowed columns. Private access/limiter tables have RLS and no browser direct privileges.
- Trusted set/revoke/admit/precheck/claim/release/message RPCs use established privileged patterns: explicit validation, `SECURITY DEFINER` where needed, empty `search_path`, fully qualified objects, and execution restricted to `service_role` rather than PUBLIC/anon/authenticated.
- End-user persistence independently locks/rechecks the expected mapping and authoritative anonymous identity, then inserts one user/assistant pair atomically. Saved-photo IDs must match the profile. Lost authorization fails without either half or a privileged fallback; generated reply is withheld on persistence failure. Caregiver persistence remains session-scoped ordinary inserts.
- TRUNCATE was revoked from PUBLIC/anon/authenticated on profiles, health_info, contacts, home_services, memories, messages, and reference_photos. Ordinary required CRUD/RLS remains intact.
- Private Storage enforces profile-prefixed reads and caregiver-only mutation. Application authorization and image limits complement Storage policies.
- Server-only modules hold HMAC, OpenAI, and privileged Supabase credentials. Browser Supabase public configuration is not a service-role secret. Access status exposes only configured state/pairing identifier to an authorized caregiver.
- Pairing failures avoid ordinary target/profile/claim-state disclosure; generic rate-limit and unavailable responses are distinct. Sensitive route responses use no-store; parent entry adds no-index/no-referrer protections. There is no temporary redemption stage logging.

**S10 complete — database permission and privileged RPC review (October 9, 2026).** Production checks were reported by the project owner; the eight supplied production function definitions were compared directly with the latest tracked migrations without executing database commands.

- Production inspection confirmed RLS on `health_info`, `memories`, and `messages`. Repository inspection found no legitimate unauthenticated database dependency; anonymous Auth sessions use `authenticated`. `20261009130000_revoke_anon_context_message_privileges.sql` was manually applied through Supabase SQL Editor. The owner reported all 18 inspected effective `anon` privileges as false, with caregiver dashboard, health editing, caregiver chat/history, and Companion chat/history regressions passing. The migration comments also provide verification for all seven table privilege types and explicit column grants; the reported count does not establish that every possible privilege/inheritance path was separately tested.
- Profile creation/editing uses the ordinary authenticated browser client and enumerated column-level INSERT/UPDATE grants, not a privileged fallback. The absence of table-wide INSERT/UPDATE is intentional and protects `end_user_auth_id`. No application dependency on client-role REFERENCES or TRIGGER privileges was found. Authenticated-role grants were unchanged; the three-table anon revocation removed all of that role's direct table privileges, including REFERENCES and TRIGGER.
- Production Storage inspection confirmed restrictive unauthenticated/SELECT guards and ownership policies with restrictive INSERT/UPDATE/DELETE guards. `20261009140000_restrict_reference_photo_storage_updates.sql` was manually applied and its resulting restrictive UPDATE policy verified through `pg_policies`. Its USING and WITH CHECK expressions deny updates within, into, or out of the Reference Photo bucket while leaving other buckets subject to their existing policies. Upload, replacement, deletion, caregiver retrieval, and Companion retrieval production regressions passed. The application uses fresh-path uploads with `upsert: false`, metadata updates, and object deletion; it does not require Storage UPDATE, move, or overwrite.
- All eight exported production SECURITY DEFINER implementations match their latest tracked definitions: `set_companion_access_pin(text, bytea)`, `revoke_companion_access(text)`, `admit_companion_redemption(text)`, `precheck_companion_redemption(text, bytea)`, `redeem_companion_access(text, bytea, uuid, uuid)`, `release_companion_access(uuid)`, and both four-/five-argument `persist_companion_end_user_exchange` overloads. Bodies, including string literals, are byte-for-byte identical; argument signatures, return types, languages, SECURITY DEFINER, and empty search_path match. Only harmless reconstructed DDL formatting differs. Production inspection separately confirmed `anon`/`authenticated` cannot execute these signatures and `service_role` can.

**S10 limitations and remaining hardening:** Function exports do not prove ownership, PUBLIC/inherited execution grants, absence of additional privileged wrappers, or future schema drift. Caregiver set/revoke ownership and request-to-Auth-UID binding are established by trusted server callers; SQL independently rechecks anonymous identity/mapping for claim, release, and persistence. Admission-before-precheck/claim is enforced by server orchestration rather than an admission proof in those RPCs. Remaining recommendations include explicit permanent-account checks and same-origin protection on caregiver PIN mutations, stronger production abuse controls, and optional SQL message-size bounds. Storage copying and authorized deletion/metadata editing remain possible under their existing policies; multi-request photo workflows can still leave broken references/orphans after interruption. Complete baseline reconstruction and a consistent migration/history-reconciliation workflow remain outstanding. S10 completion is scoped to the reviewed checks and fixes, not overall study/security approval.

**Known security/privacy backlog — Study-Ready review:**

1. **S02 resolved in production:** Wi-Fi password storage is discontinued. The caregiver form no longer reads/writes credentials and advises keeping passwords outside Care Companion. `20261009120000_remove_wifi_password.sql` was manually applied through the Supabase SQL Editor on October 9, 2026, dropping the old column with `RESTRICT`. The project owner confirmed that `public.home_services.wifi_password` is absent, Home & Services loads, saves, and persists correctly, and other home information remains intact. The reported preflight found one row with a non-NULL password; removal permanently discarded that stored value. Historical backups may retain it. Free-text notes, messages, and photos must not contain actual passwords; guidance is not automated redaction. Do not roll back to code expecting the removed column or create a replacement credential table.
2. Audit production secrets, proxy/origin configuration, cookies/HTTPS, headers, Auth redirects, anonymous Auth abuse controls, provider quotas, and production logging/analytics. Current global limiter is insufficient as a complete denial-of-service/abuse design.
3. Establish study consent, data minimization, provider processing/retention expectations, backup/erasure procedures, and access to real personal/health information. Authorized context/images are sent to OpenAI; private Storage does not mean data never leaves Supabase.
4. Review free-text/prompt injection and visible-image credential safeguards, medical safety, factual reliability, timezone behavior, and sensitive model output. Prompt instructions alone do not enforce all desired guarantees.
5. Review abandoned sessions, orphan anonymous identities after exceptional provider failures, session recovery/expiry, orphan messages/Storage, and database bootstrap completeness.

Core MVP completion is not a claim of production security certification, regulatory compliance, clinical effectiveness, or completed study approval.

## 11. Joker Card / QR Design

**Joker QR → pairing URL → PIN → Companion**

The physical card is a simple entry aid. Current software displays the caregiver QR beside the copyable link using their single shared URL source: dashboard origin plus `/companion/<pairing-id>`. QR generation is local through `qrcode.react`, with no external QR service. Payload contains only that complete URL; never PIN, verifier, profile information, Auth UID, or session token.

On-screen QR is black/white, 288px, Q error correction, four-module quiet zone. Primary download is an exact 1024×1024 PNG with a neutral filename. PIN change preserves URL/QR; revoke invalidates the target; configuring new access produces a new QR. A downloaded old image cannot be recalled, but its revoked URL cannot pair. Plain HTTP LAN clipboard restrictions retain the selectable manual-copy fallback. Physical graphic design, printable card layout, and card-export infrastructure are not implemented.

## 12. Current Technology Stack

Versions below are package.json declarations; caret ranges can resolve newer compatible versions through package-lock.json.

| Component | Current declaration/use |
| --- | --- |
| Next.js / React | Next.js `16.2.9`, React/React DOM `19.2.4`; App Router, client/server components, route handlers, SSR cookies/session proxy. |
| Supabase | `@supabase/supabase-js ^2.110.0`, `@supabase/ssr ^0.8.0`; Postgres, Auth, private Storage, RLS, service-only RPCs. |
| OpenAI | SDK `^6.45.0`; Responses API, `gpt-4.1`, vision and conditional web search. |
| TypeScript | `^5`; strict project type checking through `npx tsc --noEmit`. |
| Styling/lint | Tailwind CSS `^4`, ESLint `^9`, eslint-config-next `16.2.9`. |
| QR | `qrcode.react 4.2.0`, local SVG display/canvas PNG export. |
| Tests/tooling | Node test runner, TypeScript transpilation/VM dependency mocks; SQL security tests; npm/package-lock; Git workflow. |

**Deployment status:** local development and physical LAN testing are verified. Production deployment is the next phase; no completed Vercel deployment is asserted. PWA manifest/service worker/installability/push are not implemented.

## 13. Testing & Verification

Focused Node suites in [`../tests/`](../tests/) cover authorization/context isolation, redemption/limiter ordering, anonymous identity boundaries, SSR cookie publication, origin checks including LAN/proxy spoofing, release/logout, saved-photo history, caregiver QR lifecycle/PNG export, and initial-scroll behavior. They use mocked dependencies and do not substitute for live integration or concurrency testing.

Rollback-oriented SQL suites in [`../supabase/tests/`](../supabase/tests/) cover redemption, message persistence, and saved-photo constraints/authorization/atomicity. Existing phase documents record live SQL, concurrent-connection, HTTP/model/Storage checks and disposable-fixture cleanup. Do not rerun them against legitimate profiles or assume cleanup from an old report proves today's live state.

Routine checks: `npx tsc --noEmit`, `npm run lint`, `node --test tests/companion-*.test.mjs`, and `git diff --check`. No npm test script is currently defined. Counts are deliberately omitted so this reference remains maintainable.

**Manually verified by the project owner:** real-phone QR scan → PIN → personalized Companion context → persistent chat history → saved Reference Photo display and persistence → Logout → same QR/PIN re-pairing with prior history. Session reload persistence also passed. Latest polish verification passed for downloaded PNG scanning, long-history initial positioning, browsing without forced scroll, saved-photo behavior, sticky phone options menu, and secondary logout confirmation.

## 14. Core MVP Status

**Complete.** The caregiver can configure individual factual profiles, private photos, PIN access and QR entry; an older user can pair a device, use personalized multimodal chat, recover recent text/saved-photo history on reload, and release the device through logout. The single-device mapping and caregiver recovery path are deliberate current constraints. Completion refers to these verified core flows, not completion of the Study-Ready backlog below.

## 15. Study-Ready MVP Pipeline

The approved order is:

1. **Master project document — current task.** Consolidate current architecture, limits, and scope in this file.
2. **Production deployment.** Establish hosted HTTPS operation and environment-specific configuration; verify real-device access.
3. **Production security/privacy audit and known cleanup.** Review the actual deployed boundaries and resolve known risks before study use, including Wi-Fi password privileges and data handling.
4. **PWA foundation/installability.** Add installation/device foundation after hosting; no push/reminder functionality implied.
5. **Caregiver Disconnect Device.** Explicit recovery/release without forcing a PIN change; not yet implemented.
6. **Copy assistant response.** Simple user-facing copying; not yet implemented.
7. **Additional Information / caregiver-defined knowledge.** Preserve structured configuration while potentially adding caregiver-defined **Title + Information** entries. Direction recorded, design/implementation still pending; not caregiver-defined personality.
8. **Final real-device regression.** Repeat caregiver and parent lifecycle/history/photo/recovery checks on intended study devices and deployed environment.
9. **Feature freeze → user study.** Stabilize the evaluated version and proceed with study preparation/approval and evaluation.

## Phase 2A checkpoint — October 10, 2026

Production verification below is reported by the project owner, not a new production test performed during this documentation checkpoint.

| Phase | Feature | Status |
| --- | --- | --- |
| 2A.1 | AI timezone correction | Complete; production verified (`768e03e`) |
| 2A.2 | Caregiver login fix | Complete; production verified (`83773ed`) |
| 2A.3 | Parent loading, history pagination, latest-message navigation | Complete; iPhone verified (`9709ca2`, `bd1d5f8`) |
| Branding | Minimal hand-drawn oval logo | Implemented locally; awaiting production verification |
| 2A.4 | PWA installation and persistent parent login | Deployed; real-device testing passed (project owner reported) |
| 2B.1 | Caregiver-managed parent timezone selection | Implemented and deployed (`e894d5f`) |
| 2B.2A | Caregiver medication schedule management | Deployed; manual testing passed (project owner reported) |
| 2B.2B | Parent medication reports and date-based history | Implemented locally; review and forward migration pending |
| 2C.1 | Push notifications | Planned |
| 2C.2 | Medication acknowledgment: Taken / Not yet | Planned |

Caregiver email/password login now performs a single full navigation to `/dashboard` after a valid returned session. Session restoration is guarded against duplicate redirects; dashboard identity and approval checks remain intact. The caregiver still manages profiles, QR/link + PIN access, and can read the profile's existing conversations through Companion UI/API and ownership permissions. **Parent conversations are not private from their caregivers.** No author separation or private parent-only thread was added.

Parents enter with a PIN without registration, email, or password; anonymous Supabase Auth operates behind the scenes. Existing mapped sessions persist across reloads. Home Screen launch reuses the same Supabase cookies and refresh flow; installed-iPhone persistence requires verification on actual study devices. Mobile chat supports text, photo input, editable voice transcription, continuous history, pagination, and jump-to-latest navigation. Existing messages are preserved.

Profile-scoped authorization remains in place. Persistent database quotas allow 50 AI chat admissions and 20 transcription admissions per profile per UTC day; failures consume admission, and the quotas are separate. These are request limits, not dollar spending caps. See [AI usage](Companion_AI_Usage.md) and [voice input](Companion_Voice_Input.md). Caregiver approval foundation and application checks are deployed; the S06-A RLS/Storage enforcement migration remains deferred and the Auth hook is not activated. Application approval does not establish complete direct-database enrollment enforcement. See [approval rollout and limitations](Caregiver_Approval.md); unrelated rollback SQL test edits remain outside this checkpoint.

The logo in `app/companion-logo.tsx` is a transparent SVG with irregular, overlapping forest-green oval strokes. It preserves existing sizes, layout, and Care Companion text, and was checked at 48, 96, and 240 px. The same artwork now supplies opaque cream-background 180, 192, and 512 px Home Screen icons in the local PWA implementation.

### Caregiver medication configuration (Phase 2B.2A)

Phase 2B.2A has been deployed and manually tested successfully, as reported by the project owner. Medications supports manually entered dose slots, daily/weekday recurrence, multiple times, next-parent-day edits/pause/resume/archive, and preserved schedule versions. The trusted timezone RPC preserves medication timezone snapshots and versions future configurations atomically. See [caregiver medication design and rollout](Caregiver_Medications.md).

Phase 2B.2B is implemented locally: parents view daily doses and record Taken / Not yet / I'm not sure, with Not confirmed for missing reports. Corrections append audit events; approved caregivers view reports but cannot submit intake acknowledgments. Occurrences retain original local dates and timezone/content snapshots, with one occurrence per recurring slot/date. History selection covers 90 dates without deleting older records. DST gaps require a separate caregiver time/skip review; overlaps use the first valid instant. Ambiguous historical versions are flagged rather than guessed. No reminders, notifications, appointments, or AI medication queries are implemented. Retention/deletion procedures must be established before participant recruitment. See [medication reporting, limits and rollout](Medication_Acknowledgments.md).

### Parent Home Screen installation and session recovery

The parent layout links `/companion/manifest.webmanifest`, with standalone display, start URL `/companion`, and scope `/companion`. The scope deliberately includes the launch URL; `/companion/` would exclude it. Scope controls app navigation, not authorization. Caregiver pages do not link this manifest. Phase 2A.4 real-device testing passed, as reported by the project owner; iOS storage limitations still apply. Production caregiver links and QR codes use `https://slow-tech.net` (since 7 Dec 2026; the old `dr-kmt-s-personal-assistant.vercel.app` address redirects there), including when the dashboard is opened on a production deployment-specific hostname. Vercel preview deployments and local development retain their own current origin. Cross-origin links remain blocked by the installed app.

The parent-only `/companion` launch page checks the verified anonymous session and current profile mapping before opening that profile's existing pairing/chat route. Without valid access it displays generic pairing guidance, never profile details or caregiver login. A same-origin pairing-link field lets the caregiver reopen the existing PIN page inside the installed app; it does not authenticate, store the PIN, or automatically remap a device.

In Safari, open the caregiver's pairing link, choose **Share → Add to Home Screen**, enable Open as Web App if offered, and add Care Companion. Prefer installing **before initial PIN pairing**, then open the Home Screen app and reopen/paste the caregiver's pairing link there if needed. Enter the PIN inside that app. Do not assume Safari cookies transfer on every iOS version, or that QR scans automatically open the installed app. Safari and standalone app storage can be separate; signing out of a copied session may also invalidate that identity's active mapping.

Closing and reopening should retain access while the existing cookies and refresh session remain valid. No token lifetime is extended and no PIN is stored. Browser storage deletion, expiration, logout, PIN change, and revocation can require pairing again. If an old mapping prevents recovery, the caregiver can use **Change PIN**, which clears the mapping while preserving the pairing link, then assist with pairing. Invalid leftover cookies may also require clearing the installed app's site data before retrying; Change PIN alone does not repair cookies. No automatic device remapping is introduced.

There is no service worker, offline conversation cache, or push notification implementation. Existing private-response caching protections remain in place. Installation, first pairing, close/reopen persistence, voice/photo input, logout/re-pairing, and caregiver Change PIN/revocation must be tested on the actual study iPhones before relying on installation for participants.

Next-phase implementation principles:

- Medication reminders must use deterministic scheduling, never AI-generated timing, and the parent's selected IANA timezone, accounting for daylight-saving changes.
- AI must not prescribe medications or decide dosages.
- Push notifications should minimize sensitive information on the lock screen.
- No acknowledgment does not automatically mean a medication was missed; acknowledgment does not verify ingestion.
- Test PWA installation and authentication persistence on an actual iPhone.
- Preserve existing messages and AI context; avoid unnecessary schema changes and architectural complexity.

## 16. Post-MVP / Product & Research Roadmap

**Future / not implemented:** medication schedules; PWA push notifications; explicit medication confirmation/history; possible native Share; durable user-uploaded chat images; improved expiration/session recovery; possible multi-device support; exact saved Reference Photo version persistence; DB-level two-profile enforcement; password recovery UX; further elderly-user UX testing/refinement.

For medication reminders, the system may record **“user confirmed taken”**, never verified ingestion. It must not improvise dose changes or missed-dose medical advice. Scheduling, notification delivery, confirmation semantics, and clinical safety require explicit design rather than inference from current medication text fields.

## 17. Deliberate Scope Boundaries

Care Companion is not a medical diagnosis system, medication verification system, emergency monitoring service, unrestricted autonomous agent, full medical-record platform, or multi-household enterprise administration product. It does not monitor whether someone took medicine, guarantee emergency response, execute arbitrary actions, or provide continuous background care. Current modalities are typed conversation, images, and parent voice-to-text drafts. Medication automation, push reminders, card-layout tooling, and simultaneous multi-device access remain unimplemented. PWA installation has passed real-device testing; each study device still requires verification.

## 18. Development Workflow

**Scope → inspect → decide → implement → test → commit → push → next task**

ChatGPT/product discussion handles direction, UX, architecture, and thesis/evaluation reasoning. Codex handles repository inspection, implementation, debugging, tests, and local Git work. Preserve working functionality, limit changes to approved scope, and avoid unrelated redesign/refactoring. Commit and push are separate actions requiring the owner's instruction; successful tests do not authorize starting the next feature.

Read applicable AGENTS.md guidance. In particular, this repository requires reading relevant installed Next.js guides before writing framework code because version-specific behavior matters. Apply database changes as new forward migrations; protect legitimate live sessions/data and prefer rollback-only fixtures for security verification. Update this master when architecture/current status changes, without copying secrets or personal study data into documentation.

## 19. Production / Deployment Notes

Deployment is the next phase. Hosted HTTPS provides a reachable secure application; PWA work adds installability/device capabilities. They are distinct. Vercel may be considered, but neither it nor Cloudflare is assumed to be already configured or required.

Before selecting deployment settings, inspect actual Next.js host/proxy behavior, Supabase Auth redirect/Site URLs, server-only secret provisioning, cookie behavior, model/Storage connectivity, and operating limits. Keep machine-specific development origins in ignored `.env.development.local`; never track local LAN addresses or reuse temporary LAN settings as production defaults. The project owner reports temporary Supabase LAN URL settings restored after phone tests.

Introduce security infrastructure in response to concrete production requirements and threats rather than complexity alone. Deployment must be followed by the approved security/privacy review and final real-device regression before study freeze.

## Source Map and Documentation Discrepancies

Primary repository anchors for future work:

- Product/UI: [`Project_Scope.md`](Project_Scope.md), [`../app/dashboard/`](../app/dashboard/), [`../app/assistant/`](../app/assistant/), [`../app/companion/`](../app/companion/).
- Context/model: [`../lib/constitution.ts`](../lib/constitution.ts), [`../lib/buildContext.ts`](../lib/buildContext.ts), [`../lib/router.ts`](../lib/router.ts), [`../app/api/chat/route.ts`](../app/api/chat/route.ts).
- Authorization/pairing: [`../lib/companion-authorization.ts`](../lib/companion-authorization.ts), access-PIN/redemption/pairing-session/logout/request-origin helpers in `lib`, caregiver access API and parent redeem/logout routes.
- Database: [`../supabase/migrations/`](../supabase/migrations/) in filename order, especially mapping protection, anonymous caregiver exclusion, pairing/redemption, trusted message persistence, and saved-photo history migrations. Later definitions supersede earlier RPCs/policies.
- Feature detail: [`Companion_Redemption_Backend.md`](Companion_Redemption_Backend.md), [`Companion_Pairing_Flow.md`](Companion_Pairing_Flow.md), [`Companion_Logout.md`](Companion_Logout.md), [`Companion_Pairing_QR.md`](Companion_Pairing_QR.md), [`Reference_Photo_History.md`](Reference_Photo_History.md).
- Stack/verification: [`../package.json`](../package.json), package-lock.json, next.config.ts, session proxy/Supabase helpers, Node suites and SQL suites linked above.

**Meaningful discrepancies:** Project_Scope.md combines early prototype/target plans: its hard-coded-user description, broad dashboard/onboarding proposal, and implied hard two-profile limit are not the current implementation. Earlier phase docs intentionally say endpoints/chat/logout/QR are future or excluded; later code now implements them. Reference_Photo_History.md retains its phase-time “no connected browser” note, superseded by the owner's successful manual reload verification. Memories are consumed as stored context, not automatically learned by the current chat route. Complete original database bootstrap and today's remote configuration cannot be established from this repository-only documentation task; verify them explicitly when preparing deployment.
