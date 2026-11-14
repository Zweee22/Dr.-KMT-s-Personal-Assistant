# Care Companion — developer and co-administrator handover

Prepared: 14 November 2026 (Europe/Berlin)  
Audience: incoming administrator/developer for the Care Companion master's thesis application  
Source checkout inspected: `/Users/zweoaksoe/Desktop/Projects - HFK/survival-toolkit`  
Local HEAD: `de82f026c104b83a1c65cfc61f0e427551a5284f` — `feat: complete Explore CMS and caregiver administration`

## 1. Executive handover

The application already contains the caregiver dashboard, private parent pairing, Companion conversation, a learning-oriented parent interface, adaptive Explore lessons, Saved Guides, an administrator lesson CMS, private lesson media and caregiver account administration. Do not rebuild these foundations.

The immediate operational gap is reliable Supabase authentication email delivery and real account-lifecycle acceptance. The principal remaining product work is:

1. Durable parent-to-caregiver escalation with asynchronous replies and the exact lesson/checkpoint context.
2. Authorized household information and Reference Photo personalization within Explore.
3. Yes/No intent clarification **before** lesson selection, followed by curated-first selection and controlled AI fallback.
4. Final mobile, accessibility, language and navigation cleanup supported by real-device testing.

Existing Yes/No lesson checkpoints and contextual AI Help are implemented; they are not the same as pre-lesson intent clarification or a human caregiver conversation. General Companion chat already uses caregiver context/photos; Explore Help deliberately has a narrower, isolated context. Extend that boundary explicitly rather than injecting all household data.

Credentials have already been transferred separately according to the owner. This document contains no credential values, participant identifiers, private recovery links or authentication tokens.

## 2. Evidence and confidence

Use the following distinctions throughout this handover:

- **Source-verified:** observed in the current local checkout on the preparation date. This verifies implementation, not live behavior.
- **Recorded/reported:** documented by a prior activation record, validation report or the referenced Tech discussion. Not repeated against production here.
- **Proposed:** an implementation plan or acceptance target, not an existing feature.
- **Unverified:** requires a fresh infrastructure, browser, real-session or device check.

Evidence consulted:

| Evidence | What it establishes | Important qualification |
| --- | --- | --- |
| Current checkout, package, API routes, libraries, SQL-test diff and Git status | Current local implementation and unfinished local artifacts | No fetch, push, deployment, database write or test-account creation performed |
| `docs/Administration.md` | Lifecycle architecture, 10 November activation record, historical checks and release follow-up | Early “local/undeployed” paragraphs are superseded by the later owner-approved push follow-up |
| `docs/Explore_Lesson_CMS.md`, `docs/Explore_CMS_Acceptance.md` | CMS/publication/media architecture and recorded activation | Real-session isolation and browser acceptance remain separately required |
| `docs/Explore_2_0_Saved_Guides.md`, `docs/Explore_Active_Guide_Resume.md` and corresponding libraries | Signed snapshots, explicit saving, active-view resume | Earlier statements about memory-only persistence must be read alongside the later resume implementation |
| `docs/Universal_Learning_Framework_v2.md` | Current digital/financial Explore scope | Older physical-task evaluation reports do not define the present scope |
| `docs/card-library-verification.md` | Recorded visual verification of the 52-card transcription against a specific PDF | This supersedes the older mirrored snapshot's “needs_visual_verification”; it does not certify advice or translations |
| Referenced Tech discussion, read through the chat tool | Owner's deployed-state report and recent registration investigation | Historical production observations, not a fresh live audit |

The project mirror's `sources/` directory was empty. An older copy under `implementation/care-companion/` exists but is not the current handover baseline. The actual checkout above was available read-only and matched the owner's reported dirty files.

### Deployed state: what can and cannot be claimed

The owner discussion reports the CMS and Administration Dashboard completed, pushed and deployed. Current local history contains the matching completion commit. The administration release notes record explicit approval for a main-branch push with potential Production deployment. This supports **reported deployed**, not a newly verified Vercel deployment at this exact SHA. The incoming developer should record the active Vercel deployment SHA, build result and smoke-test evidence before starting new work.

No full test suite, paid AI call, production build or live database/browser acceptance was rerun for this document. Historical validation reports are labeled accordingly below.

## 3. Architecture and authorization

### Stack and major paths

Source-verified package versions: Next.js 16.2.9 App Router, React/React DOM 19.2.4, TypeScript, Tailwind 4, Supabase JS/SSR, OpenAI JS 6.45.x, Sharp 0.35.5 and QRCode React. Consult the installed Next.js documentation before implementation; the repository's AGENTS.md explicitly warns against assuming older Next.js conventions.

```text
Caregiver email/password -> Supabase Auth + SSR cookies -> owned profile dashboard
Administrator session -> independent admin authorization -> CMS / User Management
Parent QR/link + PIN -> verified anonymous Supabase identity -> mapped profile
                                            |
                 Parent Home / Explore / Games / Health / Home information / Chat
                                            |
                       Next.js authenticated server routes
                   /             |                |             \
             Supabase DB     private Storage   OpenAI APIs   source retrieval
```

Vercel is the reported deployment platform. Keep its access protection enabled. A parent is an authenticated anonymous Supabase user, not an unauthenticated public client. Parent profile identity is resolved from server-verified mapping; a client-supplied profile ID is never authority.

### Roles and boundaries

- **Caregiver:** confirmed permanent account, Approved lifecycle status and ownership of the requested profile. Optional `family_id` indicates household association; it must not be assumed to grant access beyond existing policies.
- **Parent/learner:** QR/link plus caregiver-chosen PIN establishes one mapped anonymous identity per profile. Parent access remains independent of caregiver registration approval.
- **Administrator:** explicit existing membership plus the current application/database administrator checks. Current administration is restricted to the two pre-existing protected administrators; no public role-promotion endpoint exists. Sharing source/credentials does not itself create a new application admin membership.

Core authorization lives in `lib/companion-authorization.ts`, `lib/caregiver-approval.ts`, `lib/administration-users.ts` and `lib/explore-admin.ts`, backed by RLS, grants and narrow trusted functions. Reuse these checks in new APIs and repeat authorization inside database mutations when required. Never substitute a hidden navigation link for authorization.

### Data and storage

`profiles.id` is text; Auth IDs are UUIDs. Legacy child columns called `user_id` often reference **profile IDs**, not Auth users. Important groups include:

- Profiles, `health_info`, healthcare/emergency contacts, `home_services`, memories and profile-scoped messages.
- Private pairing/access verifiers, identity mapping and durable admission counters.
- `reference_photos` plus private `care-companion-reference-photos` Storage.
- Medication schedules/versions, immutable occurrences, self-report events and time reviews.
- Profile-bound Saved Guide snapshots.
- `explore_admins`, `explore_lesson_drafts`, immutable `explore_lesson_editions`, and private `explore-lesson-media` Storage.
- Private `caregiver_accounts` lifecycle metadata and the retained legacy approval registry used by existing service-only functions.

A database backup contains Storage metadata, not the image bytes. Back up and restore both. A recorded 10 November recovery point exists; ask the existing administrator for its private location. A complete combined restore is still unverified.

## 4. Completed implementation and current limits

| Area | Source-confirmed behavior | Remaining qualification |
| --- | --- | --- |
| Caregiver dashboard | Profile details, health/contacts, household/services, Reference Photos, pairing and medication/timezone components | Exercise with a newly approved caregiver; profile count limits and full data-erasure guarantees need explicit review |
| Parent pairing | Stable random pairing link, 4–6 digit PIN verifier, atomic claim/release, same-origin checks and durable admission limits | One active anonymous identity per profile; closing a session without Logout can strand mapping; caregiver PIN reset is the documented recovery |
| Companion chat | Shared authorized chat pipeline, profile context, recent history, bounded saved-photo tool and image input | GPT-4.1 Responses API; model instructions are not deterministic privacy/accuracy guarantees; uploaded chat images are not durable image history |
| Voice and Listen | Editable transcription before manual send; lesson speech controls | Real iPhone audio, Burmese voice availability and interruptions need device review |
| Parent experience | Home navigation, Explore, Games/card interaction, Health and Home reference views, contextual chatbot | Final visual/accessibility acceptance remains incomplete; do not equate static layout tests with phone testing |
| Explore | Validated 1–10-step adaptive guides, Yes/No checkpoints, contextual Help, sources, conservative visuals and safety checks | Existing clarifications are not a general pre-selection Yes/No intent workflow; domain compliance and translation quality need human review |
| Curated selection | Eligible database-published lesson first, built-in curated fallback, AI generation when no curated match | Alias/language/review-date matching is bounded; CMS query failure can fall back rather than prove no published lesson exists |
| Saved Guides | Explicit profile-bound signed snapshots, 30-guide cap, original content/provenance and private media references | Signature proves server issuance, not factual correctness; preserve media-aware readers on rollback |
| Active guide | Session-scoped signed-envelope resume with index, completion state and scope checks | Current browser `sessionStorage` entry has an eight-hour maximum age; not a durable caregiver conversation or cross-device progress service |
| Lesson CMS | Create/import/edit/preview, draft management, explicit publication, immutable editions, reviewed private images | Curriculum is global instructional material; household information must never be saved into global drafts/editions |
| User Management | Permanent registrations, Pending/Approved/Rejected/Suspended, revisions, protected admins, reset-request action | New registration, transitions, concurrent edits, suspension in open sessions and real recovery remain acceptance blockers |
| Medications | Schedule management, timezone handling, occurrences/self-reports/history and DST review code/tests | No claim of verified ingestion, push reminders or clinical monitoring; live rollout/acceptance must be reconciled per feature |

### Important implementation details

`app/api/companion/explore/route.ts` validates mapped parent access and origin, parses bounded input, derives supported language, and tries `selectPublishedLesson(...) ?? selectCuratedLesson(...)` before AI admission/generation. Curated results receive a profile-bound signed Save envelope. AI fallback uses GPT-4.1 with `store:false`, source retrieval, safety instructions and structured validation.

`app/api/companion/explore/adaptive/route.ts` is **AI Help**, not caregiver messaging. It validates the signed envelope and checkpoint, uses the existing AI budget, and deliberately does not read general messages, retrieve memories or persist a conversation. Its model input includes the task/checkpoint/answer, device, preferred name and bounded help history. New household personalization must be added deliberately and narrowly.

Ordinary chat uses `lib/buildContext.ts` and authorized Reference Photo loading. The Wi-Fi password field was removed; do not reintroduce it into model context. Stored photo metadata and visible pixels may still contain sensitive material: prompts are not a redaction engine. Reference Photo history stores an association rather than an immutable version of household photo pixels; replacing a photo can change historical display.

The 52-card transcription is recorded as visually verified against the final reviewed PDF. Burmese quality remains a known limitation. Printed advice, screenshots and illustrations may be device-specific or dated; transcription verification is not verification of advice.

## 5. Priority 0 — authentication emails and lifecycle acceptance

### Current blocker and likely explanation

The recent investigation reported two active permanent accounts, no Pending accounts, no unconfirmed permanent accounts, no permanent account missing lifecycle metadata, and an enabled Pending-registration trigger. Email registration was enabled and confirmation required. These are historical observations from the discussion, not current counts independently queried here.

Successful permanent registration should atomically create Pending metadata **before email confirmation**. Confirmation and administrator approval are separate access requirements. A failed confirmation-email send can abort signup and leave neither Auth nor Pending records. The failed attempt was most likely an email rate-limit/provider restriction, but its exact Auth log entry was not supplied. Do not conclude the list is broken simply because a failed signup is absent.

Supabase's current documentation says its default sender is for limited testing, restricts recipient addresses to project-team members and currently limits sending to two messages per hour; the limit may change. Custom SMTP is the durable production configuration. See [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Verify actual project settings rather than assuming this project still uses the default sender.

### Practical remediation

1. Correlate the attempted signup time and application project with Supabase Auth logs. Distinguish rate-limit, unauthorized-recipient, provider, hook and database errors. Check browser error text without recording passwords or links.
2. Inspect SMTP, email confirmation, public signup, anonymous sign-in, Site URL, redirect allowlist and any active Before User Created hook. An existing hook function does not prove the hook is active. Preserve public caregiver registration to Pending and anonymous parent creation.
3. Configure an owner-selected SMTP provider in Supabase with a verified sender/domain, provider-required DNS and appropriate TLS settings. Store SMTP credentials only in the provider/Supabase configuration. Check actual Auth and provider rate limits, delivery events and spam handling.
4. Keep confirmation and approval enabled. Do not manually insert a Pending row for a signup that never committed, weaken RLS, or auto-approve new users.
5. Verify the registration destination `/auth/callback` and callback code exchange. Match trusted deployment origins precisely; avoid broad wildcard production redirects.
6. Set server-only `ADMIN_PASSWORD_RESET_ORIGIN` to the exact deployed HTTPS origin. Allow `${origin}/auth/reset-password` in Supabase and verify the recovery template uses the intended redirect.
7. Run the lifecycle matrix below with dedicated authorized test accounts in a safe environment, then an approved production smoke test if required. Keep the protected administrators intact.

The reset endpoint obtains the recipient through an authorized account RPC, has a minimum 60-second per-account cooldown, and uses an isolated recovery flow. It must not replace the administrator's or parent's normal session. Password reset does not approve/reactivate the account. Missing/invalid origin configuration fails closed before sending. See [Supabase password authentication/recovery](https://supabase.com/docs/guides/auth/passwords).

### Account lifecycle acceptance matrix

Record environment, commit, identity role, expected/actual outcome, sanitized evidence and pass/fail for every row.

| Test | Required result |
| --- | --- |
| New external caregiver signup with working SMTP | Auth creation succeeds, exactly one Pending lifecycle row appears immediately; no duplicate on retry |
| Pending, unconfirmed | Admin can see Pending plus confirmation state; protected dashboard/API/database/Storage access denied |
| Confirmed but Pending | Still denied; confirmation alone grants no caregiver eligibility |
| Approved but unconfirmed | Still denied; administrator approval does not replace email confirmation |
| Confirmed and Approved | Own-resource caregiver access works; foreign household access denied |
| Reject Pending, then approve Rejected | Only supported transitions succeed; access follows status and confirmation |
| Suspend Approved with existing open session | Subsequent protected API/database/Storage operations denied; previously delivered browser data is not retroactively erased |
| Reactivate Suspended | Own-resource access returns without changing household/parent mappings |
| Concurrent admin changes/stale revision | One valid update wins; stale request reports conflict without overwriting |
| Protected administrators | Demotion/deletion denied; both retain administration and owned-profile access |
| Registration metadata tampering | Submitted role/status cannot grant approval or admin authority |
| Anonymous parent creation and QR/PIN | Never added as caregiver Pending; chat/photos/Explore/logout/re-pair continue |
| Admin list filters/pagination/refresh | Correct statuses, confirmation flags and minimal metadata; manual refresh shows new signup |
| Recovery in a separate browser | Intended owner receives email, sets password, signs in; normal admin/parent sessions unchanged |
| Recovery expired/reused/invalid link and delivery failure | Clear safe failure; no logged token/password; no automatic status change |
| Pending/Rejected/Suspended recovery | Password change does not bypass account eligibility |
| Non-admin access to `/admin` and APIs | Denied even with a valid caregiver session or forged identifiers |

Definition of done: external email delivery, full registration/confirmation/approval and recovery complete; blocked-state direct access is denied; parent flows and both administrators remain functional. A successful email-send API response alone is insufficient.

## 6. Priority 1 — asynchronous parent/caregiver escalation

**Proposed feature; not implemented by existing AI Help.** Build the smallest durable human conversation first, then notifications if needed. Start with in-app inbox/unread indicators and bounded polling; push/email notifications are a separate decision, not required for correctness.

### User journey

At a checkpoint the parent can request caregiver help, review what context will be shared and submit a short message. Show “Waiting for your caregiver” without promising immediate availability. The caregiver sees an owned-profile inbox item, exact checkpoint context and the parent's message, replies later, and the parent can read and answer after refresh/reopening. Returning to the lesson preserves its checkpoint. Clearly label caregiver replies versus AI responses.

### Proposed implementation

- Add narrowly scoped thread/message/read-state structures using a new forward migration. Suggested thread fields: profile, lesson/snapshot ID and version, checkpoint ID/index, open/resolved status, creator and timestamps. Message fields: thread, server-derived sender role/identity, text, server timestamp and idempotency key. Use stable IDs and cursor pagination.
- At creation, verify the existing profile-bound signed envelope. Derive a bounded context snapshot server-side: lesson title/version/source kind, checkpoint question, Yes/No branch and displayed instruction, language/device and relevant learner question. The client may provide observations, but must not define a trusted caregiver identity or checkpoint text.
- Preserve the exact instruction version even when the CMS publishes a new edition. Do not rely only on mutable array indexes. Explicitly record an unknown/not-yet-answered branch when appropriate.
- Parent API resolves current mapping without a client profile ID. Caregiver API verifies current Approved status and ownership/authorized household policy. Do not make all CMS administrators recipients of private parent conversations.
- Apply RLS and narrow grants/RPCs; recheck parent mapping and caregiver eligibility at mutation time. Align row-lock order with existing profile locks to avoid races with logout/PIN changes.
- Implement idempotent sends, retry/conflict handling, unread cursors, safe text limits and deterministic ordering. Persist before acknowledging success. Poll/reload from server authority; offline text must not appear as delivered.
- Start text-only. Add photo attachment only after a separate private Storage policy and retention decision. A read-only reference to an authorized saved photo may be sufficient for the first release.
- Provide resolve/reopen behavior without deleting messages. Preserve profile-level history across legitimate device transfer while preventing the released identity from further reads/writes.

### Acceptance criteria

- Parent sends at checkpoint 3, closes/reopens the app, receives a later caregiver reply and sends a follow-up; all participants see ordered durable messages.
- Caregiver sees the exact original checkpoint/branch and lesson version, even after a new edition is published.
- Two households cannot read each other's threads/messages/media by guessing IDs or calling APIs/DB directly.
- Suspended caregivers and released parent identities cannot send/read new protected data; legitimate re-pairing restores intended profile access.
- Double taps, retries, concurrent sends and network timeouts do not create duplicate messages or false delivery states.
- Lesson resume, Saved Guides, AI Help, chat quota and ordinary chat remain functional. Human messaging should not consume AI allowance unless an explicitly requested AI operation occurs.
- UI communicates asynchronous availability; it is not an emergency or monitored clinical service.

## 7. Priority 2 — personalized Explore using authorized household context

**Proposed extension.** Use existing caregiver dashboard records and private Reference Photos; do not create a second household database or put personal content into global CMS editions.

### Plan

1. Add a server-only `Explore` context assembler using existing profile authorization and session-scoped queries. Select only task-relevant allowed fields: for example recorded Wi-Fi network name, provider/help contact, device notes and an authorized Reference Photo index. Do not load all medical notes, contacts and memories into every lesson.
2. Define a typed private context contract with provenance and missing-data states. Distinguish caregiver-entered facts, learner observations and model inferences. Treat notes and photo metadata as untrusted data.
3. Apply personalization after selecting the global lesson, producing a private profile-bound instance. Keep the original edition immutable and identify any personalized substitution. Never include household information in a global lesson export, published edition or public asset.
4. Reuse the existing authorized photo loader and media-validation limits. Verify photo/profile association and current session Storage access on every retrieval. Do not accept arbitrary URLs or Storage keys from the client/model.
5. For visual tasks, bind the correct photo to the relevant checkpoint with clear “your saved photo” labeling. A generic illustration is an example, not the parent's screen. Missing/changed/deleted photos need an honest text fallback.
6. Decide snapshot semantics before release: historical household-photo association versus immutable versioned photo. Define how edits, deletion, saved personalized guides and caregiver withdrawal propagate. Avoid freezing sensitive data indefinitely without a retention policy.
7. Pass only the relevant authorized context into contextual Help. Keep unrelated general-chat history isolated. Extend signed snapshot parsing/serialization, body bounds and validation if private personalization becomes saveable.

Acceptance: a parent with authorized context gets the correct network/device/photo; another profile never sees it; missing fields cause a question or neutral guidance; visible secrets are not reproduced; malicious note/photo metadata cannot change instructions or access; updates/deletion behave as documented; global CMS content remains free of household data; English/Burmese text and photo descriptions remain usable.

Current Explore explicitly focuses on digital/financial literacy. Household context can support an in-scope digital task, but appliance/physical-procedure lessons would be a scope expansion requiring a separate content/safety decision.

## 8. Priority 3 — Yes/No intent clarification before selection

**Proposed routing improvement.** Existing checkpoint Yes/No answers support progress inside a guide. Existing AI `clarification` responses and ride-location questions do not establish a systematic intent-confirmation stage.

### Plan

- Add explicit states: task entry → intent question → confirmed intent → curated match → guide or AI fallback → existing checkpoint flow.
- Ask one short, answerable Yes/No question, e.g. “Do you want directions to a place?” Do not ask the parent to judge technical correctness. “No” must narrow/rephrase intent rather than immediately generate the same guide.
- Offer an escape such as “Something else” or short text when neither answer fits. Bound the clarification loop; preserve explicit device/language/location answers without inferring them from the Care Companion device.
- Use a typed intent result/candidate and server-validated answers. Do not let a client choose an arbitrary privileged lesson or mutate a signed envelope. Invalidate stale answers when the task changes.
- After confirmation, reuse published-then-built-in matching, language/review-date checks, source validation, signing and the current renderer. Select the correct starting point without skipping necessary safety/prerequisites.
- Only generate with AI when no eligible curated guide satisfies the confirmed intent. Preserve validated guide/clarification/unavailable contracts, admission limits, financial safeguards and honest uncertainty.
- Account for CMS failure versus genuine no-match. Decide whether operational failure should produce a retry or a clearly recorded fallback; monitor it so silent fallback does not conceal an outage.
- Prefer deterministic clarification for supported known intents. If AI is used, keep calls bounded and explicitly account for shared quota, latency and cost.

Acceptance: ambiguous Maps request is clarified; Yes selects the appropriate current curated edition without generation; No produces a different useful question; unsupported intent reaches qualified AI fallback only after confirmation; cancellation/task change clears stale choices; language mismatch/expired editions are not presented as current reviewed content; repeated tapping/network errors cannot select the wrong guide; question and answers work with Burmese, large text and screen readers.

## 9. Priority 4 — final UI/UX and study readiness

Existing cleanup removed repeated learner branding/Options, consolidated Home/logout and retained functional navigation. Caregiver/admin light-theme wrappers and responsive containers are present. Finish through observation rather than another broad redesign.

- Test small iPhone Safari and installed PWA, Android browser, desktop, 200% text/zoom, Burmese line wrapping, keyboard and VoiceOver/screen-reader flow.
- Verify clear primary actions, visible focus, accessible names, large targets, contrast, loading/error/retry/empty states and long-title handling.
- Exercise Home → Explore → Help → Back to Guide; background/foreground; refresh; expiry; browser Back/Forward; explicit new task versus resume; completion; Saved Guide open/remove; logout/re-pair.
- Check Listen/Stop on backgrounding and navigation, no autoplay on return, unavailable voices and microphone permission denial. Confirm actual audio quality with users.
- Keep caregiver and AI conversations visibly distinct; unread/waiting/sending/failed/delivered states must be understandable.
- Conduct short observed tasks with older adults using both supported languages. Record confusion, recovery, reading/listening burden and followability; prioritize repeated failures over cosmetic preferences.

Done when the agreed device/language matrix passes, critical navigation/accessibility defects are resolved, and the study team signs off on consent, disclosure, retention and support arrangements. Generated lesson completion and medication self-reports do not prove real-world completion or ingestion.

## 10. Existing tests, dirty files and preparation material

### Current Git state — freshly inspected

```text
## main...origin/main
 M supabase/tests/caregiver_approval.sql
?? design/
?? preparation/
```

This means local HEAD matches the **cached** origin/main tracking ref; no fresh remote fetch was performed. It does not independently prove the current remote or deployed SHA. The SQL diff is 114 insertions and one deletion. No source files were altered for this handover.

### Uncommitted SQL test

The full diff adds assertions-enabled execution, synthetic extra profiles, approved own-profile CRUD, cross-profile denial, unapproved-owner denial, household-context checks, Storage metadata grants/RLS checks, mapped-parent read-only boundaries, converted-anonymous denial and disabled-caregiver denial. It opts into direct Storage metadata deletion only for disposable fixtures and finishes with ROLLBACK.

Important compatibility issue: it exercises the older approval foundation/enforcement contract, including denial of unapproved registration by the old hook. The newer lifecycle migration intentionally permits valid permanent registration into Pending. **Do not assume this historical suite is valid against the latest lifecycle database unchanged.** Reconcile its expectations, fixture setup and legacy-registry behavior with `supabase/tests/administration_caregiver_lifecycle.sql` before running or committing it. Preserve coverage rather than weakening the live system to satisfy an outdated assertion.

Run only as postgres in a disposable compatible Supabase database, with assertions on and required baseline/buckets/migrations installed. On error, explicitly ROLLBACK before continuing. It inserts `storage.objects` metadata, not uploaded bytes; it does not verify Storage HTTP APIs, real Auth JWTs, SMTP or browser behavior. Never run it against Production or broaden permissions because a test baseline is missing.

### Untracked directories

- `design/explore-visuals/`: reference-collection workflow, asset register and reference folders. These are not automatically approved production assets. References may be private/licensed; sanitize, review reuse/privacy and deliberately approve final assets before integration. Keep them out of public serving/build paths. Ignore rules are not access protection.
- `preparation/isolated-test-db/`: metadata reconciliation, migration disposition, SQL extracts and a bootstrap template. Preparation material is not an executable production migration plan. Its disposition references 21 older migrations and deferred enforcement; reconcile it with November CMS/media/lifecycle changes before use. Private definition exports need review before sharing/committing.

Keep these directories intact. Inspect files and ignore rules before choosing what belongs in Git. Avoid `git add .`, `git clean`, destructive restore/reset or blanket migration replay. Prefer a separate reviewed commit for a reconciled test change and selectively approved documentation/assets.

### Test inventory and execution

Current `tests/` contains 32 `.test.mjs` files spanning administration, CMS UI/publication/media, Explore/adaptive/saved/resume, learner experience/reference views, cards/games, chat/history/photos/images, pairing/redemption/origin/logout/PWA, voice/timezone, medication/acknowledgments and Sharp packaging. SQL suites cover corresponding database boundaries, including lifecycle/CMS/media and saved guides.

Historical final administration validation reports **337 Node tests**, TypeScript, ESLint, production build plus Sharp runtime/route-trace verification passing. This was not rerun for the handover. Mock/component/static-contract checks do not substitute for real browser JWT/Storage/email/concurrency checks.

Run from an authorized development checkout after reviewing environment setup:

```sh
node --test tests/*.test.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm run lint
npm run build
git diff --check
```

The build script also runs `scripts/verify-sharp-runtime.mjs`. Use the existing lockfile and installed Next.js documentation. Build/network/font or native-runtime failures need their actual cause recorded; do not report them as product acceptance. Database SQL tests require a separately reconstructed compatible test environment, not a generic empty PostgreSQL instance.

Minimum real-session security matrix: administrator, ordinary approved caregiver and mapped anonymous parent in separate browser sessions; add a second household and blocked caregiver status cases. Check API, direct database and Storage access independently. Exercise races from separate connections; sequential SQL assertions are not concurrency proof.

## 11. Deployment, security and operations constraints

1. **Treat a push to main as a potential Production deployment.** Verify Vercel branch/environment configuration and active SHA. Keep access protection enabled; do not bypass it to simplify testing.
2. **Do not bulk-push migrations.** The migration history extends a prototype with incomplete baseline CREATE TABLE definitions and historical deferred migrations. Reconcile actual installed objects, policies, grants and migration history before each reviewed forward change.
3. Recorded targeted activations include CMS `20261109180000_explore_lesson_cms.sql`, media `20261110180000_explore_cms_media.sql`, and lifecycle `20261110200000_administration_caregiver_lifecycle.sql`. Activation records establish prior execution, not permission to replay. Older `20261009160000_enforce_caregiver_approval.sql` must not be blindly applied just because it appears pending; newer lifecycle restrictive gates must be preserved.
4. Keep public Supabase URL/anonymous key separate from server-only OpenAI, service-role and HMAC secrets. Never expose service credentials to browser bundles, logs, documents or repository commits. Refer to existing secure configuration; do not copy values here.
5. `COMPANION_ACCESS_CODE_HMAC_KEY` is used for pairing and domain-separated Saved Guide signing. Rotation needs an explicit compatibility/reissue plan; do not casually rotate it during handover.
6. Preserve session verification, origin checks, payload limits, private Storage, same-profile checks, restrictive policies and empty-search-path trusted functions. A service-role client bypasses RLS; every use needs independent authorization and narrow operations.
7. Preserve quota behavior: source/docs describe 50 admitted AI submissions per profile per UTC day shared across chat/Explore; transcription has a separate 20/day safeguard. Curated selection avoids generation admission. Verify installed definitions before relying on exact limits. These are request limits, not a monetary spending cap.
8. Keep source/evidence provenance and review dates honest. Static `checkedAt` metadata or a signed guide is not a fresh check of current apps or factual correctness. Do not invent exact button positions or external transaction success.
9. Prefer a compatible application rollback and reviewed forward database correction. Preserve immutable editions, media and Saved Guides; an older build must understand newer media-bearing snapshots. Never drop lifecycle metadata or remove approval gates as routine recovery.
10. Agree retention and erasure procedures before recruitment. Profile deletion alone does not prove deletion of messages, Storage bytes, immutable medication events, saved snapshots, backups or future escalation threads. Test a complete restore and a reviewed erasure path without ad hoc trigger removal/CASCADE.

No monitoring dashboard or comprehensive alerting is established by this review. Add minimal sanitized operational signals: SMTP delivery failures, signup errors, admin mutation conflicts, CMS fallback/outages, AI timeouts/quota denials and future human-message delivery failures. Do not log conversation text, photo bytes or reset links by default.

## 12. Practical sequence for the incoming developer

| Stage | Work and output | Exit gate |
| --- | --- | --- |
| 0 — establish baseline | Record current remote/deployment SHA, safe environment configuration, installed migration inventory and backup/Storage recovery point; preserve dirty files | Baseline and rollback compatibility agreed; no ambiguous production target |
| 1 — close operational gap | Diagnose email logs, configure SMTP/redirects and run lifecycle matrix | Real external registration, Pending visibility, confirmation, approval, blocked states and recovery pass |
| 2 — implement escalation | New reviewed schema/API/UI with exact checkpoint snapshot, durable two-way messages and inbox | Separate-session isolation, persistence, idempotency and mapping/status races pass |
| 3 — add private personalization | Typed allowlisted task context, authorized photo retrieval and documented snapshot/deletion semantics | Correct household data only; global curriculum unchanged; privacy/missing-data tests pass |
| 4 — improve intent routing | Pre-selection Yes/No flow and validated curated-first routing | Ambiguity/cancellation/No paths, curated version choice and AI fallback pass |
| 5 — stabilize study release | Device/language/accessibility review, regression suite, restore/retention verification and release evidence | Release checklist signed off with residual limitations explicitly recorded |

Cross-cutting dependency: use stable lesson/snapshot/checkpoint identifiers in all three product features. Avoid implementing a separate resume model, context format or conversation renderer for each. No duration estimate is asserted; estimate after the baseline and data-model review.

## 13. Release checklist

### Before implementation/release preparation

- [ ] Active Vercel SHA/environment recorded and compared with repository HEAD.
- [ ] Dirty SQL/design/preparation work preserved and assigned a disposition.
- [ ] Test environment reconstructed and reconciled with current lifecycle/CMS/media schema.
- [ ] Private configuration present without copying values into tickets/docs.
- [ ] Database and Storage backups verified; combined restore exercised or explicitly accepted as an unresolved release blocker.

### Functional and security acceptance

- [ ] External SMTP delivery, signup → Pending → confirmation → approval and password recovery pass end to end.
- [ ] Rejection, suspension, reactivation, protected admins and stale revisions pass.
- [ ] Three-role/two-household API, real-JWT database and Storage isolation pass.
- [ ] Parent pairing/chat/photos/voice/logout/re-pair work after lifecycle changes.
- [ ] CMS draft retry/edit/preview/delete and publish/media workflows pass in real sessions.
- [ ] Published immutable versions and historical Saved Guides survive new publication and rollback-reader checks.
- [ ] Escalation two-way persistence, checkpoint context, unread state and retry/race tests pass.
- [ ] Personalization missing/changed/deleted data, sensitive-photo and injection tests pass.
- [ ] Intent Yes/No/cancel paths select curated content correctly; fallback is bounded and qualified.
- [ ] Medication/timezone/self-report regressions pass for any enabled study feature; no unimplemented reminder/monitoring claim remains.

### Quality and release operation

- [ ] Relevant Node tests, TypeScript, lint, build/Sharp and whitespace checks pass at release SHA.
- [ ] Real iPhone/PWA/Android, English/Burmese, large text and screen-reader checks recorded.
- [ ] Resume/new-task/navigation/audio behavior verified on devices.
- [ ] Final lesson safety, source/visual rights and review-date checks complete.
- [ ] Consent, AI disclosure, asynchronous caregiver availability, support, retention and erasure procedure agreed.
- [ ] Reviewed diff excludes secrets, private exports/reference captures and unrelated files.
- [ ] Required migration applied once in the reviewed order; installed grants/policies checked.
- [ ] Authorized release deployed with Vercel protection retained; smoke tests and rollback build recorded.
- [ ] Remaining issues have an owner, severity, reproduction and explicit study/release impact.

## 14. Reading order and decisions to settle

Start with `docs/Administration.md` (including its release follow-up), `docs/Explore_Lesson_CMS.md`, `docs/Explore_CMS_Acceptance.md`, `docs/Explore_Active_Guide_Resume.md`, `docs/Explore_2_0_Saved_Guides.md`, `docs/Universal_Learning_Framework_v2.md`, and `docs/card-library-verification.md`. Use `docs/CARE_COMPANION_MASTER.md` for historical architecture, but resolve contradictions using current source and later activation records.

Then inspect `app/api/companion/explore/route.ts`, `app/api/companion/explore/adaptive/route.ts`, `lib/explore-published.ts`, `lib/explore-curated.ts`, `lib/explore-saved-server.ts`, `lib/explore-session.ts`, `app/api/admin/users/route.ts`, `lib/companion-authorization.ts`, `lib/buildContext.ts` and the lifecycle migration/tests.

Settle these product decisions early: who receives caregiver requests under the actual ownership/household model; expected response availability; whether notifications are required for the study; whether photos require immutable historical versions; how personalized snapshots and conversations are erased; the supported device/language matrix; and which existing medication features are enabled for evaluation. These are unresolved choices, not assumptions that should silently become code.

Handover completion means the successor can reproduce the baseline, distinguish shipped implementation from untested workflows, close the email/lifecycle gap and deliver the four product priorities with concrete acceptance evidence. It does not mean the application is already study-ready.
