# Care Companion — MVP Strategy and Roadmap

Last updated: 2026-10-13. Status: approved product direction; Phase 1 — Technical Stabilization underway.

## Authority and project objective

**Care Companion: Designing a Hybrid Physical-Digital Support System for Older Adults and Their Caregivers** is a Media Design master's thesis project at HfK Bremen. It helps caregivers support older parents living apart through accessible care information, everyday assistance, medication support and contextual AI, while preserving older adults' independence.

This document is the authoritative reference for product scope and development priorities. The decisions below supersede conflicting recommendations in earlier audits. Detailed implementation and security documents remain available; this roadmap does not replace them or authorize deferred enforcement, deployment or database changes.

The immediate objective is to stabilize and complete the substantial existing application for eventual evaluation with **3–5 separate caregiver–parent pairs**. Medication support is one part of the system, not its primary identity.

## Target users and product principles

- Older parents using an installed iOS or Android PWA, with caregiver-assisted setup where needed.
- Adult children and other caregivers managing factual information remotely.
- One caregiver owner and one currently paired parent identity per profile in the existing design; no collaborative caregiver access is promised.
- Functional completeness and reliability precede deeper visual refinement. Basic accessibility applies throughout.
- Important information must be readable without AI generation or available AI quota.
- Preserve existing working functionality; prioritize confirmed defects and bounded improvements.
- Show factual reports, not inferred ingestion, missed doses or interpretations of behaviour.
- Keep privacy, consent, recovery and family access boundaries explicit.
- Physical guides, QR cards and reference materials should support the digital experience.

## Confirmed product decisions

1. **English-first, localization-ready.** English is the primary thesis interface. Myanmar interface localization and advanced language-specific model optimization are deferred. Preserve existing multilingual AI behaviour where possible and avoid making future localization unnecessarily difficult.
2. **No built-in caregiver–parent messaging.** Families continue using their established messaging and calling channels. Direct messaging is neither an MVP requirement nor a pilot blocker.
3. **Preserve and improve existing AI.** Priorities are reliable text, accurate caregiver context, vision, transcription, persistence, safety and recovery. Advanced model/provider routing is deferred; future model selection should remain feasible.
4. **Preserve medication functionality.** Keep schedules, versions, reports, corrections and caregiver history. Taken, Not yet and I'm not sure are self-reports; Not confirmed means no report, not Missed or verified intake.
5. **Defer automatic reminders.** The iPhone Web Push capability test passed on Vercel Preview only. No automatic scheduler exists. Do not merge the test branch into Production without explicit approval.
6. **Prioritize direct parent information access.** Personal details, allergies, emergency contacts, home information and practical instructions should be authorized database-backed views reusing existing caregiver data.
7. **One cross-platform PWA.** Support iOS and Android, not a separate native Android app. A brief early Android smoke test is acceptable; comprehensive testing follows UI/UX refinement.

## Current implemented functionality

The following is based on the repository, supplemented by explicitly identified project-owner reports. Code presence is not proof of every live environment or device behaviour.

| Area | Implemented | Remaining boundary |
| --- | --- | --- |
| Caregiver access | Registration, email/password login, logout, SSR sessions and application approval checks | Manual eligibility/recovery; approval RLS/Storage enforcement and Auth hook activation remain deferred |
| Profiles | Caregiver editing of personal details and timezone; navigation among up to two profiles | Two-profile limit is interface-level; one caregiver owner per profile |
| Parent access | Random QR/link identifier plus PIN; anonymous identity, atomic mapping, release, PIN change and revocation | One current parent mapping; installation/session loss may require assisted recovery |
| PWA | Parent manifest, icons, standalone launch and authorized session/profile resolution | Sessions are origin-specific; installation and recovery need device testing |
| Care information | Caregiver-managed health/allergies, emergency and healthcare contacts, home/services notes and private reference photos | Direct parent information screens are planned, not implemented |
| AI chat | OpenAI Responses API with gpt-4.1, vision, conditional web search, caregiver context, fresh parent-local clock, continuous history and pagination | Search intent detection is English-keyword based; structured medication reports are not AI context |
| Chat feedback | Immediate parent message display, replying indicator, duplicate-submit guard, uncertain-result conversation check | No durable request ID linking uncertain chat drafts to saved exchanges; drafts/photos are retained for the current visit |
| Voice and images | MediaRecorder transcription with gpt-4o-mini-transcribe; image preparation; persistent caregiver reference-photo associations | User-uploaded chat images are not durable history attachments; no speech output |
| Usage limits | Database admission limits of 50 AI requests and 20 transcription requests per profile per UTC day | Failures consume admission; request limits are not financial caps |
| Medications | Versioned daily/weekday dose schedules, multiple dose slots, next-local-day changes, timezone snapshots, bounded on-demand occurrences and DST review | No reminders, jobs or delivery infrastructure |
| Medication history | Parent Taken/Not yet/I'm not sure reports and corrections; append-only events, idempotency and revision checks; caregiver read-only history | 90-day selection window is not deletion; missing report is Not confirmed |
| Web Push test | Minimal non-caching worker, gesture-based permission, signed temporary export and local sender on test/iphone-web-push | Preview-only capability test, not Production reminder functionality |

Project owner reports successful Production use of deployed core pairing/chat/PWA and medication features. The 2026-10-13 iPhone push result was specifically **Vercel Preview**, including background receipt and notification-click navigation. It does not establish guaranteed delivery, long-term persistence or Production push verification.

The previous audit ran 119 Node tests successfully. Most tests use mocked dependencies; they do not establish live RLS, Storage, concurrent database behaviour or cross-platform usability. No new SQL or live checks were run for this documentation task.

## Seven development phases

| Phase | Scope | Completion evidence |
| --- | --- | --- |
| **1. Technical stabilization — current** | Reliability, authorization, mapping/session recovery, integrity, synchronization, AI request handling and privacy | Confirmed defects corrected with focused tests; high-risk assumptions verified or explicitly constrained |
| **2. Information accessibility** | Direct parent personal/allergy/emergency/home/practical-information views | Authorized current records readable without an AI request; empty, loading and error states work |
| **3. Functional refinement** | Medication consistency, AI context accuracy, images, voice, persistence and existing caregiver workflows | Existing functions cooperate reliably without expanding product scope |
| **4. UI/UX refinement** | Information architecture, navigation, identity, typography, accessibility, onboarding and physical aids | Evidence-based coherent journeys; readable controls and reassuring recovery |
| **5. Cross-platform verification** | Actual iOS and Android installation, pairing, sessions, chat, voice, photos, medications and errors | Device matrix and repeatable scenarios pass on study devices |
| **6. Small pilot** | 3–5 distinct families; consent, retention, withdrawal, isolation and structured feedback | Readiness checklist met; issues recorded without unnecessary sensitive data |
| **7. Final improvements** | Address pilot findings and prepare thesis prototype/demonstration | Prioritized issues resolved or documented; final limitations are clear |

Phase gates are priorities, not an excuse to defer essential accessibility or privacy. Small bounded work may overlap where dependencies justify it. Do not introduce automatic reminders during these phases without a new decision.

## Phase 1 findings: defects versus risks

### Confirmed defects or inconsistencies

- **Quota rejection recovery — fixed in this change.** The chat API returns daily_ai_limit before model execution and persistence. The parent client now removes the rejected optimistic bubble, restores the text and selected photo to the composer, and explicitly explains that the message was not sent. Genuine timeouts and unrecognized failures still use Check conversation. Drafts/photos remain temporary for the current visit.
- **Technical documentation contains stale status claims.** CARE_COMPANION_MASTER.md retains older statements that PWA/medications/deployment are absent alongside later updates. It remains valuable for implementation details, but is not authoritative for current product scope. Reconcile later; only this roadmap is edited now.

### Reliability risks requiring verification

- Chat drafts and selected images can be lost on reload during uncertain delivery; saved history cannot identify the pending request conclusively. Do not claim automated exact reconciliation exists.
- Caregiver medication notes and structured schedules can disagree. The AI reads free-text medication context, not current structured schedules or reports. This is a source-consistency risk, not a demonstrated harmful answer.
- Context replays up to 100 messages and broad profile information. Row/character limits do not provide a strict token budget, minimum necessary disclosure or financial cap.
- Parent information updates are fetched on subsequent requests, not universally synchronized live across open screens.
- Multi-request reference-photo replacement/deletion can leave inconsistent metadata or orphaned objects after interruption; historical associations do not freeze photo bytes.
- Expired/invalid cookies, PWA reinstall and device replacement require assisted recovery testing. Do not silently remap devices or extend tokens.
- Server audio validation does not independently prove that every upload is at most 60 seconds merely because the client timer is bounded.

### Security and data-isolation concerns

- Production and Preview share Supabase, including parent mappings and privileged server access. Separate synthetic testing infrastructure is a pre-participant requirement; origin separation alone does not isolate database mutations.
- Application authorization verifies identity, caregiver ownership or current parent mapping. Medication RPCs independently recheck authorization and concurrency. These are strong foundations, not proof of current live policy parity.
- Approval foundation/application checks are deployed; broader approval RLS/Storage enforcement and the enrollment hook remain deferred. Do not activate them as a side effect of stabilization.
- Verify family isolation through APIs, direct authenticated database requests and Storage; test forged profile/occurrence identifiers and revoked mappings. A shared project is not itself proof of a cross-family vulnerability.
- AI chat is visible to the owning caregiver. Broad external AI context and default Responses storage need an explicit retention/consent decision. Disabling storage requires preserving reference-photo tool context without relying on a stored previous response.
- Medication record immutability and restrictive foreign keys require a deliberate administrator-controlled withdrawal procedure. Profile deletion is not a complete data-deletion plan.
- A complete reproducible database baseline, migration-history reconciliation and restore exercise remain outstanding. Local tests cannot prove backup recoverability.

## Prioritized Phase 1 stabilization backlog

Severity reflects impact, not a claim that every risk is an observed bug. No item below authorizes implementation or infrastructure changes.

| ID / task | Severity and rationale | Complexity / dependencies | Migration | Acceptance criteria |
| --- | --- | --- | --- | --- |
| **S1. Isolate non-production testing** | High; test actions must not change participant mappings or records | Medium–Large; schema inventory, separate test project/configuration approval | No new Production migration expected; test baseline setup required | Synthetic environment recreated; Preview cannot access Production data/credentials; existing Production untouched |
| **S2. Verify authorization boundaries** | High; prevent another family's access and revoked-parent writes | Medium; S1, current grant/RLS inventory | Only if a confirmed defect requires one | Two-family API/database/Storage denial matrix passes; parent-only acknowledgments; unapproved-account behaviour recorded without enabling deferred enforcement |
| **S3. Define privacy, withdrawal and restore** | High before real-data collection; immutable records and AI disclosure need explicit procedures | Medium–Large; study requirements, schema/backup inventory | To be determined by reviewed deletion design | Synthetic withdrawal and restore rehearsed; consent covers caregiver visibility/provider processing; retention defined |
| **S4. Fix confirmed quota rejection feedback** | Medium; misleading uncertainty complicates recovery after known rejection | Small; existing parent pending-send state and quota tests | No | daily_ai_limit shows definite not-sent status, preserves text/photo for recovery, performs no automatic resend/history check; genuine timeouts remain uncertain |
| **S5. Verify session/device recovery** | High if failures prevent access; do not mask invalid sessions by remapping | Medium; dummy devices/profiles, approved test environment | No expected | Logout, revoke, Change PIN, expiration, reinstall and replacement behave predictably without affecting another parent |
| **S6. Clarify medication context sources** | High potential safety impact; notes and schedules are independent | Small–Medium; agree authoritative presentation and AI boundaries | No expected | Contradictory notes/schedules cannot be represented as one authoritative regimen; AI does not invent dosing or intake |
| **S7. Exercise mutation concurrency/integrity** | High potential incorrect/lost records | Medium; S1, disposable SQL tests | Only if defects found | Duplicate request, revision conflict, edit/timezone race, DST gap/overlap and historical uniqueness tests pass |
| **S8. Bound AI disclosure, costs and failures** | Medium–High; large replay/context and provider storage are unresolved | Medium; retention decision, current photo-tool protocol | No expected | Context/token budget established; privacy-safe diagnostics; tool rounds and timeouts remain bounded; no double persistence |
| **S9. Verify uncertain sends and photo recovery** | Medium; interruption can lose temporary drafts or break references | Medium; safe network-failure scenarios, existing chat/photo tests | No initially; durable request correlation requires separate design | No automatic resend on uncertainty; retained text and temporary-image limitations explained; interrupted photo operations have defined cleanup/recovery |
| **S10. Verify data freshness and audio bounds** | Medium; stale screens or oversized-duration uploads need assessment | Small–Medium; existing fetch/UI and audio pipeline | No expected | Refresh/reconnect gets latest authorized information; upload limits and duration enforcement/limitations verified |
| **S11. Reconcile technical status documentation** | Low; contradictory status can lead to unsafe assumptions | Small; reviewed releases and deployment evidence | No | Technical status distinguishes Production, Preview, planned work and deferred enforcement consistently |

### First approved implementation task

**S4: Fix the parent daily-quota rejection state — implemented.** This bounded fix preserves text/photo, identifies the rejected message as not sent and leaves genuine timeouts on the existing uncertain-result path. Focused regression tests cover the explicit quota rejection and an unrecognized 429, alongside existing network/timeout tests. No quota, database, authentication, pairing or provider changes are included.

High-risk verification/environment work should be planned alongside this small fix; priority here does not waive the pre-pilot isolation and privacy gates. Other Phase 1 implementation and infrastructure changes require separate review; this approval is limited to the roadmap and S4.

## Deferred caregiver approval SQL test review

The uncommitted supabase/tests/caregiver_approval.sql is a disposable transaction/rollback regression suite for the approval foundation and postponed enforcement, not runtime application code.

Its additions enable assertions explicitly; document postgres/disposable-only prerequisites; add synthetic unapproved/temporary profiles, home data and Storage metadata; check approved CRUD and cross-profile denial; check unapproved and disabled caregiver reads/writes; preserve mapped anonymous-parent read-only access; verify converted anonymous identities lose approval eligibility; assert Storage UPDATE denial and final fixture preservation. It opts into Storage direct-SQL deletion only locally for synthetic metadata. It does not upload actual bytes or exercise Storage HTTP behaviour.

The script is structurally complete (DO block and ROLLBACK present) and useful as expanded enforcement coverage, but **not execution-verified**. It requires the deferred enforcement migration, existing baseline/grants and the test bucket. It is not suitable for the current shared Production database or as an all-tests deployment gate before enforcement. It also does not substitute for two-approved-family or live API tests.

Recommendation: **preserve unchanged and uncommitted** for a separately approved enforcement review. Validate in a disposable compatible Supabase environment before deciding whether to complete or commit it. Do not revert useful coverage merely because enforcement is deferred; do not enable enforcement to make this test pass. No immediate application security effect arises from an unexecuted test file, but running it against the wrong environment would be unsafe.

## Deferred features

- Myanmar interface localization and advanced language-specific model optimization.
- Advanced multi-model/provider routing and agent frameworks.
- Automatic medication scheduling/delivery, follow-ups, push deployment and notification infrastructure.
- Native Android app, offline chat/health caching and speech output.
- Collaborative multiple-caregiver ownership and multi-device parent mappings.
- Sophisticated routines, appointments, monitoring, inferred wellbeing or intake, and automatic alerts.

Built-in family messaging is outside the agreed MVP scope, not a planned missing requirement. Existing family communication channels remain appropriate.

## Pilot-readiness requirements

- [ ] Isolated synthetic testing and verified unrelated-family access boundaries.
- [ ] Clear caregiver eligibility, parent pairing and assisted recovery procedures.
- [ ] Direct parent information screens complete and independent of AI quotas.
- [ ] Existing medication/report semantics and historical records preserved.
- [ ] Accurate AI context, safe uncertainty behaviour and bounded requests.
- [ ] Actual iOS and Android device matrix passes after refinement, including permissions, keyboard, network interruption and enlarged text.
- [ ] Consent covers caregiver conversation visibility and external processing; retention, withdrawal and restoration procedures established.
- [ ] Standard automated tests, TypeScript, lint, build and diff checks pass for the evaluated release.
- [ ] Test-only push exports and Preview credentials/features are not inadvertently promoted.
- [ ] Structured pseudonymous feedback captures task, device, issue, severity and outcome without copying unnecessary sensitive data.
- [ ] Accessible printed setup/recovery aids and human support are available.

## Development status and decision log

Current phase: **Phase 1 — Technical Stabilization underway**. Product direction and S4 are approved. S4 is implemented with regression coverage; the roadmap and fix are authorized for commit/push to test/iphone-web-push for Preview. No merge to main, Production deployment, database/settings changes or broader stabilization work is authorized. Next planning priority: isolated test-environment preparation (S1), subject to separate approval.

| Date | Decision/evidence |
| --- | --- |
| 2026-10-13 | Project owner confirmed iPhone Web Push capability on Vercel Preview only; automatic reminders absent. Capability documentation/sender fix recorded in b7237cefdd8e8fcfe562251f737fb424c3d97dcb on test/iphone-web-push. |
| 2026-10-13 | Updated strategy adopts English-first localization-ready scope, excludes built-in family messaging and defers advanced routing/reminders. |
| 2026-10-13 | Seven-phase roadmap established; direct parent information access prioritized; comprehensive Android verification follows refinement. |
| 2026-10-13 | Phase 1 backlog and deferred SQL review documented. Product direction and S4 subsequently approved; Phase 1 underway. Roadmap and quota fix approved for Preview-branch commit/push only. |

## Detailed references

- [Existing technical master](CARE_COMPANION_MASTER.md)
- [Caregiver approval and deferred enforcement](Caregiver_Approval.md)
- [Preview Web Push capability test](Web_Push_Capability_Test.md)

Future approved product decisions should update this roadmap and its decision log, while preserving detailed technical evidence in the relevant implementation documents.
