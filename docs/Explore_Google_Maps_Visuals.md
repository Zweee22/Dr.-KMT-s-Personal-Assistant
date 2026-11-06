# Google Maps visual MVP integration (local)

## Approved files and stable production IDs

The owner explicitly approved Destination Search candidate v2 and Route Overview candidate v3 for MVP integration. Their bytes were copied unchanged; candidate revision numbers and first-production asset versions are separate.

| Production ID / public path | Approved source under `design/explore-visuals/candidates/google-maps/` | SHA-256 |
| --- | --- | --- |
| `maps-destination-entry-v1` / `/explore-visuals/maps-destination-entry-v1.png` | `maps-destination-search-candidate-v2.png` | `092e98c86eec847693a0099b568a2204f0098d9e338845f4b5ff374c4523f310` |
| `maps-route-overview-v1` / `/explore-visuals/maps-route-overview-v1.png` | `maps-route-overview-candidate-v3.png` | `32b9123e62cf6b59f0924fc53bd47ff787fe6dc0a01907be86487d57483f8e5c` |

Both PNGs are 1448×1086 (4:3), English-only and unchanged from the approved appearances. The existing viewer supplies the localized example-screen notice and proportional 4:3 frame. Their alt descriptions remain English/Burmese. No screenshot, reference file, location-settings screen or Maps app icon was copied into production.

## Source, approval and scope

Source references were owner-provided iPhone crops, inspected on 6 November 2026. Original screenshot collection dates, exact OS/app versions and independent screenshot rights were not supplied. Destination Search generation used `Search bar.jpg`; Route Overview used `Direction.jpg` and `Mode of travel.jpg`, then targeted revisions. Sensitive location/recents and settings captures were excluded from generation. Original references remain unchanged and Git-ignored. Generation prompts and earlier review history remain in the candidate notes; the asset register records the current approval/integration decision.

The images were created with built-in image generation as fictional examples, not exact screenshots, verified routes or official Google artwork. No real map tiles or personal locations were deliberately composited; generation and visual inspection do not establish training-data provenance. Google Maps naming/control resemblance is for instructional identification within the owner's thesis MVP, not an endorsement or blanket trademark license. Owner design/integration approval is not individual written permission from Google. Broader reuse still needs its own rights/attribution assessment under Google's [Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/). Raw screenshots themselves remain unapproved for publication.

Manifest review date: 2026-11-06. Review-by date: 2027-02-06, at which point existing eligibility rules fail closed until reviewed. New compatible layout revisions must not repurpose these IDs for different meanings.

## Minimal semantic integration

- `google-maps` + `enter-destination`: primary action `search`, `type` or `tap` selects the destination-search example.
- `google-maps` + `review-route`: primary action `none` (reading/reviewing) or `tap` selects the route example.
- Unknown devices remain valid because these are generalized examples. Exact screenshot compatibility rules remain unchanged.
- The existing deterministic matcher is unchanged. No step-number binding, fixed guide or keyword matching was added. AI still generates instructions dynamically and the server chooses assets from validated tags.
- The generation prompt restricts these intents to their actual purposes. App opening, OS location permissions, physical travelling, turn-by-turn navigation and safety-only content must not receive these examples merely because Maps is mentioned. Uncertain metadata falls back to generic actions or text.
- Route Overview is explicitly a two-state diagram: destination details with Directions at lower left, then travel modes/route options after Directions. Its English transition and localized description do not suggest simultaneous controls. It is explanatory, not a real route or proof navigation has started. The prompt forbids treating it as one exact interface or repeating actions merely to fit the image.

The source registry is unchanged: existing official Maps/Wi-Fi retrieval checks still run independently, and unsourced steps retain their warning. An illustration is never evidence that a generated instruction was verified.

## Saved Guides and scope preservation

Existing signatures, snapshot versions and IDs are unchanged. Older guides without intent metadata remain valid and keep eligible generic visual references. They do not automatically acquire new Maps visuals. New saved references validate the stored ID itself, not today's winning match; missing, incompatible, withdrawn or expired references fall back to text. No stored row is rewritten.

Google Translate, Grab and generic fallbacks remain intact. No Uber, food, payment or booking tags/assets, new database objects, dependencies, viewer redesign or allowance behavior changes were introduced.

## Checks and remaining limitations

Focused tests verify exact approved hashes/dimensions, English/Burmese example notices/descriptions, exact app/intent/action matches, unknown devices, wrong apps/actions/intents, pending/withdrawn/stale compatibility, dynamically reordered steps, single existing AI admission and legacy/new Saved Guides behavior. Existing source, safety, Listen, navigation and active-guide resume coverage is retained.

Live AI intent choices remain probabilistic, and the simplified diagrams do not prove exact current app layouts, availability of all travel modes or actual route validity. Real iPhone/VoiceOver and live-generation checks remain outstanding. Public integration files exist locally, but no commit, push, deployment or migration was performed.

Local results: all 215 Node tests passed; standard TypeScript, ESLint, diff whitespace checks, production build and Sharp runtime/route-trace verification passed. Approved/copy byte hashes match. All nine earlier runtime asset files, source screenshots, candidate files, matching implementation and unrelated local files were checked unchanged. The PNGs are about 1.31 MB and 1.28 MB respectively; no recompression was performed to preserve approved bytes. Tests do not depend on ignored candidate files being present in a future checkout.
