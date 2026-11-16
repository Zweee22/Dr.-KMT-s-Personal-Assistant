# Speed pass and screen states: measurements and acceptance (17 November 2026)

Branch `perf/speed-and-states`, not yet released.

**How it was measured:**
- A local **production build** (`next build` + `next start`) running against the shared live Supabase project in eu-west-1.
- Real Chromium at iPhone 13 size, on the normal network and throttled to "slow 3G" (400 ms delay, about 400 kbps).
- The script lives in the scratchpad; it is not part of the app.

The test machine is far from the database: every database round trip costs about 0.3–0.7 s here. That distance is most of the remaining time below. Production speed depends on where the Vercel functions run; see the open decision at the end.

## Time to content

| Screen | Network | Baseline | After images/caching | Final |
|---|---|---|---|---|
| parent: home (first visit of a run) | normal | 6.3 s | 9.1 s | 9.2 s |
| parent: home (warm) | normal | – | – | **2.7–3.1 s** |
| parent: chat history | normal | 2.5 s | 1.7 s | 1.7 s |
| parent: my health | slow 3G | 3.4 s | 2.3 s | 1.4 s |
| parent: first lesson photo | normal | 7.8 s | 4.3 s | 5.3 s |
| parent: AI lesson (Wi-Fi) | normal | 14.9 s | 15.3 s | 16.7 s |
| caregiver: dashboard | normal | 4.8 s | 4.0 s | 3.4 s |
| caregiver: dashboard | slow 3G | 10.9 s | 11.0 s | 9.8 s |
| caregiver: photos tab | slow 3G | 16.4 s | 16.3 s | 17.1 s |

Notes:
- **Home, first visit.** The run's first request includes:
  - an extra page reload done by the script
  - a refresh of an expired test session
  - a one-time download of Supabase's public signing keys, used for local token checks

  A warm home load is about 3 s. A fresh server instance (a cold start on Vercel) pays the key download once.
- **AI lesson.** About 8–10 s is the AI itself. Fetching the help pages took 3–4 s; after the first lesson on a server they come from cache (6 h).
- **Caregiver photos tab.** The existing photos were uploaded before browser-side resizing, so each is still about 0.6 MB. New uploads are shrunk to 2048 px or less.

## What changed (server timing evidence)

- **Lesson photo:** before, `storage 2.2 s + image 72 ms`, about 30 KB of base64 JSON, and every view repeated the download. Now it is a WebP of 1024 px or less, served as a real image. An unchanged photo gets a 304 reply, and the server's memory cache skips Storage.
- **Chat history photo:** a repeat view needs no Storage download.
- **Sign-in check:** `getClaims()` verifies the ES256 token locally, so there is no round trip to the Auth server on every request. Profile, pairing and caregiver approval are still checked in the database on every call.
- **Help pages for lessons:** fetched once per server every 6 h instead of before every lesson.
- **Maps lesson pictures:** 1.3 MB down to 0.8 MB each (lossless; pixels identical to the approved masters).
- **Browser caching:** learning cards (immutable), visuals and icons (a week), lesson media (a day, private).
- **Parent unread badge:** a light count route; polling pauses while the screen is hidden.
- **Packaging:** `sharp` is now bundled and checked for the lesson-photo and lesson-media routes. It was missing; that would have broken lesson photos on Vercel.

## Screen states: browser check (real Chromium, phone size)

- **Offline:** the banner appears, says what still works (card games, the lesson on screen) and keeps content on screen. It goes away when back online.
- **Reduced motion:** the device setting turns animations off (animation length is about 0).
- **Slow lesson:** honest progress ("2 s · Usually takes 10–20 seconds"). After 20 s it offers a ready-made lesson (unit-tested).
- **Sign-in:** a wrong password shows "That email and password don't match…" instead of raw server text. A short password is flagged right on the field (red outline plus message), and no request is sent.
- **Slow 3G, caregiver:** skeletons appear for the people list and the photos tab.
- **"Did you mean…?" on Explore:** the AI returned a lesson rather than "can't help" for the test request, so this view is covered by unit tests (typo fix, next searches, new search).
- **Full gate:** 422/422 tests, type check, lint, build (sharp traces verified), and `git diff --check`.

## Open decisions and follow-ups

1. **Vercel function region (biggest remaining factor).** Functions should run next to the database (Supabase eu-west-1, Ireland → Vercel `dub1`). The Vercel team owner can check this under Project → Settings → Functions.
2. **Maps lesson pictures, lossy WebP.** About 50 KB each instead of 0.8 MB, but it changes approved pixels slightly. This needs content approval.
3. **AI vision input.** Sending a ~1536 px copy instead of the original would be faster. The original developer kept originals on purpose (a test states "large private originals stay intact for vision").
4. **Optional later work:**
   - Streaming chat replies.
   - Burmese text for the chat's status messages (English today).
   - Lesson-editor search (debounce, Clear search).
   - Inline validation in the remaining caregiver forms.
   - An unsaved-changes warning when switching dashboard tabs.
