# Care Companion — Roadmap

Learning roadmap updated 29 November 2026. The older delivery stages below retain their original numbering. See `docs/Care_Companion_Developer_Handover.md` and `docs/TAKEOVER_REVIEW.md` for that stage history.

## Learning platform phases

| Phase | Scope | Status |
|---|---|---|
| 1–3 | Approved learning content, household recommendations, and the public learning platform | Deployed under protection |
| 4 | Manual caregiver course authoring and adaptation into private drafts | Deployed under protection at `fe44656ce4fc67a122db05bbc24962285a0da847`; live verification remains open |
| 5 | Private Household Publishing | Planning; caregiver-reviewed private editions and explicit household access |
| 6 | AI-assisted Course Creation | Planned; uses the caregiver draft format and editor |
| 7 | Public submission, review, and publication | Planned |

The foundations already exist: caregiver dashboard, parent QR/PIN pairing, Companion chat, adaptive Explore lessons, Saved Guides, lesson CMS and caregiver User Management. **Don't rebuild them.** Each stage below ends with a written record in `docs/acceptance/`.

## Ways of working

1. **One branch per piece of work**, PR to `main`. A push or merge to `main` deploys **Production** on Vercel, so merge only with the project owner's explicit OK. Test on the PR's Vercel Preview first.
2. **Before every commit:** `node --test tests/*.test.mjs` · `node node_modules/typescript/bin/tsc --noEmit --incremental false` · `npm run lint` · `npm run build` · `git diff --check`.
3. **Read `node_modules/next/dist/docs/`** before writing Next.js code (Next 16 differs from older versions).
4. **Database:** new forward migration files only; never replay old ones or bulk-push. Apply one file at a time after a fresh backup and owner approval, and record it.
5. **Testing on the shared live database (current decision):** test accounts use plus-addresses (e.g. `yourname+cc-t1@gmail.com`); test data is named `TEST – …`; never touch the two protected administrators or real parent profiles; reject or suspend test accounts afterwards and list them in the acceptance record.
6. Never commit secrets, private exports, reset links or participant data.

## Stages

| # | Stage | Status | Exit gate |
|---|---|---|---|
| 0 | Baseline | **In progress** (DB access via Session pooler works; Vercel SHA `6592abb` live; backup location + Auth settings snapshot still open) | We know what's deployed, what's in the database and where the backup is |
| 1 | Email, passwords & account lifecycle | **In progress** — forgot/change password **deployed 14 Nov** (`6592abb`); custom SMTP + lifecycle matrix pending | Real emails delivered; signup → confirm → approve, forgot/change password and blocked states all pass end to end |
| 1.5 | Engineering foundation & hardening (from `docs/TAKEOVER_REVIEW.md`) | **In progress** — P0 fixes **deployed 14 Nov**; CI, formatter, README/.env.example, logging pending | P0 privacy/cost/security fixes shipped; CI gate on every PR; formatter, README/.env.example, logging in place |
| 2 | Parent → caregiver help messages | **Deployed 16 Nov** (Release 2, `efcfebe`); localhost accepted; real-iPhone tests + Burmese review pending | Durable two-way messages with exact lesson checkpoint context, isolated per household |
| 3 | Personalized Explore | Not started | Lessons use only the right household's authorized data; global lessons stay free of personal data |
| 4 | Yes/No intent question before lesson selection | Not started | Ambiguous requests are clarified first; curated lessons chosen before AI fallback |
| 5 | Study release | Not started | Device/language/accessibility matrix passes; backup/restore and retention agreed |

### Stage 0 — Baseline
Run the full local check suite; record the live Vercel deployment SHA; take a read-only inventory of the live database (migrations, tables, functions, policies); confirm where the database and Storage backups are; snapshot the Supabase Auth settings; get the other developer's uncommitted `design/`, `preparation/` and `supabase/tests/caregiver_approval.sql` work committed or shared. Record: `docs/acceptance/Stage0_Baseline.md`.

### Stage 1 — Email, passwords & account lifecycle
- **Email delivery (dashboard):** choose an SMTP provider, verify a sender domain, configure Supabase custom SMTP, Site URL and redirect allow-list, and set `ADMIN_PASSWORD_RESET_ORIGIN` in Vercel.
- **Code (done, branch `stage1/auth-passwords`):** "Forgot password?" on the login page → `/auth/forgot-password` → `POST /api/auth/password-recovery` (generic answer, no account discovery, trusted redirect only); "Change password" in dashboard Account settings and on the blocked-access screen; `/auth/link-invalid` explanation page for expired, reused or cross-browser email links.
- **Live acceptance:** the lifecycle matrix in the handover §5. Record: `docs/acceptance/Stage1_Lifecycle_Acceptance.md`.

### Stage 1.5 — Engineering foundation & hardening (`docs/TAKEOVER_REVIEW.md`)
- **P0 hotfixes (small PRs):** same-origin + size checks on chat and companion-access; global security headers; chat message/history caps and per-caregiver/global AI limits; chat `store:false`. Owner sets an OpenAI budget alert.
- **Foundation:** CI (tests, tsc, lint, build) + branch protection; Prettier one-time reformat (coordinate with the other developer); real README + `.env.example`; redacted logging + Sentry + `/api/health`; docs index/archive.
- **Shared code:** `lib/http`, `lib/auth`, `lib/openai`, shared test helpers — routes migrate as they're touched.
- **Needs live DB (Session pooler):** anon/public grants audit, bucket settings, schema baseline for a local Supabase.

### Stage 2 — Parent → caregiver help messages (handover §6)
At a lesson checkpoint the parent asks their caregiver for help; the caregiver sees the exact lesson/checkpoint and replies later; the parent reads the reply after reopening. Text only at first, in-app inbox with unread state, no push required.
**Decide first:** who receives requests (owning caregiver only, or household members?); response-time expectations shown to parents; are notifications needed for the study?

### Stage 3 — Personalized Explore (handover §7)
Use caregiver-entered facts (Wi-Fi network name, provider/help contact, device notes) and saved Reference Photos inside digital lessons, through a narrow server-side context builder.
**Decide first:** do photos need immutable historical versions?; how are personalized saved guides erased?

### Stage 4 — Yes/No intent question (handover §8)
Task → one short Yes/No intent question → confirmed intent → curated lesson (published, then built-in) → AI fallback only if nothing fits → existing checkpoints. "No" narrows the question; "Something else" is the escape.

### Stage 5 — Study release (handover §9, §13)
Real iPhone/PWA/Android, English/Burmese, 200% text, screen reader; backup **and** restore exercised; consent, AI disclosure, retention and erasure agreed; release checklist signed off.

## Release log

### 14 November 2026 — Release 1 (PR #1, merge commit `6592abb`, deployed to Production)
- **Shipped:** P0 security/privacy/cost fixes (chat `store:false`, message/history caps, same-origin + size checks on chat and PIN routes, global security headers); forgot/change password + invalid-link page; admin dashboard redesign; admin Settings (features, notice, AI models, usage limits, editable persona with locked safety rules, version history).
- **Database:** `20261114120000_app_settings.sql` and `20261114130000_configurable_usage_limits.sql` applied and verified before the deploy (`docs/Admin_Settings.md`).
- **Verified after deploy:** Vercel "Deployment has completed"; owner tested chat on the live data — normal reply and a Reference Photo question (exercises the new local tool-round replay) both worked.
- **How deploys work now:** the original developer's Vercel team owns the project; Vercel deploys only commits by team members. Claude prepares a release branch + PR; the original developer merges with **"Create a merge commit"**. "Deploy failed" emails for Claude's branches are expected (blocked previews).
- **Open after release:** custom SMTP (emails still rate-limited); Vercel access for the owner (transfer or Shareable Link — the site is behind Vercel Authentication); remaining Stage 1.5 items.

### 16 November 2026 — Release 2 (PR #2, merge commit `efcfebe`, deployed to Production)
- **Shipped:** Stage 2 "Ask my caregiver" — parent help requests from a lesson step with frozen context, "Messages from my caregiver", caregiver Help requests tab + badge, optional Web Push both ways (no personal text on lock screens); admin switches `caregiverHelp`, `pushNotifications`; accessibility pass.
- **Database:** `20261116120000_caregiver_help.sql` and `20261116150000_push_subscriptions.sql` applied and verified before the deploy (`docs/Stage2_Caregiver_Help.md`).
- **Note:** both switches were already **on** in the shared settings (version 4, saved during localhost testing), so the feature went live for everyone on deploy.
- **Open:** VAPID keys in Vercel (confirm via the caregiver notification button), real-iPhone acceptance (`docs/acceptance/Stage2_Help_Messages.md` rows 7–12), Burmese review.

### 16 November 2026 — Usability review
Phone/tablet/desktop walkthrough as an older adult and a caregiver: 6 high, 8 medium, 9 low findings — `docs/UX_Review_2026-11-16.md` (report with screenshots linked there). Suggested next: fix H1–H6 as a small "UX polish" release before the study.

### 17 November 2026 — Speed pass and screen states (branch `perf/speed-and-states`, not yet released)
- **Measurements and timing:** routes now report `Server-Timing`; before/after numbers are recorded.
- **Images and caching:** lesson photos are cached WebP images; browser caching for static files; uploads are shrunk in the browser.
- **Speed:** local sign-in token checks; help pages cached; the administrator's AI timeouts are respected; lesson generation shows honest progress.
- **A shared state kit for every screen:**
  - empty, skeleton, error (whose fault and how to fix), offline, slow, no result (typo fix), permission help, saved drafts / return path, inline field errors, success
  - calm motion that honours "reduce motion"
- **Fixes:** sharp packaging for the lesson-photo route.

Record: `docs/acceptance/Performance_and_States_2026-11.md` (owner decided: keep lossless Maps pictures and original-size vision input; Vercel region to be checked by the Vercel owner, free plan only).

### 17 November 2026 — Caregiver photo settings (branch `feature/photo-sharing`, not yet released)
Caregivers can now:
- Share a reference photo with both of their people (linked copies, kept in sync).
- Turn photos off for one person's lessons.

Migration H was applied. Verified in the browser with a dedicated test caregiver. Acceptance record: `docs/acceptance/Stage3_Lesson_Photos.md`.

### 16 November 2026 — Lesson photos (branch `feature/lesson-photos`, not yet released)
A caregiver's reference photos ("Use in lessons", on by default) now appear in matching Explore lesson steps, above the lesson's own image. Matching is by keywords and synonyms, with no AI. Lesson authors can add optional `photoKeywords` per step in the CMS or JSON. The admin switch is **Explore lessons: caregiver photos**. Migration G was applied, and settings version 5 turns the switch on. Acceptance record: `docs/acceptance/Stage3_Lesson_Photos.md`.

### 16 November 2026 — AI behaviour & knowledge controls (branch `feature/ai-behavior`, not yet released)
Admin → Settings → **AI behaviour** for Companion chat and Explore AI Help: persona, extra guidance, style, topics, knowledge sources, editable core rules (owner decision) and a **Try it** preview on a fictional learner. Migration F applied. Verified live: a blocked topic returned the admin's configured reply. Details: `docs/Admin_Settings.md`.

**Owner decisions, 16 November 2026 (first-impression and access):**
- **Remove the Vercel login gate on Production.** Today people need a Vercel account before they reach our sign-up. This is a Vercel dashboard switch (Deployment Protection) that the team owner flips; no code. **Prerequisite:** custom SMTP (Stage 1). Supabase's built-in email sends only a few messages per hour, so sign-up confirmations and password resets would fail.
- **Caregiver sign-in stays email + password**, our app only.
- **Keep admin approval** for new caregivers. Show a clear "waiting for approval" message and email them when approved.
- **Reference-photo settings for caregivers (up to two people each):**
  - Share one photo with both people (Father / Mother / Both), so the same photo isn't uploaded twice.
  - A per-person switch for "show my photos in this person's lessons".

### 20 November 2026 — "Warm & calm" redesign (branch `redesign/warm-calm`, not yet released)
- **One design system for the whole app:**
  - warm cream and deep teal
  - Atkinson Hyperlegible Next, with Noto Sans Myanmar for Burmese
  - an SVG icon set (no emoji)
  - calm motion that turns off under "reduce motion"

  Source of truth: `design-system/care-companion/MASTER.md`.
- **New layouts:**
  - sign-in pages
  - caregiver dashboard (people rail, icon tabs; "Open Companion" removed on owner request)
  - parent home (four tinted tiles, Ask pill)
  - Explore, games, messages, medications
  - administration
- **Fixes:**
  - auth pages were unreadable under a dark system setting
  - caregiver chat had no focus ring
  - Enter sent half-composed text
  - small targets and 12px text
  - unused fonts were downloaded
- **Parent words unchanged:** the Burmese review is unaffected. The Stage 2 iPhone acceptance should be re-run on the new look.

Record: `docs/acceptance/Redesign_Warm_Calm.md`.

### 14 December 2026 — Release 13: AI lesson scope and safety are editable prompts; any app under any category (LIVE: PR #15 merged as 3e36907, Vercel Production success; migration applied 14 Dec 2026)
- **Owner decisions (14 Dec 2026):** what caregivers may create with AI is controlled only by instruction prompts in Settings, and the safety rules are editable too. Design: `docs/superpowers/specs/2026-12-14-lesson-prompt-settings-design.md`.
- **Admin:** Settings → AI lesson creation now has **Lesson scope instructions** (pre-filled with the original "digital skills only, no cooking or gardening" text) and **Lesson safety rules** (pre-filled; always placed last, with a warning). They replace "Also allowed topics", "Blocked topics" and "Message for a blocked topic". Daily limits and category switches unchanged.
- **Caregivers:** the category is only a label. The app-name check is gone, so "order food from Uber Eats" under Food ordering (refused with "Choose the category that matches the app you want to teach.") now works, and the AI no longer refuses a request for fitting another category.
- **Still code, not prompt:** the secret/contact/link filter on AI lesson text, the publish-time "try again" check on order lessons, server-added payment safeguards, daily-limit admission and category switches.
- **Database:** `supabase/migrations/20261214130000_lesson_prompt_settings.sql` (settings validator only; Release 12 shape stays valid). **Applied live 14 Dec 2026** (owner-approved; SHA-256 and checks in `docs/Admin_Settings.md`).

### 14 December 2026 — Release 12: admins tune AI lesson creation (LIVE: PR #14 merged as d9f8539, Vercel Production success; migration applied 14 Dec 2026)
- **Owner decision (14 Dec 2026):** admins (owner and co-worker) can loosen or restrict caregivers' Create with AI without a developer. Design: `docs/superpowers/specs/2026-12-14-ai-lesson-settings-design.md`.
- **Admin:** Settings → **AI lesson creation**: daily drafts per caregiver (8; 0 = off) and for the whole app (100), categories AI may draft, also allowed topics (e.g. "How to use Slow Tech"), blocked topics and the blocked-topic message. Saved with History/Restore. The `EXPLORE_AUTHORING_DAILY_*` environment variables are no longer read.
- **Caregivers:** a switched-off category disappears from Create with AI (writing by hand still works); with AI off, the page says an administrator turned it off.
- **Database:** `supabase/migrations/20261214120000_ai_lesson_settings.sql` (settings validator only). **Applied live 14 Dec 2026** (owner-approved; SHA-256 and checks in `docs/Admin_Settings.md`). Merge after Release 11 (PR #13).
- **Clearer AI and publishing errors (also in Release 12; missed the Release 11 merge):** when the AI declines a lesson topic, caregivers now see its own reason instead of "AI could not produce a complete, reliable draft…"; AI drafts are no longer thrown away for teaching words like "type your PIN" (only real secret values, contacts and links are blocked; the check on what caregivers type is unchanged); an order/booking/payment lesson that tells the learner to "try again" or "retry" now names those checkpoints and how to reword them (it was "Lesson failed existing instructional or consequential-action safeguards", which blocked a caregiver's Uber Eats lesson).

### 13 December 2026 — Release 11: caregivers can make their own lessons public, new home page copy, new logo (LIVE: PR #13 merged as ba4d6e1, Vercel Production success; migration applied 14 Dec 2026)
- **Owner decisions (13 Dec 2026):** caregivers publish their own published-course edition to the public catalogue **directly, without admin review**; the public card and page show **"By {caregiver display name}"** (Burmese "{name} ရေးသားသည်"). Design: `docs/superpowers/specs/2026-12-13-caregiver-public-lessons-design.md`.
- **Caregiver:** My courses → a published course → "Public lesson": **Make public** (latest edition), **Withdraw from public**, **Open public lesson**. Warning shown before: "If you make it public, anyone with the link can see this lesson and its pictures, with your name." Making a newer edition public replaces the older one; one public edition per course.
- **Public:** caregiver lessons appear in Public lessons (after admin lessons, newest first) at `/learn/{en|my}/{course id}` with the QR button and their pictures. "Make a copy" and household share are hidden on them (they only work with admin editions). A caregiver lesson leaves the catalogue by itself when its edition is archived or its 90-day review date passes.
- **Admin:** Administration → Explore lessons → "Caregiver public lessons": list with **Withdraw**.
- **Database:** new `supabase/migrations/20261213120000_explore_caregiver_public.sql` (table `explore_caregiver_public_editions`, RPCs `set_caregiver_public_edition` (service role) and `withdraw_caregiver_public_edition` (admins)). Tested in a disposable Postgres (`supabase/tests/explore_caregiver_public.sql`). **Applied live 14 Dec 2026** (owner-approved; SHA-256 and checks in `docs/Private_Household_Publishing.md`).
- **Also in this release:** Safari "Try this" sheet covers the whole window and the page behind it no longer scrolls; "slow tech" wordmark and snail logo replace the old logo and name (32px tall), snail favicon and Home Screen icons; new home page copy ("Learning together, at our own pace.", "Explore lessons", "What could you teach someone?", "Technology moves fast. We don't all have to.").

### 9 December 2026 — Release 10: "Create with AI" keeps good drafts, why "Share" is missing, Safari scrolling, Public lessons first (live: PR #12 merged as `f70b7df`, Vercel success)
- **Bug:** about 1 in 3 AI lessons failed with "AI could not produce a complete, reliable draft" (HTTP 422). A safety rule rejected the whole draft when any step named an exact button in quotes, a menu path (› or →) or a screen position without a matching help page, and the AI writes that way often.
- **Fix (owner decision: keep, mark for review):** the draft is kept. The editor's "Started with AI" notice names those checkpoints and asks the caregiver to check the button and menu names on their family member's phone. The caregiver already reviews every step before publishing.
- **Published course, "Share" missing on some editions:** a household member can only receive an edition in their Slow Tech's language (enforced in the app and the database). When a course was revised into another language (e.g. editions 1–2 English, 3–4 Burmese) and the person's primary language was unset (= English), the Share button disappeared on the newer editions without a word. Now each person shows why and how to fix it: set their primary language in My people. Owner decision: sharing across languages (Burmese lesson inside an English app) is a later release; it needs a live-database migration.
- **Parent app, Safari on a laptop: the page jumped back while scrolling (every screen).** The iPhone keyboard spacer listened to visual-viewport scroll events; on a laptop Safari's scroll bounce moved the visual viewport, so the spacer changed the page height mid-scroll. It now runs only on touch screens and only for keyboard-sized gaps. Not reproducible headless (no trackpad bounce): **owner to confirm in Safari after deploy.**
- **Home page (`/`):** Public lessons now come before Lesson ideas.
- **No database migration, no settings change.**

### 7 December 2026 — Release 9: product renamed to Slow Tech + QR code for every public lesson (live: PR #11 merged as `e5fecab`)
- **The product is now called "Slow Tech"** everywhere people see it: header logo text, page titles, Home Screen app names (parent + caregiver), notifications, messages (English and Burmese), admin pages and the QR cards. Owner decisions (7 Dec 2026): "Companion" stays the name of the older adult's app inside Slow Tech ("Companion access"); **the AI keeps its own name, Care Companion** (persona, "Care Companion is replying…", its daily-limit message); `/companion` web addresses, code names and docs unchanged. Phones that already added the app to their Home Screen keep the old name until it is re-added.
- **Every public lesson page (`/learn/en|my/<lesson>`) has a "QR code" button** next to "Copy lesson link" (Burmese labels on Burmese lessons). It shows the lesson's QR large on screen and downloads a print-ready **QR card (PNG)**: Care Companion, lesson title, QR, "Scan to open this lesson", slow-tech.net. The QR holds the same link as "Copy lesson link". Owner decision: anyone can get it; the lesson is already public.
- **Fix:** bottom sheets on portal pages were trapped inside the page (the entry animation kept a transform, and the 8px-grid width rule shrank the sheet's backdrop). Now they cover the screen.
- **No database migration, no settings change.** New Burmese strings are in `docs/Stage2_Burmese_Review.md`. At release time there were no public lessons yet: approve lessons as public in Admin → Explore for them to appear (and get a QR).

### 7 December 2026 — Release 8: slow-tech.net is the one address (live: PR #10 merged as `5329642`, Vercel success; old address 308 → slow-tech.net verified)
- **Production links and QR codes now use `https://slow-tech.net`** (companion access link + its QR). Preview deployments and localhost keep their own address.
- **The old `dr-kmt-s-personal-assistant.vercel.app` address permanently redirects (308) to slow-tech.net**, same path and query. Owner decision: nothing shared and no pilot yet, so only TEST parents need to re-scan and re-enter their PIN.
- **Dashboard settings to change (outside the code):** Supabase → Authentication → URL Configuration: Site URL `https://slow-tech.net`, add `https://slow-tech.net/**` to Redirect URLs; Vercel → Production env `ADMIN_PASSWORD_RESET_ORIGIN=https://slow-tech.net`, then redeploy.
- **No database migration, no settings change.** Design: `docs/superpowers/specs/2026-12-07-slow-tech-domain-design.md`.

### 5 December 2026 — Release 7: AI lesson voice (live: PR #9 merged as `df3f141`, Vercel success)
- **Listen in English lessons now uses an OpenAI voice** (`gpt-4o-mini-tts`, Coral, "Calm instructor", speed 0.9), made once per step and shared by everyone from the private `lesson-voice` bucket. Falls back to the phone voice on any failure; Burmese keeps the phone voice.
- **Admin → Settings → Lesson voice:** model, voice, style, speed, daily limits, **▶ Try this voice**, price guide and this month's estimated spend.
- **Owner decision:** caregiver private lessons use the AI voice too (text goes to OpenAI to make audio; recorded in `docs/Private_Household_Publishing.md`).
- **Migration `20261205120000_lesson_voice.sql` applied to the live database on 5 Dec 2026** — record in `docs/Admin_Settings.md`. Owner real-iPhone check pending (clip plays; phone voice still speaks when the voice is off or a limit is hit).

### 1 December 2026 — Release 6: caregiver lesson fixes (live: PR #8 merged as `485c124`, Vercel success)
- **Lesson player:** "Still need help" removed from the Yes/No sheet (and its help view); Ask my caregiver stays.
- **Introductory guidance** now shows above step 1 of caregiver lessons (private editions and caregiver previews); admin/public lessons keep it hidden.
- **Image upload** shows Choose/Replace image and "Image added" instead of the browser's "No file chosen".
- **Delete published courses:** "Archive this course" is now "Delete this course"; archived courses leave My courses (editions kept for the study). Drafts already had Delete draft.
- **"Other" lesson category.** Migration `20261201120000_explore_other_category.sql` **applied to the live database on 1 Dec 2026** — see `docs/Private_Household_Publishing.md`.

### 1 December 2026 — Release 5: parent companion app redesign (live: PR #7 merged as `d24a6a2`)
- **The parent app now uses the portal's "Photo Album" look at learner scale** ("same album, held closer"): sizes 16·20·25·31·39, body 20px, 64px buttons; same spacing scale, 8px grid and concentric corners. Source of truth: `DESIGN.md` → "Companion". **No Astryx left in the parent app.**
- **Navigation:** phones/tablets get a bottom bar (Home · Ask · Explore · Messages · My info); laptops a top pill nav (+ Games). One account menu holds Medications and Log out (with confirmation).
- **Screens:** Home (shared lessons from the caregiver first), Ask (chat in the page, sticky message box), Explore ("How do I…?" box, saved guides, shared lessons), lesson player (question first, big Yes/No, Try this / Ask my caregiver sheets), Games, My info, Messages, Medications, pairing/PIN entry.
- **Fixes found while checking:** screens open at the top; card viewer closes with Escape after zoom and the zoomed card scrolls fully; caregiver portal header uses the original thin logo. The caregiver dashboard's medication report shares the new markup.
- **No database migration, no API or settings change.** Checked at 1440/820/390 with writes blocked; owner iPhone check pending (message box above the keyboard, sticky top bar, card pinch-zoom).

Record: `docs/acceptance/Companion_Redesign.md`.

### 1 December 2026 — Release 4: caregiver portal + My people redesign (live: PR #6 merged as `ed0ec5c`, Vercel success)
- **New look for the caregiver portal ("Photo Album", chosen with Impeccable):** snapshot lesson cards with line art in the logo's hand, tilted album prints, a checkpoint strip, two colour families (warm sand / teal), the lesson player restyled inside a portal frame (big Yes/No).
- **Screens:** Explore and `/learn`, lesson pages, My courses, Create (AI / scratch), lesson editor, published course, and **My people** with all 8 sections (About, Help requests, Health, Medications, Home, Reference Photos, Companion Access, Shared lessons).
- **System (owner rules):** type scale 12·16·20·25·31·39, weights 400/600, line height 1.5/1.2 snapped to 8px, spacing 4–64, every edge on the 8px grid; Playwright-verified at 1440/820/390. Source of truth: `DESIGN.md` (+ `PRODUCT.md`).
- **No database migration, no settings change.** Data reads gained two read-only fields (public catalogue checkpoint count, lesson topic).
- **Not changed:** parent app, login, administration (still Astryx).

Record: `docs/acceptance/Portal_Redesign.md`.

## Open decisions (owner)
- SMTP provider and sender domain (Stage 1)
- Whether to keep testing on the live database or create a separate test Supabase project
- Stage 2 recipients, response expectations, notifications
- Stage 3 photo versioning and erasure
- Supported device/language matrix and enabled medication features for the study (Stage 5)
