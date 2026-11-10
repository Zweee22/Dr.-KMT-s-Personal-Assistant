# Curated Explore Lesson Library — Phase 1 Review

## Status and architecture

Local implementation only. This is the approved reference edition v2 with the four Phase 2 wording corrections. Deployment remains unapproved. Version-1 JSON files and historical saved snapshots remain unchanged. See [CMS setup and publishing](Explore_Lesson_CMS.md). Authoring/source review: 9 November 2026; content review due: 9 February 2027. IDs: `google-maps-directions` version 2 and `google-translate-text` version 2. Only these two topics are implemented; other planned topics remain AI-generated.

The existing POST handler resolves the authenticated learner and profile language before deterministic registry selection. Clear English basic Maps directions/search or Translate text requests use the authored JSON. An explicit already-open statement skips only the app-identification checkpoint. Other specialized starting points, unsupported features, mixed applications, expired content and ambiguous matches fall back to the existing AI handler. Matching is conservative lexical routing, not a general intent classifier. Negative/advanced features are excluded, and a bare mention of an app does not select a lesson. No extra model classification call exists.

Curated content is parsed against the existing guide structure and documentation allowlist, receives eligible server-selected visuals and is signed with the existing profile-bound HMAC. It needs no source fetch, model call or AI quota admission. Authorization remains mandatory. Curated Help messages use the same isolated signed context and normal AI admission as generated Help. Both lesson sources use the existing adaptive viewer, Yes/No popup, Listen, progress/resume, manual Save and overview. No new viewer, caregiver escalation, database schema or dependency was added.

## Persistence and localization

A small optional `curated: { id, version, startingPoint }` field is included in the existing outer version-1 signed snapshot. The complete lesson, sources, visuals and language remain inside the snapshot; the metadata is HMAC-bound. Parsing accepts historical content versions without looking up the current registry. Reopening does not retrieve a newer edition or generate content; adaptive Saved Guides still begin at step one. Review uses the same stored data without progress mutation. Active resume continues to preserve the current checkpoint. Existing snapshots without this optional field and legacy linear guides remain supported. No migration is required: the existing JSON snapshot/RPC accepts the additive metadata, and the 30-guide/256 KiB limits remain unchanged.

Only English curated editions exist. Burmese profiles retain the existing Burmese AI pathway rather than silently receiving English curated text. This is a fallback to generated content, not a curated Burmese translation; the existing generated-content limitations still apply. No new translation subsystem or interface controls were introduced.

## Documentation and visual provenance

Procedural authoring references checked on 9 November 2026:

- Google Maps directions, iPhone: https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DiOS
- Google Maps directions, Android: https://support.google.com/maps/answer/144339?hl=en&co=GENIE.Platform%3DAndroid
- Google Maps place search: https://support.google.com/maps/answer/3092445?hl=en&co=GENIE.Platform%3DAndroid
- Google Translate written text/Listen, iPhone: https://support.google.com/translate/answer/6142478?hl=en&co=GENIE.Platform%3DiOS
- Google Translate written text/Listen, Android: https://support.google.com/translate/answer/6142478?hl=en&co=GENIE.Platform%3DAndroid

The new reference entries extend only the saved-source allowlist, not live AI retrieval. Existing Maps URLs/IDs remain unchanged. Source timestamps are historical authoring checks, not fresh network checks at lesson opening. Common functions are described without importing documented platform-specific positions. Original recognition/recovery copy and cautions are teaching design, not claims that every sentence was verified by Google. Installed icon variants and interface layouts may differ. Existing visual eligibility/provenance/review-date checks remain authoritative; withdrawn/expired/missing assets leave useful text. The listed visual IDs below are server-match results for current unknown-device context, not authored file paths or guarantees of future availability.

## Visual/source integration correction

AI evidence and `documentationSourceIds` are separate from `visualCapabilities`. The call-specific JSON schema restricts sourceIds to retrieved documentation IDs; when none exist, its array has maxItems=0. The prompt explicitly forbids deriving citations from application names, visual types or semantic intents. The existing strict parser still rejects fabricated source IDs even if a model violates its schema. No additional model call or relaxed citation validation is used. Beginner-first remains the default without requiring a learner to request it explicitly.

## Complete authored lessons

Each question recognizes the next element or verifies an observable outcome. Yes teaches the action after recognition; No locates/reaches the missing condition. Final completion confirms observing the learning result, not the correctness of a translation or the safety of a route.

## Find a place and plan directions with Google Maps

Content: `google-maps-directions` / English / version 2.

### 1. Can you find the app named Google Maps on your phone?

**Yes:** Tap the Google Maps icon to open it.

**No:** Look through your installed apps or search your phone for Google Maps. If it is missing, you may need to install it from your phone’s official app store. Ask Explore Help if you cannot find it.

**Visual reference:** google-maps-official-v1

**Safety note:** None.

### 2. Can you see a map on your screen?

**Yes:** This is where you can look for places. Look for the place-search field; it may contain a search prompt.

**No:** A permission prompt or another screen may be covering the map. Read any prompt before choosing. If you cannot reach the map, tell Explore Help what you see rather than guessing.

**Visual reference:** None; text-only.

**Safety note:** None.

### 3. Can you find the field for searching for a place?

**Yes:** Tap the search field and type the place name or address you want to find. Include the town or city if the name could refer to several places. Look for matching results.

**No:** Look for a place-search prompt or search symbol within Maps. If you cannot identify the field, ask Explore Help before tapping elsewhere.

**Visual reference:** maps-destination-entry-v1

**Safety note:** None.

### 4. Can you see a search result matching your intended place?

**Yes:** Check its name and address, then tap the matching result. The app should show information about that place.

**No:** Check your spelling and add a town or address to narrow the search. If no result matches, ask Explore Help rather than choosing a different place.

**Visual reference:** None; text-only.

**Safety note:** None.

### 5. Can you see the selected place’s name and address?

**Yes:** Read them to make sure this is the place you intended. If they match, look for the Directions control in the place information.

**No:** Look for the information about the result you selected. If the place is wrong or its details are missing, use Back to return to the search or ask Explore Help.

**Visual reference:** None; text-only.

**Safety note:** None.

### 6. Can you find Directions for the selected place?

**Yes:** Tap Directions. Look for the route-planning screen, where you can check the starting point and choose how to travel.

**No:** Look through the selected place’s information for Directions. If it is not available, ask Explore Help. Do not use an unrelated control just because it resembles the example.

**Visual reference:** maps-route-overview-v1

**Safety note:** None.

### 7. Can you see the starting point and destination for the route?

**Yes:** Check the starting point is where you intend to begin. If it is not, tap its field and enter your intended starting place. Also check the destination still matches your chosen place.

**No:** Look for the route’s start and destination fields. If either is missing or unclear, ask Explore Help before trying to follow a route.

**Visual reference:** None; text-only.

**Safety note:** Location access can help use your current position, but is not required to search for a place or plan from an entered starting point.

### 8. Can you see choices for how to travel?

**Yes:** Choose the option that matches your trip, such as walking or driving, if available. Look for a route and its estimated time.

**No:** Look for travel choices on the directions screen. Some modes are unavailable in some places. If your intended mode is missing, ask Explore Help rather than choosing an unsuitable one.

**Visual reference:** maps-route-overview-v1

**Safety note:** None.

### 9. Can you see a route and an estimated travel time for your chosen mode?

**Yes:** Review where it goes and whether it suits your trip. You have learned how to find a place and plan directions. You do not need to start navigation to finish this lesson.

**No:** Check the starting point, destination and travel mode. If Maps cannot show a route, use Explore Help or another reliable local source before travelling.

**Visual reference:** maps-route-overview-v1

**Safety note:** Routes and times are estimates, not guarantees of accessibility, safety or current conditions. Check local signs and surroundings. Stop somewhere safe before looking at your phone.

## Translate a short text with Google Translate

Content: `google-translate-text` / English / version 2.

### 1. Can you find the app named Google Translate on your phone?

**Yes:** That is the app to use. Tap its icon to open it.

**No:** Look through your installed apps or use your phone’s app search for Google Translate. If it is missing, you may need to install it from your phone’s official app store. Ask Explore Help if you cannot find it.

**Visual reference:** google-translate-official-v1

**Safety note:** None.

### 2. Can you see the language choices on the Google Translate screen?

**Yes:** Tap the choice for the language your original text is written in. A list of languages should open.

**No:** Look for language names on the text-translation screen. If another translation mode is open or the choices are missing, use Explore Help rather than guessing where to tap.

**Visual reference:** translate-languages-v1

**Safety note:** None.

### 3. Can you see your original language in the language list?

**Yes:** Choose the language your text is written in, not necessarily your native language. Tap its name. Back on the translation screen, tap the language you want the result in to open its list.

**No:** Your original language means the language your text is written in, which may differ from your native language. Read or scroll through the language list. If it offers a language search, you can use it. Ask Explore Help if you cannot find the language.

**Visual reference:** None; text-only.

**Safety note:** None.

### 4. Can you see the language you want the translation in?

**Yes:** Tap that language. Back on the translation screen, check the two language choices match your intended original and result languages.

**No:** Look through the language list for the name you need. If you cannot identify it, ask Explore Help before continuing.

**Visual reference:** None; text-only.

**Safety note:** None.

### 5. Can you find the area for entering text?

**Yes:** Tap that area to bring up the keyboard. Type a short practice sentence. Look for the translation to appear; if the app offers a Translate control, use it if needed.

**No:** Look for an empty text-entry area or a prompt to enter text on the translation screen. If you cannot find one, ask Explore Help; do not tap unrelated controls.

**Visual reference:** None; text-only.

**Safety note:** Use a practice sentence without passwords or private details.

### 6. Can you see a translated result for your practice sentence?

**Yes:** You can read the translation or tap the sound button, if available, to hear it spoken aloud.

**No:** Check the chosen languages and whether your practice text is present. If the result is still missing, use Explore Help to check what the app shows. Do not assume missing output means you must restart your phone.

**Visual reference:** translate-result-v1

**Safety note:** A displayed translation is not a guarantee of accuracy. For important health, legal or financial information, seek qualified language help.

## Review and remaining limitations

The reference wording is approved; CMS setup, code review and deployment approval remain outstanding. Real iPhone/Android, screen-reader and learner-comprehension testing are pending. Source review does not establish current screen identity or outcome correctness. Matching intentionally favors AI fallback for unrecognized phrasing or specialized requests. Curated-language coverage is English only. The optional snapshot metadata preserves content provenance, not a guarantee of instructional accuracy. No live AI generations, database tests/migrations, commits, pushes or deployments are part of this implementation.

Offline validation results are reported in the delivery message. Existing regression suites cover Help isolation, legacy signatures, overview progress preservation, Saved Guide reopening and automatic resume.
