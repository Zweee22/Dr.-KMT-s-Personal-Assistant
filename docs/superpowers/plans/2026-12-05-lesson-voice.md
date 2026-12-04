# Lesson Voice (AI TTS for Listen) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** English lesson steps' Listen button plays an OpenAI voice, generated once per distinct text+voice and shared by everyone, fully controlled (with Try, price guide and monthly spend) from Admin → Settings.

**Architecture:** A pure helper module (`lib/lesson-voice.ts`) owns presets, prices, cache keys and cost maths. Runtime settings gain an optional `voice` object (TS schema + SQL validator). `POST /api/companion/listen` authorises the caller, serves `<sha256>.mp3` from a private Storage bucket or generates it once via OpenAI, logging usage through service-role RPCs. `StepListen` tries the server clip first and falls back to `speechSynthesis` on any failure. Admin gets a `VoiceCard` (own component, own hooks), a try-voice route and a usage-summary route.

**Tech Stack:** Next.js 16 route handlers (`runtime = "nodejs"`), React 19, TypeScript, `openai` SDK (`audio.speech.create`), Supabase Postgres + Storage (service-role client `createPrivilegedSupabaseClient`), node:test + vm fakes.

**Spec:** `docs/superpowers/specs/2026-12-05-lesson-voice-design.md`

## Global Constraints
- Before every commit: `node --test tests/*.test.mjs` · `node node_modules/typescript/bin/tsc --noEmit --incremental false` · `npm run lint` · `npm run build` · `git diff --check` (move the git-ignored `app/zz-preview/meds` aside for tsc/build and put it back).
- Commit identity: `git -c user.name="Nyan Lynn Htun" -c user.email="nlh.qwerty@gmail.com" commit …`; never commit `.claude/settings.json`.
- English only: any step text containing Burmese (`/[က-႟]/`) or a non-English lesson language keeps the phone voice.
- Never log or store message/lesson text, profile/user IDs in logs, or audio contents. Usage rows hold no text.
- Text accepted: plain string, trimmed, 1–1,500 chars, rejected if it matches `/(https?:\/\/|www\.|<\/?[a-z])/i`. Body JSON only, ≤ 8 KB, same-origin (`isSameOriginCompanionRequest`).
- Settings defaults: `{ enabled: true, model: "gpt-4o-mini-tts", voice: "coral", style: "instructor", customStyle: "", speed: 0.9, dailyListensPerProfile: 100, dailyListensGlobal: 2000 }`. Ranges: speed 0.75–1.25 in 0.05 steps; per-profile 0–500; global 0–20000 (0 = no global cap); customStyle ≤ 600 chars.
- Models: `gpt-4o-mini-tts`, `tts-1`, `tts-1-hd`. Voices: `alloy, ash, ballad, coral, echo, fable, nova, onyx, sage, shimmer, verse`. Style only applies to `gpt-4o-mini-tts`.
- Prices (checked 5 Dec 2026, developers.openai.com model pages): `tts-1` $15 / 1M chars; `tts-1-hd` $30 / 1M chars; `gpt-4o-mini-tts` estimated $0.015 per audio minute.
- MP3 from OpenAI is 128 kbps CBR → `seconds = bytes / 16000`.
- Bucket `lesson-voice` (private, `audio/mpeg`, 5 MiB limit (raised from 2 MiB in Task 4 review), no client policies). Migrations: new forward file only; test in disposable Docker Postgres; apply to live only with explicit owner approval.
- Admin UI is Astryx (like the rest of `app/admin/settings`); parent UI is portal (`pt-*`).

## Review Focus
1. **Stop tapped while the clip is still downloading** → nothing plays afterwards; button returns to Listen. (Task 6 test `stop during fetch never plays`.)
2. **Two parents tap the same new step at once** → both hear it; the second upload's "already exists" error is ignored and the stored clip is served; usage may log twice (acceptable). (Task 4 test `concurrent duplicate upload is served, not an error`.)
3. **Voice switched off / limit reached / OpenAI down** → Listen still speaks with the phone voice, with no error text. (Task 6 test `server refusal falls back to phone voice`.)
4. **English lesson step containing a Burmese phrase, or a Burmese lesson** → never calls the server. (Task 6 test `Burmese text never calls the server`.)
5. **iPhone playback after an awaited fetch** → the `<audio>` element is created and `play()`-primed inside the tap handler before the fetch; if `play()` rejects, fall back to the phone voice. (Task 6 test `play rejection falls back`; owner verifies on a real iPhone after deploy.)

---

### Task 1: Voice helper module

**Files:**
- Create: `lib/lesson-voice.ts` (client-safe constants and maths)
- Create: `lib/lesson-voice-server.ts` (server-only; `voiceCacheKey` now, Task 4 adds the rest)
- Test: `tests/lesson-voice.test.mjs`

**Interfaces:**
- Produces:
  - `VOICE_MODELS = ["gpt-4o-mini-tts","tts-1","tts-1-hd"] as const`, `VOICE_NAMES` (11 voices above) `as const`, `VOICE_STYLES = ["instructor","guide","narrator","custom"] as const`
  - `STYLE_PRESETS: Record<"instructor"|"guide"|"narrator", { label: string; text: string }>`, texts verbatim (the owner heard these on 5 Dec 2026):
    - instructor / "Calm instructor": `Voice: a calm, clear instructor giving step-by-step directions. Tone: neutral and confident, not chatty, not overly sweet. Pace: slow and even. Read the question with a natural rising tone, pause for one second, then read the instruction as a clear, simple direction. Stress the key words: the app name and the action word (Tap, Open).`
    - guide / "Patient guide": `Voice: a friendly, patient guide sitting next to an older person, showing them their phone. Tone: reassuring but practical; this is a how-to instruction. Pace: slow, with short pauses after each sentence. Pronounce app and button names clearly, as if pointing at them.`
    - narrator / "Tutorial narrator": `Voice: a clear, professional narrator for an accessibility tutorial. Tone: plain, precise and steady, like a well-made help video. Pace: measured, slightly slower than normal. Clear diction; no emotion beyond calm. Brief pause between the question and the instruction.`
  - `type VoiceSettings = { enabled: boolean; model: …; voice: …; style: …; customStyle: string; speed: number; dailyListensPerProfile: number; dailyListensGlobal: number }`
  - `DEFAULT_VOICE_SETTINGS: VoiceSettings` (Global Constraints values)
  - `VOICE_PRICES: Record<model, { unit: "chars"|"minutes"; usd: number; label: string }>` and `VOICE_PRICES_CHECKED = "2026-12-05"`
  - `normalizeSpeechText(text: string): string | null` — trim, collapse whitespace, null if empty, > 1500, or link/HTML match
  - `styleInstructions(v: VoiceSettings): string | undefined` — preset text, or `customStyle.trim()` for custom (undefined if empty); always undefined for `tts-1*`
  - In `lib/lesson-voice-server.ts` (`import "server-only"`, created in this task): `voiceCacheKey(v: VoiceSettings, text: string): string` — sha256 hex (`node:crypto` `createHash`) of `[model, voice, styleInstructions ?? "", speed.toFixed(2), text].join("\u0000")`
  - `mp3Seconds(bytes: number): number` — `bytes / 16000`, rounded to 0.1
  - `estimateVoiceCostUsd(model, chars: number, seconds: number): number` — chars-priced models use chars; mini-tts uses seconds/60 × 0.015; rounded to 6 decimals

- [ ] **Step 1: Write failing tests** `tests/lesson-voice.test.mjs` (load with the repo's `ts.transpileModule` + vm pattern; provide `crypto` via `require`):
  - `normalizeSpeechText('  Tap  the icon. ')` === `'Tap the icon.'`; returns null for `''`, `'x'.repeat(1501)`, `'see www.x.com'`, `'<b>hi</b>'`.
  - `voiceCacheKey` is 64 hex chars; same for identical input; differs when voice, speed or text changes; for `tts-1` changing `style` does **not** change the key; for `gpt-4o-mini-tts` it does.
  - `styleInstructions({...DEFAULT_VOICE_SETTINGS, style:'custom', customStyle:'  '})` is undefined.
  - `mp3Seconds(140928)` === 8.8; `estimateVoiceCostUsd('tts-1', 1_000_000, 0)` === 15; `estimateVoiceCostUsd('gpt-4o-mini-tts', 0, 60)` === 0.015.
- [ ] **Step 2:** Run `node --test tests/lesson-voice.test.mjs` → FAIL (file missing).
- [ ] **Step 3:** Implement both files (`lib/lesson-voice.ts` has no `server-only` import because the admin card imports its constants).
- [ ] **Step 4:** Run the test → PASS.
- [ ] **Step 5:** Commit `feat(voice): presets, prices, cache key and cost helpers`.

### Task 2: Settings schema (TypeScript)

**Files:**
- Modify: `lib/app-settings-schema.ts` (`AppSettings` type, `DEFAULT_APP_SETTINGS`, `validateAppSettings` root keys + new `voice` block)
- Test: `tests/app-settings.test.mjs`

**Interfaces:**
- Consumes: Task 1 constants and `VoiceSettings`, `DEFAULT_VOICE_SETTINGS`.
- Produces: `AppSettings["voice"]: VoiceSettings`; `VOICE_RANGES = { speed: {min:0.75,max:1.25}, dailyListensPerProfile: {min:0,max:500}, dailyListensGlobal: {min:0,max:20000} }`.

- [ ] **Step 1: Failing tests** in `tests/app-settings.test.mjs`:
  - `validateAppSettings(DEFAULT_APP_SETTINGS).ok === true` and `DEFAULT_APP_SETTINGS.voice` deep-equals (JSON) the Global Constraints defaults.
  - Rejected with an error mentioning the path: `voice.model:'gpt-5'`, `voice.voice:'bob'`, `voice.speed:0.8 + 0.01` (not a 0.05 step), `voice.speed:2`, `voice.dailyListensPerProfile:501`, `voice.customStyle:'x'.repeat(601)`, unknown key `voice.extra`.
  - `resolveStoredSettings(<defaults without voice>)` returns `voice` equal to defaults (old stored versions keep working).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Add `voice` to root keys and validate it with the existing `object/bool/int/text/oneOf` helpers; speed check `Math.abs(speed*20 - Math.round(speed*20)) < 1e-9`.
- [ ] **Step 4:** Run `node --test tests/app-settings.test.mjs tests/ai-behavior.test.mjs` → PASS (fix any fixture that builds a full settings object by spreading defaults).
- [ ] **Step 5:** Commit `feat(voice): voice settings in the runtime settings schema`.

### Task 3: Database migration (validator, usage, bucket)

**Files:**
- Create: `supabase/migrations/20261205120000_lesson_voice.sql`
- Create: `supabase/tests/lesson_voice.sql`

**Interfaces:**
- Produces (all `SECURITY DEFINER SET search_path = ''`, owner postgres, EXECUTE revoked from PUBLIC/anon/authenticated, granted to `service_role` only):
  - `private.settings_voice_valid(v jsonb) RETURNS boolean` mirroring Task 2 rules exactly.
  - `private.app_settings_valid(s jsonb)` replaced: body copied from the live/`20261116220000_lesson_photos.sql` version, root-key alternatives extended with the same sets plus `'voice'` (with and without `behavior`), and `AND (NOT s ? 'voice' OR private.settings_voice_valid(s -> 'voice'))`.
  - Table `public.lesson_voice_usage(id bigint generated always as identity primary key, created_at timestamptz not null default now(), usage_day date not null default (now() at time zone 'utc')::date, actor_kind text not null check (actor_kind in ('parent','caregiver','admin')), actor_ref text not null check (char_length(actor_ref) <= 80), model text not null, chars integer not null check (chars between 1 and 1500), seconds numeric, est_cost_usd numeric)`; index `(usage_day, actor_kind, actor_ref)`; RLS enabled, no policies.
  - Table `public.lesson_voice_daily_plays(usage_day date primary key, plays integer not null default 0)`; RLS enabled, no policies.
  - `public.admit_lesson_voice(p_kind text, p_ref text, p_model text, p_chars integer, p_per_actor integer, p_global integer) RETURNS bigint` — locks with `pg_advisory_xact_lock(hashtext('lesson_voice'))`; returns NULL if today's rows for (kind, ref) ≥ `p_per_actor`, or `p_global > 0` and today's total ≥ `p_global`; else inserts and returns the id.
  - `public.finish_lesson_voice(p_id bigint, p_seconds numeric, p_cost numeric) RETURNS void`.
  - `public.count_lesson_voice_play() RETURNS void` — upsert +1 for today.
  - `public.lesson_voice_month_summary() RETURNS TABLE(clips bigint, seconds numeric, est_cost_usd numeric, plays bigint)` for the current UTC month.
  - Bucket insert `('lesson-voice','lesson-voice',false,5242880,ARRAY['audio/mpeg'])` plus restrictive guards for anon/authenticated on all operations (copy the `explore-lesson-media` guard pattern from `20261110180000_explore_cms_media.sql`).
  - Header: "PREPARED ONLY… trusted migration owner" guard block like other migrations; undo notes.

- [ ] **Step 1: Write `supabase/tests/lesson_voice.sql`** (`SET plpgsql.check_asserts = on`, one DO block, ends in ROLLBACK):
  - `private.app_settings_valid` true for a settings doc built from the current live row shape with and without `voice`; false for `voice.model='gpt-5'`, `voice.speed=0.81`, `voice.dailyListensGlobal=20001`, extra key.
  - `admit_lesson_voice('parent','p1','tts-1',10,2,0)` returns ids twice then NULL; another ref still admitted; with `p_global=3` the next call for any ref returns NULL.
  - `count_lesson_voice_play()` twice → plays = 2; `lesson_voice_month_summary()` returns clips = 3 (or the inserted count) and plays = 2.
  - As `authenticated`: `SELECT` on both tables raises insufficient_privilege; `EXECUTE admit_lesson_voice` denied.
- [ ] **Step 2:** In Docker `postgres:16`: run `supabase/tests/app_settings_stubs.sql` (and `explore_approved_access_stubs.sql` if storage stubs are needed), then migrations `20261114120000_app_settings.sql`, `20261116120000_caregiver_help.sql`, `20261116200000_ai_behavior_settings.sql`, `20261116220000_lesson_photos.sql`, then the test → FAIL (functions missing).
- [ ] **Step 3:** Write the migration; read the live `pg_get_functiondef('private.app_settings_valid(jsonb)')` (read-only) and confirm it equals the lesson_photos version before copying.
- [ ] **Step 4:** Re-run in a fresh container: stubs → 4 migrations → new migration → test → `NOTICE … passed`, no errors.
- [ ] **Step 5:** Commit `feat(voice): migration for voice settings, usage log and private audio bucket (not applied)`.

### Task 4: Listen route

**Files:**
- Create: `app/api/companion/listen/route.ts`
- Modify: `lib/lesson-voice-server.ts` (from Task 1)
- Test: `tests/lesson-voice-route.test.mjs`

**Interfaces:**
- Consumes: Task 1 helpers, `getAppSettings()`, `featureDisabledResponse()`, `resolveCompanionAccess()` (end-user → `{ mode:"end-user", profile }`), `caregiverDraftSession()` (→ `{ owner }`), `resolveExploreAdmin()` (→ `{ user }`), `createPrivilegedSupabaseClient()`, Task 3 RPCs and bucket.
- Produces:
  - `export const VOICE_BUCKET = "lesson-voice"`
  - `resolveVoiceActor(): Promise<{ kind: "parent"|"caregiver"|"admin"; ref: string } | null>` — order: end-user companion access (ref = profile id) → admin (ref = user id) → approved caregiver (ref = owner id).
  - `synthesizeClip(v: VoiceSettings, text: string): Promise<Buffer>` — `openai.audio.speech.create({ model, voice, input: text, speed, response_format: "mp3", ...(instructions ? { instructions } : {}) })`, client `timeout: 20_000, maxRetries: 0`.
  - `getOrCreateClip(v, text, actor): Promise<{ audio: Buffer; cached: boolean } | { refused: "limit" | "failed" }>`
  - Route `POST` → `200 audio/mpeg` (`Cache-Control: private, max-age=86400`), `400` bad body/text, `403` no actor / cross-origin, `404` via `featureDisabledResponse()` when `voice.enabled` is false, `429` limit, `503` failure. JSON errors carry no text.

- [ ] **Step 1: Failing tests** (fakes for every import; storage fake with `download/upload`; OpenAI fake counting calls):
  - `serves a stored clip without calling OpenAI and counts a play` (download returns bytes → 200, `audio/mpeg`, openai calls 0, rpc `count_lesson_voice_play` called).
  - `generates once on a miss, uploads under the sha256 key and logs cost` (download error → admit returns 7 → openai called with `model:'gpt-4o-mini-tts', voice:'coral', speed:0.9` and an `instructions` string → upload path `${key}.mp3`, `upsert:false` → `finish_lesson_voice` with `p_id:7`, seconds `bytes/16000`).
  - `concurrent duplicate upload is served, not an error` (upload returns `{error:{statusCode:'409'}}` → still 200 with the generated audio).
  - `limit reached returns 429 without calling OpenAI` (admit returns null).
  - `voice off returns the feature-disabled response`; `cross-origin → 403`; `no actor → 403`; `text with a link → 400`; `body over 8 KB → 400`.
  - `never logs text`: wrap `console.*` and assert no call contains the request text.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Add the server helpers to `lib/lesson-voice-server.ts` and write the route (`export const runtime = "nodejs"`; read body with the size-capped reader pattern from `app/api/admin/settings/try/route.ts`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(voice): listen route generates each clip once and serves it from private storage`.

### Task 5: Admin control (card, Try, spend)

**Files:**
- Create: `app/admin/settings/voice-card.tsx` (own component and hooks)
- Create: `app/api/admin/settings/try-voice/route.ts`
- Create: `app/api/admin/settings/voice-usage/route.ts`
- Modify: `app/admin/settings/settings-editor.tsx` (render `<VoiceCard value={draft.voice} onChange={…} />` in the "Features & notice" tab; add `"voice"` to that tab's `prefix` list)
- Test: `tests/lesson-voice-admin.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`STYLE_PRESETS`, `VOICE_*`, `VOICE_PRICES`), Task 2 (`AppSettings["voice"]`), Task 4 `synthesizeClip`, `resolveExploreAdmin()`, `isSameOriginCompanionRequest`, Task 3 `admit_lesson_voice`/`finish_lesson_voice`/`lesson_voice_month_summary`.
- Produces:
  - `POST /api/admin/settings/try-voice` body `{ voice: VoiceSettings, text: string }` → `audio/mpeg`; admin only (403 otherwise); validates `voice` with the Task 2 rules (reuse `validateAppSettings({...DEFAULT_APP_SETTINGS, voice})`); text via `normalizeSpeechText`; max 30 per admin per hour (in-memory, like `try/route.ts`); ignores `enabled`; not cached; logged via `admit_lesson_voice('admin', userId, …, p_per_actor: 1000, p_global: 0)` + `finish_lesson_voice`.
  - `GET /api/admin/settings/voice-usage` → `{ clips, minutes, estCostUsd, plays, pricesChecked }`; admin only; `Cache-Control: private, no-store`.
  - `VoiceCard({ value, onChange, disabled })`: Switch "Listen uses the AI voice (English lessons)"; Selectors Model / Voice / Style (Style + custom TextArea disabled when model starts with `tts-1`); Speed selector 0.75–1.25 step 0.05; number inputs for the two limits; Test text TextArea (default "Can you find the app named Google Maps on your phone? Tap the Google Maps icon to open it."); Button "▶ Try this voice" → plays the returned blob in an `<audio controls>`; price line from `VOICE_PRICES[model].label` + "a 10-step lesson ≈ $…"; "This month" line from the usage GET ("{clips} new clips · {minutes} min · ≈ ${cost} · {plays} plays from saved audio").

- [ ] **Step 1: Failing tests:** try-voice → 403 for non-admin, 400 for an invalid voice (`model:'gpt-5'`), 200 `audio/mpeg` for admin with OpenAI fake called once without `instructions` when `model:'tts-1'`; voice-usage → 403 non-admin, JSON with `minutes = seconds/60` rounded to 0.1 for admin; settings-editor still renders and its existing tests pass with `VoiceCard` faked as `'voice-card'`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement routes and card (Astryx components already used in `settings-editor.tsx`: `Switch`/`Selector`/`TextArea`/`TextInput`/`Button`; read props with `npm run astryx -- component <Name>` before use).
- [ ] **Step 4:** Run the new and existing admin settings tests → PASS; `npm run astryx -- doctor` clean for the new file.
- [ ] **Step 5:** Commit `feat(voice): admin Lesson voice card with Try, price guide and monthly spend`.

### Task 6: Listen button uses the AI voice with fallback

**Files:**
- Modify: `app/assistant/step-listen.tsx` (new prop `cloudVoice = false`; new refs appended after existing hooks)
- Modify: `app/assistant/explore-adaptive.tsx` lines with `<StepListen localOnly={publicMode || !!privateGrant}` → `localOnly={publicMode} cloudVoice={!publicMode}` (3 places)
- Modify: `app/assistant/explore.tsx:294` add `cloudVoice`
- Modify: `docs/Private_Household_Publishing.md` (record: private lessons now use the AI voice; text sent to OpenAI to make audio, stored in `lesson-voice`)
- Test: `tests/step-listen.test.mjs`, `tests/explore-adaptive.test.mjs`

**Interfaces:**
- Consumes: `POST /api/companion/listen` `{ text }` → `audio/mpeg` | non-2xx.
- Produces: `StepListen({ …existing, cloudVoice?: boolean })`.

Behaviour: on tap, if `cloudVoice` and the spoken text has no Burmese and `lang === "en"`: create `new Audio()` and call `play()` on it synchronously (prime), set state to starting, `fetch` with `AbortController` (10 s timeout); on 2xx set `src = URL.createObjectURL(blob)` and `play()`; `onended`/Stop/visibility-hidden/unmount → pause, revoke URL, abort fetch, reset; any non-2xx, network error, timeout or `play()` rejection → run the existing `speechSynthesis` path (no error text unless that also fails). The spoken text is built exactly as today (`[title, instruction, safetyNote]` with sentence punctuation).

- [ ] **Step 1: Failing tests** in `tests/step-listen.test.mjs` (add `fetch`, `Audio`, `URL` fakes to the fixture globals):
  - `cloud voice plays the server clip and does not use speechSynthesis` (fetch → 200 blob; Audio.play called with blob URL; `spoken.length === 0`).
  - `server refusal falls back to phone voice` (fetch → 429 → `spoken.length === 1`, no audioUnavailable text).
  - `stop during fetch never plays` (tap, tap again before fetch resolves → resolve fetch → Audio.play not called with a blob URL; button not pressed).
  - `play rejection falls back` (Audio.play rejects → speechSynthesis used).
  - `Burmese text never calls the server` (title in Burmese → fetch not called).
  - `cloudVoice false keeps today's behaviour` (existing tests unchanged).
  - In `tests/explore-adaptive.test.mjs`: StepListen props in a private-grant envelope have `cloudVoice: true, localOnly: false`; in public mode `cloudVoice: false, localOnly: true`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the full suite → PASS.
- [ ] **Step 5:** Commit `feat(voice): Listen plays the shared AI clip and falls back to the phone voice`.

### Task 7: Verify, apply, release

**Files:**
- Modify: `docs/ROADMAP.md` (Release 7 entry), `docs/Admin_Settings.md` (voice settings + activation record), `docs/superpowers/specs/2026-12-05-lesson-voice-design.md` status → implemented.

- [ ] **Step 1:** Full checks (Global Constraints) → all green.
- [ ] **Step 2:** Browser check on the local dev server (writes allowed only to the voice bucket/usage via a test parent session the owner approves; otherwise mock `/api/companion/listen`): admin card renders at 1440/390, Try plays, Listen in a lesson plays and falls back when the route is blocked.
- [ ] **Step 3:** Ask the owner to approve applying the migration. Then read-only pre-checks (live validator body equals lesson_photos version; bucket and tables absent), apply once in one transaction, read-only post-checks (validator accepts current live settings row and a copy with default `voice`; bucket exists private; anon/authenticated denied). Record SHA-256 + checks in `docs/Admin_Settings.md`.
- [ ] **Step 4:** Commit docs; ask before pushing; release branch `release/YYYY-MM-DD-voice` from `origin/main`, push, `gh pr create` with deploy steps at top (migration already applied; no env vars; voice ON by default; owner iPhone check after deploy).
