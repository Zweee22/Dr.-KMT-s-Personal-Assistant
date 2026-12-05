# Lesson voice (AI text-to-speech for Listen) — design

Date: 5 Dec 2026 · Status: approved 5 Dec 2026; implemented on `feature/lesson-voice`; migration applied 5 Dec 2026 · Branch: `feature/lesson-voice`

## Why
The lesson **Listen** button (`app/assistant/step-listen.tsx`) reads steps with the phone/browser's built-in
`speechSynthesis` voice. The owner finds it robotic and it differs per device. OpenAI `gpt-4o-mini-tts`
English samples (5 Dec 2026, scratchpad `voice-samples/round2`) were judged fine; its Burmese was not.

## Goals
- English lesson steps are read by an OpenAI voice that sounds natural and instruction-like.
- Each distinct piece of audio is generated **once** and reused by every user (no per-click generation).
- Admins control everything from **Admin → Settings** on day one: on/off, model, voice, style, speed,
  daily limit, a **Try this voice** button, a **price guide** and **this month's estimated spend**.
- Changing the voice in admin takes effect for everyone within the settings cache (~60 s), with no manual cleanup.

## Non-goals
- Burmese AI voice (Burmese keeps the phone voice; revisit with community models later).
- Reading AI chat replies aloud; voice input ("Speak") is unchanged.
- Caregiver- or parent-level voice choice (admin only).
- Pulling the real bill from OpenAI (needs an OpenAI admin key) — costs shown are estimates.

## Anti-goals (failure even if it "works")
- Any parent/learner text, IDs or audio logged, or audio usable as a free TTS service for arbitrary text.
- A bug or loop can run up an unbounded OpenAI bill.
- Listen becomes unreliable on iPhone (it must still work, and fall back to the phone voice on any failure).

## Approaches considered
1. **Generate on first tap, store, share (chosen).** Server hashes the text + voice settings; if a stored clip
   exists it is served, otherwise it is generated once, stored in Supabase Storage, logged, then served.
   Pays only for steps someone hears; works for built-in, admin, caregiver and AI-generated guides; voice
   changes apply automatically. Cost: the first listener of a step waits ~1–2 s.
2. Generate at publish time — rejected: pays for unheard steps, touches every publish flow (admin CMS,
   caregiver private editions, AI guides), and every voice change means regenerating everything.
3. Per-device cache only — rejected: every parent pays again for the same audio, which the owner wants to avoid.

## Decided by the owner
- English only; OpenAI models; approach 1; admin-only control; both cost views (price guide + monthly spend).
- Day-one default: `gpt-4o-mini-tts`, voice **coral**, style **Calm instructor**, speed **0.9** (owner can change in admin).
- **Caregiver private lessons get the AI voice too** (owner, 5 Dec 2026). This replaces the earlier rule that private
  lessons use only on-device voices (`localOnly={publicMode || !!privateGrant}` in `explore-adaptive.tsx`): private
  lesson text now goes to OpenAI to make audio (as caregiver AI authoring already does) and the clip is stored in the
  private bucket. Record this in `docs/Private_Household_Publishing.md`. Public `/learn` visitors keep `localOnly`.
- **Deploy with the voice ON** (owner: no real users yet). Owner tests on a real iPhone in Production after deploy;
  the phone-voice fallback covers any playback failure.

## Design

### Settings (runtime settings, `lib/app-settings-schema.ts` + SQL validator)
New top-level `voice` object (optional key so the deployed admin page keeps saving until it ships):
```
voice: {
  enabled: boolean,                       // default true
  model: "gpt-4o-mini-tts" | "tts-1" | "tts-1-hd",
  voice: "alloy"|"ash"|"ballad"|"coral"|"echo"|"fable"|"nova"|"onyx"|"sage"|"shimmer"|"verse",
  style: "instructor" | "guide" | "narrator" | "custom",
  customStyle: string (≤ 600 chars, plain text),
  speed: number 0.75–1.25 (step 0.05),
  dailyListensPerProfile: integer 0–500 (new clips generated per parent/account per day; cached plays are free and unlimited), default 100,
  dailyListensGlobal: integer 0–20000 (new clips per day across everyone; 0 = no global cap), default 2000
}
```
- Presets (text in `lib/lesson-voice.ts`): **Calm instructor**, **Patient guide**, **Tutorial narrator** — the
  round-2 instruction texts. `tts-1`/`tts-1-hd` ignore style (UI disables Style for them; the hash excludes it).
- Validator: new forward migration replaces `private.app_settings_valid` accepting both the current key set and
  the set with `voice`, with `private.settings_voice_valid` checking every field (same pattern as `behavior`).

### Listen flow (client, `step-listen.tsx`)
- The server pages pass `voiceEnabled` (= `voice.enabled`, via `toPublicSettings` / `getAppSettings`) down to
  `Explore`/`AdaptiveExplore`; when it is off, Listen uses the phone voice without any network request.
- If the step language is English and `voiceEnabled`: POST `/api/companion/listen` with the text; play the
  returned MP3 with an `<audio>` element. Stop/visibility/one-at-a-time behaviour stays as today.
- **Fallback:** any failure (feature off → 503 `feature_disabled`, limit reached → 429, network, timeout ~10 s, playback blocked) → today's
  `speechSynthesis` path, so Listen never silently fails.
- iPhone: playback must start from the tap (unlock/prime the audio element synchronously in the click handler,
  then set the source after the fetch). The same tap also speaks one silent utterance so the phone-voice fallback
  may still speak after the network. Must be verified on a real iPhone.
- Burmese steps: unchanged (phone voice).

### Server route `POST /api/companion/listen`
- Same-origin check, JSON only, body ≤ 8 KB, text ≤ 1,500 chars, plain text (reject links/HTML like the CMS).
- Who may use it: paired parents (`resolveCompanionAccess` end-user), approved caregivers (their previews),
  and admins. Anonymous public visitors (`/learn/...`) keep the phone voice.
- Cache key = SHA-256 of `model|voice|style text (gpt-4o-mini-tts only)|speed|normalised text`.
  Object `<key>.mp3` at the root of a new **private** bucket `lesson-voice` (`audio/mpeg`, 5 MiB limit;
  service-role only; no client policies).
- Hit → stream the stored MP3 (`Cache-Control: private, max-age=86400`). Miss → admit against the daily limit
  (parents: per profile; caregivers/admins: per account, same number) → call OpenAI (`store` not applicable;
  timeout 20 s, no retries) → upload (no upsert; a concurrent duplicate upload is ignored) → log usage → stream.
- Voice off → 503 `{ code: "feature_disabled" }`. Never log text, IDs or audio (failed uploads/finishes log a
  status code only). The usage log holds no text.

### Usage log + cost
- New table `public.lesson_voice_usage(id, created_at, model, chars integer, seconds numeric, est_cost_usd numeric,
  actor_kind text check in ('parent','caregiver','admin'), actor_ref uuid/text for daily-limit counting)`;
  RLS on, no client access; writes and the admission check via a service-role `SECURITY DEFINER` RPC
  (`search_path = ''`), like `admit_companion_transcription`.
- Prices in `lib/lesson-voice.ts` with the date checked (5 Dec 2026, developers.openai.com model pages):
  `tts-1` $15 / 1M chars, `tts-1-hd` $30 / 1M chars, `gpt-4o-mini-tts` token-priced ($0.60 / 1M text input,
  $12 / 1M audio output tokens) → estimated as **$0.015 per minute of audio** (OpenAI's own published estimate,
  to re-check). Seconds come from the MP3 length.
- Admin card shows: price line per model ("≈ $0.015/min · a 10-step lesson ≈ $0.01") and **This month**:
  new clips, minutes, ≈ $ spent (from the log), plus cached plays served (a counter row per day, no IDs).

### Admin UI (`app/admin/settings/settings-editor.tsx`)
New "Lesson voice" `SettingCard` on the Features/Limits tab: On switch, Model, Voice, Style (+ Custom text),
Speed, Daily new clips per parent, Test text (default: the Google Maps step), **▶ Try this voice** (calls a new
admin-only `POST /api/admin/settings/try-voice` with the unsaved draft; returns audio; capped per admin per hour
like the existing Try; not cached, logged as `admin`; admin clips are left out of the global daily cap), price guide, this-month spend. Saving uses the existing
versioned settings save.

### Rollout
Migration (validator + table + RPC + bucket) tested in disposable Postgres, then applied with owner approval;
app deployed via the normal release PR. Default `voice.enabled = true` on deploy (owner decision); admin can switch off instantly.

## Calls made while writing (builder check, 5 Dec 2026) — owner may correct
- **Arbitrary text:** the route speaks client-sent text (plain, ≤ 1,500 chars) for authorised users only; abuse is
  bounded by the per-user and global daily new-clip caps. Rebuilding text server-side from lesson references was
  rejected as the largest piece of work for little gain while there are no real users. Revisit before a wider rollout.
- **Global cap:** `dailyListensGlobal` added now, because every later settings field costs another approved migration.
- **Whose limit:** parents count against their profile (`resolveCompanionAccess` end-user profile id); caregivers and
  admins previewing count against their own auth user id, never the parent's. `actor_ref` stores that id as text.

## Left to the builder
File/component split, exact UI copy, test layout (vm fakes), MP3 duration parsing method, the per-hour Try cap,
cleanup of unused clips (not needed for the study; note as later), and the exact place in the Settings tabs.
