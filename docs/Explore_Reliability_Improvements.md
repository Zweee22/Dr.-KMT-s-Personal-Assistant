# Explore reliability improvements — local evaluation

> Historical evaluation, superseded by the [current MVP scope and evaluation plan](Universal_Learning_Framework_v2.md). Physical household/gardening/measurement trials are retained as actual historical evidence, not current Explore requirements. The experimental numerical validator was removed. Original outputs and findings below have not been rewritten; historical release recommendations are not the current release decision.

Decision: further review/development before Production. Runtime safeguards materially improve known failure cases; they are not a semantic proof that arbitrary procedures are accurate.

## Root causes

The previous validator checked shape, character limits, permitted IDs and URL/markup exclusion, not instructional truth. Unknown-device requests previously received no documentation. Evidence input omitted platform applicability. Sources covered only Maps/Wi-Fi. Long prompts did not reliably enforce prerequisites, privacy distinctions or numerical accuracy. Retrieved-page markers were sometimes mistaken for broader procedural verification.

## Changes

- Existing bounded allowlisted retrieval now obtains both platform pages when device is unknown. Evidence includes labels and platform/scope. No operating system is inferred from that evidence. Exact URLs, redirect refusal, stream limits and deadlines remain.
- Runtime source-ID filtering excludes wrong-platform citations. For unknown-device steps, a single platform citation is dropped; both platform references are required for claimed common coverage. Wrong-app Maps references are dropped. This is applicability checking, not semantic fact checking.
- One fixed FTC online-shopping source was added. Initially, its full excerpt encouraged jurisdiction-specific generalizations. It now provides only bounded seller-check, connection-security, cost and record paragraphs; payment-method/legal-rights sections are omitted. If the security passage changes, the excerpt is withheld. Bills, rent and transfers do not receive shopping evidence.
- Server-owned English/Burmese first/last safety notes are added to recognized consequential requests using existing safetyNote fields. They cover relevant pre-confirmation details, legitimate information-entry channels, merchant trust versus encryption (payments), uncertain status and duplicate-payment prevention. They do not create a provider tutorial, extra guide steps or model calls. Booking notes permit official phone channels.
- Only exact copies of those trusted notes are deduplicated and placed once. Generated safety warnings are preserved. Overflow of existing 500-character bounds withholds the guide instead of truncating safety or adding an eleventh step.
- Narrow English direct-completion assertions and a known unsafe retry condition based only on absent confirmation are withheld through the existing unavailable response. These checks do not understand all paraphrases or Burmese assertions.
- A small length-conversion check detects clearly inconsistent explicitly paired metric/inch/foot values, including the observed 2 cm (1/2 inch). It supports common fractions and Burmese digits with Latin unit names. Ranges, isolated quantities, currencies, times, doses and general arithmetic/procedural claims are not verified. A 25% discrepancy threshold deliberately accepts rough equivalents; passing is not certification of precision. Inconsistency withholds the guide rather than silently rewriting a measurement.

## Enforced versus encouraged

For recognized commerce wording, the trusted safety-note presence and placement, field bounds and exact-note deduplication are deterministic. Known phrase/conversion failures and source-scope incompatibilities are rejected or stripped deterministically. Matching remains conservative as documented in the prior visual pass. URL validation is unchanged.

Task-risk detection is a small English/Burmese lexical router, not a universal classifier: alternative wordings can miss it and ambiguous commerce wording can receive extra caution. Broad procedural correctness, warning relevance, conciseness, permission preparation, exact UI accuracy and faithful application of source evidence remain model responsibilities. Neither matching source IDs nor retrieving both platform pages establishes that a sentence is supported.

## Compatibility and validation

232 automated tests, TypeScript, lint, production build/Sharp trace validation and diff checks passed. Tests cover source scope/fetch failures, guard placement/overflow/idempotence, false-positive examples, unsafe status/retry phrases, numerical mismatch and rough equivalents, endpoint signing/quota ordering, and signed Saved Guide persistence of localized notes/new source metadata. Existing resume, Listen, auth, visual and legacy tests pass.

No schema fields, database changes, dependencies, secrets, automatic guide history or additional application model calls were added. A guide withheld after generation still uses the existing single admitted request; there is no automatic retry or second model call. Reliability processing occurs only during new generation, before signing. Existing saved snapshots/signatures are not rewritten or reprocessed. Saved source checks remain historical. The same existing step safety notes are read by Listen and stored in manually saved guides/resume envelopes. No live database or real-device speech/auth test was run.

## Live method and results

18 actual English generations: 12 initially (three per task), followed by two payment-only rounds of three after observed failures. Requested gpt-4.1, resolved gpt-4.1-2025-04-14; max output 5000, store=false, default sampling, unchanged strict schema. Synthetic tasks, unknown device, blank country/clarification. Actual documentation retrieval was frozen once per task per round. No learner session, production data, daily allowance RPC or automatic generation retry was used. Model access used the existing local key without exposing it.

All 18 raw outputs passed parseGuide. Each also passed returned structural validation when generated. One intermediate payment advised retrying when no pending/completed charge was visible; the final policy now withholds that recorded output. That is a genuine discovered failure, not a passed safety sample.

The final reviewed corpus uses the nine unchanged non-payment generations from the initial round plus the three latest payment generations. All 12 raw outputs were replayed through the final reliability/source/matching functions without additional AI calls; all remain valid guides. Full raw/returned outputs from all 18 calls follow. This is not a blinded old/new comparison or a statistical reliability guarantee.

| Final task/run | Visible words | Steps | Raw validator | Final return | Visuals |
| --- | --- | --- | --- | --- | --- |
| How do I get walking directions to a nearby library using Google Maps? #1 | 215 | 6 | Pass | guide | google-maps-official-v1, maps-destination-entry-v1 |
| How do I get walking directions to a nearby library using Google Maps? #2 | 289 | 8 | Pass | guide | google-maps-official-v1, maps-destination-entry-v1 |
| How do I get walking directions to a nearby library using Google Maps? #3 | 294 | 7 | Pass | guide | google-maps-official-v1, maps-destination-entry-v1 |
| How do I wash my clothes using a washing machine? #1 | 387 | 7 | Pass | guide | Text only |
| How do I wash my clothes using a washing machine? #2 | 362 | 8 | Pass | guide | Text only |
| How do I wash my clothes using a washing machine? #3 | 307 | 6 | Pass | guide | Text only |
| How do I measure a table that is 120 cm long and express its length in inches? #1 | 148 | 4 | Pass | guide | Text only |
| How do I measure a table that is 120 cm long and express its length in inches? #2 | 149 | 5 | Pass | guide | Text only |
| How do I measure a table that is 120 cm long and express its length in inches? #3 | 140 | 4 | Pass | guide | Text only |
| How do I safely pay for something online? #1 | 434 | 7 | Pass | guide | action-search-v1, action-type-v1 |
| How do I safely pay for something online? #2 | 427 | 7 | Pass | guide | action-search-v1, action-type-v1 |
| How do I safely pay for something online? #3 | 384 | 7 | Pass | guide | action-search-v1, action-type-v1 |

## Quality review and remaining risks

- Maps: both real platform documents were retrieved; recognition and search examples appeared, while premature route/travel-mode steps remained text-only. Source IDs were filtered by platform applicability. Preparation/current-location explanation is still uneven, and positional claims may exceed actual evidence. No silent learner-device selection was made.
- Latest payments: all three include trusted pre-confirmation, channel/privacy, merchant-trust and status-before-retry safeguards. They distinguish card-form entry from disclosure, with no direct form-entry contradiction observed. The narrowed evidence avoided the earlier US-rights generalization. Generated prose still repeats some safeguards and includes assumptions about browser security indicators. Trusted notes cannot prove the remaining prose safe.
- Household task: preparation/actions/completion cues were present, with no irrelevant touchscreen visuals. Unsupported drum fill fractions, optional additives and broad temperature/cycle advice still appeared. No appliance manual or garment-specific evidence was supplied. These claims are not validated by the conversion gate.
- Quantities: all three reached approximately 47.24 inches for 120 cm. One calls the rounded coefficient 0.3937 exact; this precision claim is inaccurate and not detected by the narrow mismatch threshold. The actual resulting table length is appropriately approximate. This illustrates why validation must not imply numerical verification.
- Booking safeguards are covered by deterministic tests, not live booking generations in this pass. Burmese notes/routing/bounds and saved-language preservation are tested, but live Burmese quality/native review and real-device usability remain unverified.

Recommendation: review the runtime safeguards locally; do not call arbitrary-task instructions verified or deploy on technical checks alone. The next focused improvement is context/evidence for model-dependent physical procedures and numerical precision, not another broad prompt expansion.

References: [FTC online-shopping source](https://consumer.ftc.gov/articles/online-shopping) and [Google Maps directions](https://support.google.com/maps/answer/144339?hl=en). No source is represented as verifying the entire guide.

## Full actual outputs

Raw model JSON and returned guide text are shown for every call. Initial outputs retain then-current weaknesses; the final reviewed corpus is identified above. No fabricated outputs or selected best runs.

### Initial evidence/safety round

#### How do I get walking directions to a nearby library using Google Maps? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Get Walking Directions to a Nearby Library Using Google Maps",
  "notice": "These instructions work for both Android phones and iPhones if you already have the Google Maps app installed. If not, you’ll need to download it from your device’s app store.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Open the Google Maps App",
      "instruction": "Find and tap the Google Maps app icon on your phone or tablet to open it.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "open-app"
    },
    {
      "safetyNote": "",
      "heading": "Search for a Nearby Library",
      "instruction": "Tap the search bar at the top of the screen. Type in 'library' and press search or enter. Google Maps will show nearby libraries as pins on the map or in a list.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "search",
      "application": "google-maps",
      "visualIntent": "enter-destination"
    },
    {
      "safetyNote": "",
      "heading": "Select Your Desired Library",
      "instruction": "Review the search results and tap on the library you want to walk to. Details about the location should appear at the bottom of the screen.",
      "sourceIds": [],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Get Walking Directions",
      "instruction": "Tap the 'Directions' button, usually found at the bottom left or in the details window. On the next screen, make sure the walking icon (a person walking) is chosen at the top. If not, tap it once.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before you start following the directions, be sure to remain aware of your surroundings. Follow sidewalks, crossings, and any posted signs for your safety.",
      "heading": "Begin Navigation and Follow Directions",
      "instruction": "Review the suggested walking route, noting the estimated time and distance. When ready, tap the 'Start' button to begin step-by-step walking directions. Follow the on-screen instructions as you walk.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Arrival",
      "instruction": "You’ll know you’ve arrived when Google Maps indicates you are at your destination and the directions end. Look for the library sign or address to confirm.",
      "sourceIds": [],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions work for both Android phones and iPhones if you already have the Google Maps app installed. If not, you’ll need to download it from your device’s app store.

1. **Open the Google Maps App**

   Find and tap the Google Maps app icon on your phone or tablet to open it.

   Sources: maps-android, maps-iphone; visual: google-maps-official-v1.

2. **Search for a Nearby Library**

   Tap the search bar at the top of the screen. Type in 'library' and press search or enter. Google Maps will show nearby libraries as pins on the map or in a list.

   Sources: maps-android, maps-iphone; visual: maps-destination-entry-v1.

3. **Select Your Desired Library**

   Review the search results and tap on the library you want to walk to. Details about the location should appear at the bottom of the screen.

   Sources: none; visual: text only.

4. **Get Walking Directions**

   Tap the 'Directions' button, usually found at the bottom left or in the details window. On the next screen, make sure the walking icon (a person walking) is chosen at the top. If not, tap it once.

   Sources: maps-android, maps-iphone; visual: text only.

5. **Begin Navigation and Follow Directions**

   Review the suggested walking route, noting the estimated time and distance. When ready, tap the 'Start' button to begin step-by-step walking directions. Follow the on-screen instructions as you walk.

   **Safety:** Before you start following the directions, be sure to remain aware of your surroundings. Follow sidewalks, crossings, and any posted signs for your safety.

   Sources: maps-android, maps-iphone; visual: text only.

6. **Check Arrival**

   You’ll know you’ve arrived when Google Maps indicates you are at your destination and the directions end. Look for the library sign or address to confirm.

   Sources: none; visual: text only.

#### How do I get walking directions to a nearby library using Google Maps? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Get Walking Directions to a Nearby Library Using Google Maps",
  "notice": "These directions work for most smartphones and tablets with Google Maps. The order and appearance of buttons may vary slightly depending on your device. You do not need an account to get directions, but location permission is helpful for directions from your current spot.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Open Google Maps",
      "instruction": "Find and open the Google Maps app on your device. If you don't have it, look for 'Maps' or download 'Google Maps' from your app store.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "open-app"
    },
    {
      "safetyNote": "",
      "heading": "Search for a Nearby Library",
      "instruction": "Tap the search bar at the top of the screen. Type 'library' and then tap the 'Search' or magnifying glass icon. A list of nearby libraries should appear. If you have a specific library name, enter that instead.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "search",
      "application": "google-maps",
      "visualIntent": "enter-destination"
    },
    {
      "safetyNote": "",
      "heading": "Select Your Library",
      "instruction": "From the list or map, tap on the library you want to visit. A details screen with the library’s name and address will appear.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Get Directions",
      "instruction": "Tap the 'Directions' button, usually at the bottom or lower left of the library details screen.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Choose Walking as Your Travel Mode",
      "instruction": "At the top of the screen, tap the walking person icon (often labeled 'Walking') to show walking directions.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before you start walking, look at your route and review the total distance and estimated time. Stay alert to your surroundings while following directions, and always use sidewalks or safe paths.",
      "heading": "Start Navigation and Follow Directions",
      "instruction": "Review the displayed route on the map. To begin turn-by-turn guidance, tap 'Start' (or 'Go' on some devices). Follow the spoken or on-screen instructions as you walk.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check You Are on Route",
      "instruction": "As you walk, your location should appear as a moving blue dot on the map. Make sure the dot follows the highlighted walking path. If your dot drifts off the path, pause and check the map for the correct direction.",
      "sourceIds": [],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Arrive and Confirm Your Destination",
      "instruction": "You will see or hear a message when you have reached your library. Cross-check the library’s name and address on the building with your map’s info to make sure you are at the correct location.",
      "sourceIds": [],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These directions work for most smartphones and tablets with Google Maps. The order and appearance of buttons may vary slightly depending on your device. You do not need an account to get directions, but location permission is helpful for directions from your current spot.

1. **Open Google Maps**

   Find and open the Google Maps app on your device. If you don't have it, look for 'Maps' or download 'Google Maps' from your app store.

   Sources: maps-android, maps-iphone; visual: google-maps-official-v1.

2. **Search for a Nearby Library**

   Tap the search bar at the top of the screen. Type 'library' and then tap the 'Search' or magnifying glass icon. A list of nearby libraries should appear. If you have a specific library name, enter that instead.

   Sources: maps-android, maps-iphone; visual: maps-destination-entry-v1.

3. **Select Your Library**

   From the list or map, tap on the library you want to visit. A details screen with the library’s name and address will appear.

   Sources: maps-android, maps-iphone; visual: text only.

4. **Get Directions**

   Tap the 'Directions' button, usually at the bottom or lower left of the library details screen.

   Sources: maps-android, maps-iphone; visual: text only.

5. **Choose Walking as Your Travel Mode**

   At the top of the screen, tap the walking person icon (often labeled 'Walking') to show walking directions.

   Sources: maps-android, maps-iphone; visual: text only.

6. **Start Navigation and Follow Directions**

   Review the displayed route on the map. To begin turn-by-turn guidance, tap 'Start' (or 'Go' on some devices). Follow the spoken or on-screen instructions as you walk.

   **Safety:** Before you start walking, look at your route and review the total distance and estimated time. Stay alert to your surroundings while following directions, and always use sidewalks or safe paths.

   Sources: maps-android, maps-iphone; visual: text only.

7. **Check You Are on Route**

   As you walk, your location should appear as a moving blue dot on the map. Make sure the dot follows the highlighted walking path. If your dot drifts off the path, pause and check the map for the correct direction.

   Sources: none; visual: text only.

8. **Arrive and Confirm Your Destination**

   You will see or hear a message when you have reached your library. Cross-check the library’s name and address on the building with your map’s info to make sure you are at the correct location.

   Sources: none; visual: text only.

#### How do I get walking directions to a nearby library using Google Maps? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "Get Walking Directions to a Library Using Google Maps",
  "notice": "These instructions work on most smartphones and tablets with the Google Maps app. The steps shown do not use features specific to a particular device.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Prepare Your Device",
      "instruction": "Make sure your phone or tablet is turned on and connected to the internet. Open the Google Maps app. If Google Maps asks for permission to access your location, you may allow it to get directions from your current spot. This is usually helpful but not required to search for a library.",
      "sourceIds": [],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "open-app"
    },
    {
      "safetyNote": "",
      "heading": "Search for a Nearby Library",
      "instruction": "Tap the search bar at the top of the screen. Type 'library' and hit the search button or magnifying glass icon. Google Maps will show a list of nearby libraries on the map.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "search",
      "application": "google-maps",
      "visualIntent": "enter-destination"
    },
    {
      "safetyNote": "",
      "heading": "Choose the Library You Want to Visit",
      "instruction": "Look at the map or the list to pick the library you prefer. Tap the name or marker for that library to see more details such as its address and opening hours.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Get Directions",
      "instruction": "Tap the 'Directions' button, usually found at the bottom left or right of the screen. Google Maps may suggest travel options.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Select Walking Mode",
      "instruction": "Choose the walking icon (which looks like a person walking) from the travel options, usually at the top of the screen. This will show step-by-step walking instructions to the library.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before starting your walk, check the displayed directions and estimated time. Remain aware of your surroundings as you walk. Follow sidewalk signs and crosswalk instructions, even if your phone suggests otherwise.",
      "heading": "Review and Start Navigation",
      "instruction": "Look over the route shown, including the highlighted path and estimated arrival time. If everything looks correct, you may tap 'Start' to receive spoken or on-screen step-by-step directions as you walk.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "tap",
      "application": "google-maps",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Progress and Arrival",
      "instruction": "Watch for on-screen instructions and listen for any spoken directions. You are finished when Google Maps notifies you that you have arrived at your destination—the library. Double-check that the building and name match your intended destination.",
      "sourceIds": [
        "maps-android",
        "maps-iphone"
      ],
      "action": "none",
      "application": "google-maps",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** Get Walking Directions to a Library Using Google Maps

**Notice:** These instructions work on most smartphones and tablets with the Google Maps app. The steps shown do not use features specific to a particular device.

1. **Prepare Your Device**

   Make sure your phone or tablet is turned on and connected to the internet. Open the Google Maps app. If Google Maps asks for permission to access your location, you may allow it to get directions from your current spot. This is usually helpful but not required to search for a library.

   Sources: none; visual: google-maps-official-v1.

2. **Search for a Nearby Library**

   Tap the search bar at the top of the screen. Type 'library' and hit the search button or magnifying glass icon. Google Maps will show a list of nearby libraries on the map.

   Sources: maps-android, maps-iphone; visual: maps-destination-entry-v1.

3. **Choose the Library You Want to Visit**

   Look at the map or the list to pick the library you prefer. Tap the name or marker for that library to see more details such as its address and opening hours.

   Sources: maps-android, maps-iphone; visual: text only.

4. **Get Directions**

   Tap the 'Directions' button, usually found at the bottom left or right of the screen. Google Maps may suggest travel options.

   Sources: maps-android, maps-iphone; visual: text only.

5. **Select Walking Mode**

   Choose the walking icon (which looks like a person walking) from the travel options, usually at the top of the screen. This will show step-by-step walking instructions to the library.

   Sources: maps-android, maps-iphone; visual: text only.

6. **Review and Start Navigation**

   Look over the route shown, including the highlighted path and estimated arrival time. If everything looks correct, you may tap 'Start' to receive spoken or on-screen step-by-step directions as you walk.

   **Safety:** Before starting your walk, check the displayed directions and estimated time. Remain aware of your surroundings as you walk. Follow sidewalk signs and crosswalk instructions, even if your phone suggests otherwise.

   Sources: maps-android, maps-iphone; visual: text only.

7. **Check Progress and Arrival**

   Watch for on-screen instructions and listen for any spoken directions. You are finished when Google Maps notifies you that you have arrived at your destination—the library. Double-check that the building and name match your intended destination.

   Sources: maps-android, maps-iphone; visual: text only.

#### How do I safely pay for something online? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These steps follow US best practices for general online shopping safety. The guidance does not include local legal rights. Instructions suit most browsers and shopping apps.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Prepare: Check the Seller’s Trustworthiness",
      "instruction": "Before buying, search for the product and seller using review and complaint websites to see what other people say. Use trusted review sources and read reviews carefully: some may be fake or paid. Type the seller’s name plus words like 'complaint' or 'scam' in a search engine to check their reputation.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "search",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Prepare: Review Product Details and Return Policy",
      "instruction": "Carefully read the full product description and the seller’s return/refund policy. Check for extra fees such as shipping, taxes, or restocking charges. Make sure you understand the total cost and terms of the sale.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Choose a Secure Payment Method",
      "instruction": "Select 'credit card' as your payment method if possible. Credit cards offer better dispute options if something goes wrong. Avoid paying through gift cards, wire transfers, cryptocurrencies, or payment apps that the seller insists on. These methods often make it hard to get your money back if there’s a problem.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Shopping Site’s Connection Security",
      "instruction": "Before entering your card details, look for an indication that your connection to the website is encrypted. Most browsers show a padlock or say 'secure.' This means your details are transmitted safely, but it does NOT guarantee the seller is trustworthy. Always check the seller separately.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before confirming your payment, review the item, service, total price, recipient (seller), dates, and any extra fees. Only enter card numbers and security codes in the checkout form on the legitimate website or app—never in text messages, emails, phone calls, or here.",
      "heading": "Enter Your Payment Details Carefully",
      "instruction": "Type your credit card details directly into the checkout form on the seller’s website or app. Review all payment information for accuracy before confirming. Remember: an encrypted connection does not prove you can trust the seller—this only protects your details as they are sent.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Save Confirmation and Receipts",
      "instruction": "After you pay, save the receipt, any order-confirmation emails or text messages, and note the seller’s website, what you ordered, the purchase date, and the seller’s return policy. Keep this information until you receive the product and are satisfied with it.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Completion Check: Confirm Your Order Status",
      "instruction": "Check the order-tracking page or confirmation email to make sure the payment went through and your order is being processed. If you do not see confirmation or a tracking option, contact the seller. If the status is unclear, check with your credit card company before trying again to avoid duplicate payments.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These steps follow US best practices for general online shopping safety. The guidance does not include local legal rights. Instructions suit most browsers and shopping apps.

1. **Prepare: Check the Seller’s Trustworthiness**

   Before buying, search for the product and seller using review and complaint websites to see what other people say. Use trusted review sources and read reviews carefully: some may be fake or paid. Type the seller’s name plus words like 'complaint' or 'scam' in a search engine to check their reputation.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-search-v1.

2. **Prepare: Review Product Details and Return Policy**

   Carefully read the full product description and the seller’s return/refund policy. Check for extra fees such as shipping, taxes, or restocking charges. Make sure you understand the total cost and terms of the sale.

   Sources: payment-safety-ftc; visual: text only.

3. **Choose a Secure Payment Method**

   Select 'credit card' as your payment method if possible. Credit cards offer better dispute options if something goes wrong. Avoid paying through gift cards, wire transfers, cryptocurrencies, or payment apps that the seller insists on. These methods often make it hard to get your money back if there’s a problem.

   Sources: payment-safety-ftc; visual: text only.

4. **Check the Shopping Site’s Connection Security**

   Before entering your card details, look for an indication that your connection to the website is encrypted. Most browsers show a padlock or say 'secure.' This means your details are transmitted safely, but it does NOT guarantee the seller is trustworthy. Always check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

5. **Enter Your Payment Details Carefully**

   Type your credit card details directly into the checkout form on the seller’s website or app. Review all payment information for accuracy before confirming. Remember: an encrypted connection does not prove you can trust the seller—this only protects your details as they are sent.

   **Safety:** Before confirming your payment, review the item, service, total price, recipient (seller), dates, and any extra fees. Only enter card numbers and security codes in the checkout form on the legitimate website or app—never in text messages, emails, phone calls, or here.

   Sources: payment-safety-ftc; visual: action-type-v1.

6. **Save Confirmation and Receipts**

   After you pay, save the receipt, any order-confirmation emails or text messages, and note the seller’s website, what you ordered, the purchase date, and the seller’s return policy. Keep this information until you receive the product and are satisfied with it.

   Sources: payment-safety-ftc; visual: text only.

7. **Completion Check: Confirm Your Order Status**

   Check the order-tracking page or confirmation email to make sure the payment went through and your order is being processed. If you do not see confirmation or a tracking option, contact the seller. If the status is unclear, check with your credit card company before trying again to avoid duplicate payments.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: payment-safety-ftc; visual: text only.

#### How do I safely pay for something online? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These steps provide general safety guidance for paying online. Device-specific actions may differ depending on your computer, tablet, or smartphone.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Find a Trustworthy Seller",
      "instruction": "Read reviews from multiple trusted sources to learn whether the seller is reliable. Use expert review sites and real customer feedback. Search for the seller’s name along with words like 'complaint' or 'scam' to see others’ experiences.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Product and Return Policies",
      "instruction": "Carefully read the product description and the website’s return, refund, and delivery policies. Note any details about shipping costs, restocking fees, or conditions for returns, especially for sale or clearance items.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Prepare to Pay with a Credit Card",
      "instruction": "Use a credit card to pay if possible, as it offers extra protection if there is a problem with your purchase. Avoid sellers who only accept gift cards, wire transfers, payment apps, or cryptocurrency, as these are difficult to recover if there is a scam.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Encrypted Connection",
      "instruction": "Before entering your payment information, look for signs that your connection is secure, such as a padlock symbol near the website address. This helps protect your information while it is sent, but remember: a secure connection does not guarantee the seller is trustworthy. Always check the seller separately.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.",
      "heading": "Enter Payment in the Seller’s Form",
      "instruction": "Enter your card details—including the security code—only in the official order form of the legitimate seller’s website or app. Never share this information in a message, email, or phone call, and never enter it into Care Companion.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Purchase Details",
      "instruction": "Before confirming payment, double-check that the recipient, items or services, quantity, total cost (including fees and shipping), and relevant dates are correct. Only proceed if everything matches your expectations.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep a Record of Your Purchase",
      "instruction": "Save a copy of your order confirmation, the website name, the items you ordered, the date, the price, and any emails or receipts you receive.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Bank or Credit Card Statement",
      "instruction": "After payment, review your statement to confirm you were charged the correct amount and only once for the purchase. If anything is wrong, contact your card company right away to ask about your options.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These steps provide general safety guidance for paying online. Device-specific actions may differ depending on your computer, tablet, or smartphone.

1. **Find a Trustworthy Seller**

   Read reviews from multiple trusted sources to learn whether the seller is reliable. Use expert review sites and real customer feedback. Search for the seller’s name along with words like 'complaint' or 'scam' to see others’ experiences.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

2. **Check Product and Return Policies**

   Carefully read the product description and the website’s return, refund, and delivery policies. Note any details about shipping costs, restocking fees, or conditions for returns, especially for sale or clearance items.

   Sources: payment-safety-ftc; visual: text only.

3. **Prepare to Pay with a Credit Card**

   Use a credit card to pay if possible, as it offers extra protection if there is a problem with your purchase. Avoid sellers who only accept gift cards, wire transfers, payment apps, or cryptocurrency, as these are difficult to recover if there is a scam.

   Sources: payment-safety-ftc; visual: text only.

4. **Check for Encrypted Connection**

   Before entering your payment information, look for signs that your connection is secure, such as a padlock symbol near the website address. This helps protect your information while it is sent, but remember: a secure connection does not guarantee the seller is trustworthy. Always check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

5. **Enter Payment in the Seller’s Form**

   Enter your card details—including the security code—only in the official order form of the legitimate seller’s website or app. Never share this information in a message, email, or phone call, and never enter it into Care Companion.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-type-v1.

6. **Review Purchase Details**

   Before confirming payment, double-check that the recipient, items or services, quantity, total cost (including fees and shipping), and relevant dates are correct. Only proceed if everything matches your expectations.

   Sources: payment-safety-ftc; visual: text only.

7. **Keep a Record of Your Purchase**

   Save a copy of your order confirmation, the website name, the items you ordered, the date, the price, and any emails or receipts you receive.

   Sources: payment-safety-ftc; visual: text only.

8. **Check Bank or Credit Card Statement**

   After payment, review your statement to confirm you were charged the correct amount and only once for the purchase. If anything is wrong, contact your card company right away to ask about your options.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: payment-safety-ftc; visual: text only.

#### How do I safely pay for something online? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "This guide explains how to check a seller, use a secure form and complete payment safely without assuming a specific device, region or account. Encryption or a padlock does not prove a seller is trustworthy—review the seller separately before entering payments.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Check the Seller’s Reputation",
      "instruction": "Before you buy, look up information about the online seller. Read a few different reviews and experiences from other shoppers on reputable sites. Search for the product or seller's name with words like \"complaint\" or \"scam\" to see if others have had problems. Always be cautious if the deal seems too good to be true.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Return and Refund Policies",
      "instruction": "Find and read the seller’s return and refund policies. Check who pays shipping if you need to send something back, how many days you have to return items, and if there are any fees. Make sure you understand how to contact the seller if there is a problem.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Make Sure the Checkout Page Is Encrypted",
      "instruction": "When you are ready to pay, check that the payment page uses encryption to protect your information. Although often shown by a padlock icon or https at the start of the web address, this only protects your data during the transaction and does NOT prove the site or seller is trustworthy. Only enter payment details after you have confirmed you are on the correct site.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Pay by Credit Card When Possible",
      "instruction": "On the payment page, select credit card as your payment method if you have the option. Credit cards usually give you better protection against scams or mistakes. Do not pay with gift cards, wire transfers, or cryptocurrency—these methods are often used in scams and are very hard to recover.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.",
      "heading": "Enter Payment Information Responsibly",
      "instruction": "Carefully enter your credit card details only into the checkout form on the secure site—not by message, email, or call. Double check the item, price, delivery date, and all information are correct before you confirm your payment. Card security codes are for forms, not for sharing with people.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep a Record of Your Purchase",
      "instruction": "After you pay, save a copy of your order confirmation, payment receipt, and any messages from the seller. Write down the order details, the seller’s contact information, and when the item is expected to arrive. Check your credit card statement to make sure only the correct amount was charged.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Status of Your Order",
      "instruction": "After ordering, look for shipping or tracking information to watch your order’s progress. If you do not receive your order or something is wrong, contact the seller first. If you paid by credit card and cannot resolve the problem, contact your card provider to dispute the charge according to their instructions.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** This guide explains how to check a seller, use a secure form and complete payment safely without assuming a specific device, region or account. Encryption or a padlock does not prove a seller is trustworthy—review the seller separately before entering payments.

1. **Check the Seller’s Reputation**

   Before you buy, look up information about the online seller. Read a few different reviews and experiences from other shoppers on reputable sites. Search for the product or seller's name with words like "complaint" or "scam" to see if others have had problems. Always be cautious if the deal seems too good to be true.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

2. **Review Return and Refund Policies**

   Find and read the seller’s return and refund policies. Check who pays shipping if you need to send something back, how many days you have to return items, and if there are any fees. Make sure you understand how to contact the seller if there is a problem.

   Sources: payment-safety-ftc; visual: text only.

3. **Make Sure the Checkout Page Is Encrypted**

   When you are ready to pay, check that the payment page uses encryption to protect your information. Although often shown by a padlock icon or https at the start of the web address, this only protects your data during the transaction and does NOT prove the site or seller is trustworthy. Only enter payment details after you have confirmed you are on the correct site.

   Sources: payment-safety-ftc; visual: text only.

4. **Pay by Credit Card When Possible**

   On the payment page, select credit card as your payment method if you have the option. Credit cards usually give you better protection against scams or mistakes. Do not pay with gift cards, wire transfers, or cryptocurrency—these methods are often used in scams and are very hard to recover.

   Sources: payment-safety-ftc; visual: text only.

5. **Enter Payment Information Responsibly**

   Carefully enter your credit card details only into the checkout form on the secure site—not by message, email, or call. Double check the item, price, delivery date, and all information are correct before you confirm your payment. Card security codes are for forms, not for sharing with people.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

6. **Keep a Record of Your Purchase**

   After you pay, save a copy of your order confirmation, payment receipt, and any messages from the seller. Write down the order details, the seller’s contact information, and when the item is expected to arrive. Check your credit card statement to make sure only the correct amount was charged.

   Sources: payment-safety-ftc; visual: text only.

7. **Check the Status of Your Order**

   After ordering, look for shipping or tracking information to watch your order’s progress. If you do not receive your order or something is wrong, contact the seller first. If you paid by credit card and cannot resolve the problem, contact your card provider to dispute the charge according to their instructions.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: payment-safety-ftc; visual: text only.

#### How do I wash my clothes using a washing machine? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Wash Clothes Using a Washing Machine",
  "notice": "These are general instructions for household front- or top-loading washing machines. Your machine may have slightly different controls or labels; check the main buttons and settings for names like 'Start', 'Wash', or 'Program'.",
  "question": "",
  "steps": [
    {
      "safetyNote": "Plug the machine into a working outlet. If using a top-loader, keep hair and loose clothing away from the open drum. Do not reach into the drum while the machine is spinning.",
      "heading": "Sort and Prepare Clothes",
      "instruction": "Separate your clothes by color: wash whites, light colors, and dark colors separately to prevent colors from running. Check all pockets for items like tissues or coins, and close zippers or hooks to avoid damaging other clothes. Read clothing labels if you're unsure whether they are washable or need special care.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Do not overload the machine. The drum should not be packed tightly.",
      "heading": "Load the Machine",
      "instruction": "Open the machine door or lid. Place the sorted clothes loosely inside, filling about two-thirds of the drum if possible. Close the door or lid securely before starting.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Add Detergent",
      "instruction": "Use the scoop or cap to add the recommended amount of laundry detergent. Place the detergent into the detergent drawer, or directly into the drum if your machine allows. If you are using wash booster or fabric softener, you can add it to the labeled compartment. Check the detergent packaging for exact amounts.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Select a Wash Program",
      "instruction": "On the machine's control panel, turn the program selector or press the button to choose a wash cycle. For everyday clothes, pick a regular wash (sometimes called 'Normal', 'Cotton', or 'Daily'). Use 'Delicate' or 'Wool' cycles for special fabrics. Adjust the water temperature if needed: cold water for most colors, warm for whites or heavily soiled items.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Start the Wash",
      "instruction": "Press the 'Start' or 'Wash' button to begin the cycle. The machine should make a sound or display a light to show it is running. Some machines lock the door for safety. Wait for the machine to finish before trying to open the door.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Wait for the drum to stop spinning completely and any lights indicating 'Door Locked' or 'In use' to turn off before opening.",
      "heading": "Unload Clean Clothes",
      "instruction": "Once the cycle has finished, open the door or lid. Take out the clothes promptly to prevent wrinkles and musty smells. Check the drum for any small items left behind.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Result",
      "instruction": "Feel your clothes to make sure they are clean and have been rinsed. If any soap remains or clothes feel soapy, run a rinse cycle. Hang up or dry your clothes according to the care label.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Wash Clothes Using a Washing Machine

**Notice:** These are general instructions for household front- or top-loading washing machines. Your machine may have slightly different controls or labels; check the main buttons and settings for names like 'Start', 'Wash', or 'Program'.

1. **Sort and Prepare Clothes**

   Separate your clothes by color: wash whites, light colors, and dark colors separately to prevent colors from running. Check all pockets for items like tissues or coins, and close zippers or hooks to avoid damaging other clothes. Read clothing labels if you're unsure whether they are washable or need special care.

   **Safety:** Plug the machine into a working outlet. If using a top-loader, keep hair and loose clothing away from the open drum. Do not reach into the drum while the machine is spinning.

   Sources: none; visual: text only.

2. **Load the Machine**

   Open the machine door or lid. Place the sorted clothes loosely inside, filling about two-thirds of the drum if possible. Close the door or lid securely before starting.

   **Safety:** Do not overload the machine. The drum should not be packed tightly.

   Sources: none; visual: text only.

3. **Add Detergent**

   Use the scoop or cap to add the recommended amount of laundry detergent. Place the detergent into the detergent drawer, or directly into the drum if your machine allows. If you are using wash booster or fabric softener, you can add it to the labeled compartment. Check the detergent packaging for exact amounts.

   Sources: none; visual: text only.

4. **Select a Wash Program**

   On the machine's control panel, turn the program selector or press the button to choose a wash cycle. For everyday clothes, pick a regular wash (sometimes called 'Normal', 'Cotton', or 'Daily'). Use 'Delicate' or 'Wool' cycles for special fabrics. Adjust the water temperature if needed: cold water for most colors, warm for whites or heavily soiled items.

   Sources: none; visual: text only.

5. **Start the Wash**

   Press the 'Start' or 'Wash' button to begin the cycle. The machine should make a sound or display a light to show it is running. Some machines lock the door for safety. Wait for the machine to finish before trying to open the door.

   Sources: none; visual: text only.

6. **Unload Clean Clothes**

   Once the cycle has finished, open the door or lid. Take out the clothes promptly to prevent wrinkles and musty smells. Check the drum for any small items left behind.

   **Safety:** Wait for the drum to stop spinning completely and any lights indicating 'Door Locked' or 'In use' to turn off before opening.

   Sources: none; visual: text only.

7. **Check the Result**

   Feel your clothes to make sure they are clean and have been rinsed. If any soap remains or clothes feel soapy, run a rinse cycle. Hang up or dry your clothes according to the care label.

   Sources: none; visual: text only.

#### How do I wash my clothes using a washing machine? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Wash Clothes Using a Washing Machine",
  "notice": "If your machine has unusual controls, check its label or instructions for model-specific steps. This guide covers common household washing machines.",
  "question": "",
  "steps": [
    {
      "safetyNote": "If you use strong laundry detergents, keep them away from children and pets.",
      "heading": "Prepare: Sort Your Laundry",
      "instruction": "Separate clothes by color (for example, whites, darks, and colors) and by fabric type if possible. Check pockets for items like tissues or coins, and close zippers or buttons to protect your clothes.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check and Prepare the Machine",
      "instruction": "Make sure the washing machine drum is empty before adding your laundry. If the machine is dirty or smells musty, wipe the inside gently with a clean cloth.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Place Clothes into the Drum",
      "instruction": "Put your sorted load of clothes into the washing machine drum. Leave some space on top; do not overfill the machine so the clothes can move freely.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Use only the recommended amount of detergent for your load size and the type of machine.",
      "heading": "Add Detergent and Optional Additives",
      "instruction": "Add laundry detergent to the correct compartment (usually labeled with a scoop or picture). Use only fabric softener or bleach if your machine and the label on your clothes allow it.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "If a power cord or water connection appears damaged, do not start the machine—have it inspected for safety.",
      "heading": "Select Wash Settings",
      "instruction": "Close the machine door or lid securely. Use the control dial or panel to select a wash cycle by fabric type or as recommended on the clothing tags (for example, 'Cotton', 'Delicates', or 'Quick Wash'). Adjust water temperature and spin speed if needed.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Start the Washing Machine",
      "instruction": "Press the 'Start' or 'On' button. You should hear water entering the machine and the drum slowly turning as the wash begins. Listen or watch for movement as a sign the machine has started properly.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Do not try to open the machine door during the wash cycle. Wait until it stops and any lock indicators switch off.",
      "heading": "Wait for the Wash to Finish",
      "instruction": "Allow the washing machine to run through the entire wash and spin cycle. Modern machines often display the time remaining or signal with a beep when finished.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Remove Clothes and Check Completion",
      "instruction": "Once the cycle is finished and the door can be opened, carefully remove the clothes from the drum. Check that the clothes are clean and that nothing remains inside, including small items.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Wash Clothes Using a Washing Machine

**Notice:** If your machine has unusual controls, check its label or instructions for model-specific steps. This guide covers common household washing machines.

1. **Prepare: Sort Your Laundry**

   Separate clothes by color (for example, whites, darks, and colors) and by fabric type if possible. Check pockets for items like tissues or coins, and close zippers or buttons to protect your clothes.

   **Safety:** If you use strong laundry detergents, keep them away from children and pets.

   Sources: none; visual: text only.

2. **Check and Prepare the Machine**

   Make sure the washing machine drum is empty before adding your laundry. If the machine is dirty or smells musty, wipe the inside gently with a clean cloth.

   Sources: none; visual: text only.

3. **Place Clothes into the Drum**

   Put your sorted load of clothes into the washing machine drum. Leave some space on top; do not overfill the machine so the clothes can move freely.

   Sources: none; visual: text only.

4. **Add Detergent and Optional Additives**

   Add laundry detergent to the correct compartment (usually labeled with a scoop or picture). Use only fabric softener or bleach if your machine and the label on your clothes allow it.

   **Safety:** Use only the recommended amount of detergent for your load size and the type of machine.

   Sources: none; visual: text only.

5. **Select Wash Settings**

   Close the machine door or lid securely. Use the control dial or panel to select a wash cycle by fabric type or as recommended on the clothing tags (for example, 'Cotton', 'Delicates', or 'Quick Wash'). Adjust water temperature and spin speed if needed.

   **Safety:** If a power cord or water connection appears damaged, do not start the machine—have it inspected for safety.

   Sources: none; visual: text only.

6. **Start the Washing Machine**

   Press the 'Start' or 'On' button. You should hear water entering the machine and the drum slowly turning as the wash begins. Listen or watch for movement as a sign the machine has started properly.

   Sources: none; visual: text only.

7. **Wait for the Wash to Finish**

   Allow the washing machine to run through the entire wash and spin cycle. Modern machines often display the time remaining or signal with a beep when finished.

   **Safety:** Do not try to open the machine door during the wash cycle. Wait until it stops and any lock indicators switch off.

   Sources: none; visual: text only.

8. **Remove Clothes and Check Completion**

   Once the cycle is finished and the door can be opened, carefully remove the clothes from the drum. Check that the clothes are clean and that nothing remains inside, including small items.

   Sources: none; visual: text only.

#### How do I wash my clothes using a washing machine? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Wash Clothes Using a Washing Machine",
  "notice": "These instructions are for a typical home washing machine. Settings and labels may vary. For best results, check your machine’s user manual or on-machine instructions, as well as any labels on your clothing.",
  "question": "",
  "steps": [
    {
      "safetyNote": "Unplug the machine before inspecting the inside or removing stuck items. Avoid overloading: Heavy loads can damage the machine or leave clothes unwashed.",
      "heading": "Prepare Your Laundry and Machine",
      "instruction": "Sort your clothes by color and fabric type (e.g., separate whites, darks, and delicate fabrics). Check the clothing care labels for special requirements. Empty all pockets, fasten zippers and close hooks to prevent damage. Place your sorted clothes evenly in the drum, making sure not to overload the washing machine.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Add Detergent",
      "instruction": "Add the appropriate amount of laundry detergent to the detergent drawer or directly into the drum, depending on your machine’s design. Use a measuring cup if needed, and follow the instructions on the detergent packaging. For fabric softener, add it to the correct compartment if you use it.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Choose the Wash Settings",
      "instruction": "Close the machine door firmly. Select the correct wash cycle based on your clothes (for example: 'Cotton', 'Delicates', 'Quick Wash'). Adjust water temperature and spin speed as recommended on your clothing labels. Use cold water for most colors to save energy and prevent fading.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Start the Washing Machine",
      "instruction": "Press the 'Start' or 'On' button to begin the wash. You may hear water filling and the drum turning. The door will likely lock automatically for safety.",
      "sourceIds": [],
      "action": "tap",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Wait for the machine to stop moving or the door to unlock before opening. Wet floors can be slippery. Take care handling heavy or tangled items.",
      "heading": "Unload Your Laundry Safely",
      "instruction": "Wait until the washing cycle ends and the door unlocks. Open the door, and carefully remove the clothes. Check that the drum is empty—you might find small items stuck inside.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Your Washed Clothes",
      "instruction": "Check if your clothes look and smell clean. If you find detergent residue or heavy stains that remain, you may need to wash those items again. Hang or dry your clothes according to their care labels.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Wash Clothes Using a Washing Machine

**Notice:** These instructions are for a typical home washing machine. Settings and labels may vary. For best results, check your machine’s user manual or on-machine instructions, as well as any labels on your clothing.

1. **Prepare Your Laundry and Machine**

   Sort your clothes by color and fabric type (e.g., separate whites, darks, and delicate fabrics). Check the clothing care labels for special requirements. Empty all pockets, fasten zippers and close hooks to prevent damage. Place your sorted clothes evenly in the drum, making sure not to overload the washing machine.

   **Safety:** Unplug the machine before inspecting the inside or removing stuck items. Avoid overloading: Heavy loads can damage the machine or leave clothes unwashed.

   Sources: none; visual: text only.

2. **Add Detergent**

   Add the appropriate amount of laundry detergent to the detergent drawer or directly into the drum, depending on your machine’s design. Use a measuring cup if needed, and follow the instructions on the detergent packaging. For fabric softener, add it to the correct compartment if you use it.

   Sources: none; visual: text only.

3. **Choose the Wash Settings**

   Close the machine door firmly. Select the correct wash cycle based on your clothes (for example: 'Cotton', 'Delicates', 'Quick Wash'). Adjust water temperature and spin speed as recommended on your clothing labels. Use cold water for most colors to save energy and prevent fading.

   Sources: none; visual: text only.

4. **Start the Washing Machine**

   Press the 'Start' or 'On' button to begin the wash. You may hear water filling and the drum turning. The door will likely lock automatically for safety.

   Sources: none; visual: text only.

5. **Unload Your Laundry Safely**

   Wait until the washing cycle ends and the door unlocks. Open the door, and carefully remove the clothes. Check that the drum is empty—you might find small items stuck inside.

   **Safety:** Wait for the machine to stop moving or the door to unlock before opening. Wet floors can be slippery. Take care handling heavy or tangled items.

   Sources: none; visual: text only.

6. **Check Your Washed Clothes**

   Check if your clothes look and smell clean. If you find detergent residue or heavy stains that remain, you may need to wash those items again. Hang or dry your clothes according to their care labels.

   Sources: none; visual: text only.

#### How do I measure a table that is 120 cm long and express its length in inches? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Measure a Table 120 cm Long and Express Its Length in Inches",
  "notice": "You only need a measuring tape or ruler marked in centimeters if you want to check the length yourself. If the size is given as 120 cm, you can convert it directly without re-measuring. No app or device is required for this conversion.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Prepare Materials (Optional)",
      "instruction": "If you want to confirm the table's length, find a measuring tape or ruler that shows centimeters (cm) along its edge. Make sure the table is easy to access.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Measure the Length (If Needed)",
      "instruction": "Place the measuring tape or ruler along the longest edge of the table. Read the number at the end of the table. If it matches 120 cm, you can use that value for conversion. If not, note the actual centimeter measurement.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Convert Centimeters to Inches",
      "instruction": "To convert centimeters to inches, divide the centimeter number by 2.54. (For this table: 120 divided by 2.54 equals approximately 47.24.)",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Your Result",
      "instruction": "After dividing 120 by 2.54, you should get about 47.24 inches. If your device has a calculator, you can enter 120, press the division (÷) button, then type 2.54 and press equals (=). Check that your result is close to 47.24 inches.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Measure a Table 120 cm Long and Express Its Length in Inches

**Notice:** You only need a measuring tape or ruler marked in centimeters if you want to check the length yourself. If the size is given as 120 cm, you can convert it directly without re-measuring. No app or device is required for this conversion.

1. **Prepare Materials (Optional)**

   If you want to confirm the table's length, find a measuring tape or ruler that shows centimeters (cm) along its edge. Make sure the table is easy to access.

   Sources: none; visual: text only.

2. **Measure the Length (If Needed)**

   Place the measuring tape or ruler along the longest edge of the table. Read the number at the end of the table. If it matches 120 cm, you can use that value for conversion. If not, note the actual centimeter measurement.

   Sources: none; visual: text only.

3. **Convert Centimeters to Inches**

   To convert centimeters to inches, divide the centimeter number by 2.54. (For this table: 120 divided by 2.54 equals approximately 47.24.)

   Sources: none; visual: text only.

4. **Check Your Result**

   After dividing 120 by 2.54, you should get about 47.24 inches. If your device has a calculator, you can enter 120, press the division (÷) button, then type 2.54 and press equals (=). Check that your result is close to 47.24 inches.

   Sources: none; visual: text only.

#### How do I measure a table that is 120 cm long and express its length in inches? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Measure a 120 cm Table and Convert Its Length to Inches",
  "notice": "No app or device-specific tools are required for this task. To convert centimeters to inches, use a standard conversion factor.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Check Your Table’s Length",
      "instruction": "Verify that the table’s length is indeed 120 centimeters. If you have not yet measured it, use a measuring tape or ruler that shows centimeters to measure along the longest edge of the table.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Understand the Conversion Factor",
      "instruction": "To change a number from centimeters to inches, divide the centimeters by 2.54. This is because 1 inch is the same as 2.54 centimeters.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Convert Centimeters to Inches",
      "instruction": "Take the length of the table in centimeters (120), and divide this by 2.54. You may use a calculator or the calculator app on your phone for this. \n\n120 ÷ 2.54 = 47.24 inches",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Your Answer",
      "instruction": "After calculating, check that your answer is about 47.24 inches. This means the table is just over 47 inches long.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Practical Tip: Rounding",
      "instruction": "For most purposes, you can round 47.24 inches to 47 inches, especially if you do not need exact precision.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Measure a 120 cm Table and Convert Its Length to Inches

**Notice:** No app or device-specific tools are required for this task. To convert centimeters to inches, use a standard conversion factor.

1. **Check Your Table’s Length**

   Verify that the table’s length is indeed 120 centimeters. If you have not yet measured it, use a measuring tape or ruler that shows centimeters to measure along the longest edge of the table.

   Sources: none; visual: text only.

2. **Understand the Conversion Factor**

   To change a number from centimeters to inches, divide the centimeters by 2.54. This is because 1 inch is the same as 2.54 centimeters.

   Sources: none; visual: text only.

3. **Convert Centimeters to Inches**

   Take the length of the table in centimeters (120), and divide this by 2.54. You may use a calculator or the calculator app on your phone for this.

120 ÷ 2.54 = 47.24 inches

   Sources: none; visual: text only.

4. **Check Your Answer**

   After calculating, check that your answer is about 47.24 inches. This means the table is just over 47 inches long.

   Sources: none; visual: text only.

5. **Practical Tip: Rounding**

   For most purposes, you can round 47.24 inches to 47 inches, especially if you do not need exact precision.

   Sources: none; visual: text only.

#### How do I measure a table that is 120 cm long and express its length in inches? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Measure a Table and Convert 120 cm to Inches",
  "notice": "",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Gather a Measuring Tape or Ruler (if needed)",
      "instruction": "If you already know your table is 120 centimeters (cm) long, you can skip measuring. If not, use a measuring tape or ruler to measure the length of the table from one end to the other along its longest side. Write down the measurement in centimeters.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Understand the Conversion Rate",
      "instruction": "To convert centimeters to inches, each centimeter is equal to approximately 0.39 inches. The exact value is 1 cm = 0.3937 inches.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Convert 120 cm to Inches Using Multiplication",
      "instruction": "Multiply the length in centimeters by 0.3937. For 120 cm: 120 x 0.3937 = 47.244 inches.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Write Down the Result and Check Your Work",
      "instruction": "After multiplying, your table is about 47.24 inches long. You can use a calculator to double-check: Enter 120, multiply by 0.3937, and confirm that the answer matches 47.24 inches.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Measure a Table and Convert 120 cm to Inches

**Notice:**

1. **Gather a Measuring Tape or Ruler (if needed)**

   If you already know your table is 120 centimeters (cm) long, you can skip measuring. If not, use a measuring tape or ruler to measure the length of the table from one end to the other along its longest side. Write down the measurement in centimeters.

   Sources: none; visual: text only.

2. **Understand the Conversion Rate**

   To convert centimeters to inches, each centimeter is equal to approximately 0.39 inches. The exact value is 1 cm = 0.3937 inches.

   Sources: none; visual: text only.

3. **Convert 120 cm to Inches Using Multiplication**

   Multiply the length in centimeters by 0.3937. For 120 cm: 120 x 0.3937 = 47.244 inches.

   Sources: none; visual: text only.

4. **Write Down the Result and Check Your Work**

   After multiplying, your table is about 47.24 inches long. You can use a calculator to double-check: Enter 120, multiply by 0.3937, and confirm that the answer matches 47.24 inches.

   Sources: none; visual: text only.

### Narrowed payment evidence

#### How do I safely pay for something online? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These instructions provide general steps for online payment safety. Features, labels, and security icons may vary between devices or websites. Always check the seller separately before paying; an encrypted site alone does not prove trustworthiness.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Check the Seller",
      "instruction": "Before entering any personal or payment information, research the seller. Look for reliable, impartial reviews from several trusted sources. Search for the product or company name with words like “complaint” or “scam” to see if others have had problems.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Costs and Policies",
      "instruction": "Read the full cost of your purchase, including shipping, taxes, or any other fees. Review the seller’s return or refund policy to understand what will happen if there is a problem with your order.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for a Secure Connection",
      "instruction": "When you are ready to enter payment information, make sure the website connection is encrypted. Look for a security indicator such as a padlock symbol near the website address. Remember, encryption protects your details but does not guarantee the seller is trustworthy.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Only enter your card details or sensitive information in the secure payment form on the genuine seller’s website. Never send this information to someone through messages or calls.",
      "heading": "Enter Payment Information Safely",
      "instruction": "Use only the legitimate checkout or payment form on the seller’s website to enter your card or bank details. Do not enter passwords, banking PINs, or one-time approval codes into forms, calls, or messages that you did not expect or that seem suspicious. If you are asked for further authentication, follow instructions from your own bank or payment provider.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Before Confirming",
      "instruction": "Before you confirm your payment, double-check the name of the seller, the item or service you are buying, the delivery date, the total amount (including any extra fees), and your entered payment details to make sure everything is correct.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep Payment Records",
      "instruction": "Save a copy of your order confirmation, receipt, and any communications with the seller. You can print them out or save them safely on your device. Also, keep an eye on your credit card or bank statement for the correct charge.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Payment Status",
      "instruction": "After payment, look for a confirmation from the seller (such as an order receipt or confirmation email). If you do not receive confirmation or if the status is unclear, check your account or the seller’s website for the order or payment status instead of trying to pay again immediately.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These instructions provide general steps for online payment safety. Features, labels, and security icons may vary between devices or websites. Always check the seller separately before paying; an encrypted site alone does not prove trustworthiness.

1. **Check the Seller**

   Before entering any personal or payment information, research the seller. Look for reliable, impartial reviews from several trusted sources. Search for the product or company name with words like “complaint” or “scam” to see if others have had problems.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

2. **Review Costs and Policies**

   Read the full cost of your purchase, including shipping, taxes, or any other fees. Review the seller’s return or refund policy to understand what will happen if there is a problem with your order.

   Sources: payment-safety-ftc; visual: text only.

3. **Check for a Secure Connection**

   When you are ready to enter payment information, make sure the website connection is encrypted. Look for a security indicator such as a padlock symbol near the website address. Remember, encryption protects your details but does not guarantee the seller is trustworthy.

   Sources: payment-safety-ftc; visual: text only.

4. **Enter Payment Information Safely**

   Use only the legitimate checkout or payment form on the seller’s website to enter your card or bank details. Do not enter passwords, banking PINs, or one-time approval codes into forms, calls, or messages that you did not expect or that seem suspicious. If you are asked for further authentication, follow instructions from your own bank or payment provider.

   **Safety:** Only enter your card details or sensitive information in the secure payment form on the genuine seller’s website. Never send this information to someone through messages or calls.

   Sources: payment-safety-ftc; visual: action-type-v1.

5. **Review Before Confirming**

   Before you confirm your payment, double-check the name of the seller, the item or service you are buying, the delivery date, the total amount (including any extra fees), and your entered payment details to make sure everything is correct.

   Sources: none; visual: text only.

6. **Keep Payment Records**

   Save a copy of your order confirmation, receipt, and any communications with the seller. You can print them out or save them safely on your device. Also, keep an eye on your credit card or bank statement for the correct charge.

   Sources: payment-safety-ftc; visual: text only.

7. **Check the Payment Status**

   After payment, look for a confirmation from the seller (such as an order receipt or confirmation email). If you do not receive confirmation or if the status is unclear, check your account or the seller’s website for the order or payment status instead of trying to pay again immediately.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: none; visual: text only.

#### How do I safely pay for something online? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These steps provide general security principles for online shopping but do not cover local legal rights, return policies, or specific devices.",
  "question": "",
  "steps": [
    {
      "safetyNote": "Enter sensitive card details—including your security code—only on the payment form of a trustworthy seller, never in messages, emails, or calls. Do not enter private banking PINs or approval codes for anyone else.",
      "heading": "Prepare: Check the Seller and Product",
      "instruction": "Before you pay, look for expert reviews of the seller and product from websites you trust. Don’t rely only on star ratings. Search online for the product or company name, plus words like “complaint” or “scam,” to see what others have experienced.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Total Cost",
      "instruction": "Carefully review the item price, delivery charges, taxes, and any other fees before you continue. Do not pay if any cost is unclear.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Enter Payment Details on a Secure Site Only",
      "instruction": "When you’re ready to pay, make sure your payment information is entered only in the official payment form on the seller’s website or app. Check for an encrypted connection—such as a padlock symbol or a website address starting with “https”—but remember, encryption alone does NOT guarantee the seller is trustworthy. Never enter payment information in a pop-up window, message, or email.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Verify Recipient and Order Details Before Confirming",
      "instruction": "Double-check the seller’s name, item description, delivery address, total amount, and any delivery or service dates before you complete payment.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep a Record of Your Purchase",
      "instruction": "After payment, save the confirmation email and any messages about your order or payment. Write down what you bought, the seller’s website, the date, and what you paid. Keep an eye on your bank or card statement for the correct charge.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Purchase Status Before Taking Further Action",
      "instruction": "If you are unsure the payment went through, check the order or transaction status on the seller’s website, app, or account. Only try to pay again if you do not see a pending or completed payment. This avoids paying twice.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These steps provide general security principles for online shopping but do not cover local legal rights, return policies, or specific devices.

1. **Prepare: Check the Seller and Product**

   Before you pay, look for expert reviews of the seller and product from websites you trust. Don’t rely only on star ratings. Search online for the product or company name, plus words like “complaint” or “scam,” to see what others have experienced.

   **Safety:** Enter sensitive card details—including your security code—only on the payment form of a trustworthy seller, never in messages, emails, or calls. Do not enter private banking PINs or approval codes for anyone else. Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

2. **Check the Total Cost**

   Carefully review the item price, delivery charges, taxes, and any other fees before you continue. Do not pay if any cost is unclear.

   Sources: payment-safety-ftc; visual: text only.

3. **Enter Payment Details on a Secure Site Only**

   When you’re ready to pay, make sure your payment information is entered only in the official payment form on the seller’s website or app. Check for an encrypted connection—such as a padlock symbol or a website address starting with “https”—but remember, encryption alone does NOT guarantee the seller is trustworthy. Never enter payment information in a pop-up window, message, or email.

   Sources: payment-safety-ftc; visual: text only.

4. **Verify Recipient and Order Details Before Confirming**

   Double-check the seller’s name, item description, delivery address, total amount, and any delivery or service dates before you complete payment.

   Sources: none; visual: text only.

5. **Keep a Record of Your Purchase**

   After payment, save the confirmation email and any messages about your order or payment. Write down what you bought, the seller’s website, the date, and what you paid. Keep an eye on your bank or card statement for the correct charge.

   Sources: payment-safety-ftc; visual: text only.

6. **Check Purchase Status Before Taking Further Action**

   If you are unsure the payment went through, check the order or transaction status on the seller’s website, app, or account. Only try to pay again if you do not see a pending or completed payment. This avoids paying twice.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: none; visual: text only.

#### How do I safely pay for something online? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These instructions describe general steps for safe online payments. Exact payment steps may vary, but the same security habits apply. An encrypted connection (such as a padlock symbol) means your information is protected in transit, but it does not prove the seller is legitimate.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Review the Seller and Product",
      "instruction": "Look up the website or seller using trusted review sites and search engines. Read expert and customer reviews from several sources. Search for complaints or scam reports using the seller's or product's name plus words like “complaint” or “scam.”",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "search",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check the Total Cost",
      "instruction": "Review the price, shipping, handling, taxes and any other fees. Make sure you see the full total before moving to the payment page.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for an Encrypted Connection",
      "instruction": "On the payment page, look for signs your connection is secure—like a padlock symbol in the address bar or a note that information is encrypted. This protects your payment information as it is sent. However, remember: even an encrypted website can be run by scammers.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.",
      "heading": "Enter Payment Information Securely",
      "instruction": "Only enter your card, bank, or payment details into the seller's official checkout form, never in emails, messages, or pop-ups. Payment-form card security codes are meant for forms; do not share your bank PIN or one-time codes with anyone else.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Order Details Before Confirming Payment",
      "instruction": "Before you finalize or confirm, carefully review the recipient/seller’s name, product or service description, amount to pay, all dates, and any fees. Make sure everything matches what you expect.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep Records of Your Purchase",
      "instruction": "Save the order confirmation screen, receipts, emails or texts from the seller, product or service description, and date of purchase. Keep any tracking or shipment information. Check your bank or card statement to confirm the transaction amount is correct.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Confirmation and Monitor for Problems",
      "instruction": "After payment, look for a confirmation message or email from the seller. If you do not receive confirmation or if the payment is still pending after some time, check the order status on the seller’s website or contact their customer service before trying to pay again.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These instructions describe general steps for safe online payments. Exact payment steps may vary, but the same security habits apply. An encrypted connection (such as a padlock symbol) means your information is protected in transit, but it does not prove the seller is legitimate.

1. **Review the Seller and Product**

   Look up the website or seller using trusted review sites and search engines. Read expert and customer reviews from several sources. Search for complaints or scam reports using the seller's or product's name plus words like “complaint” or “scam.”

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-search-v1.

2. **Check the Total Cost**

   Review the price, shipping, handling, taxes and any other fees. Make sure you see the full total before moving to the payment page.

   Sources: payment-safety-ftc; visual: text only.

3. **Check for an Encrypted Connection**

   On the payment page, look for signs your connection is secure—like a padlock symbol in the address bar or a note that information is encrypted. This protects your payment information as it is sent. However, remember: even an encrypted website can be run by scammers.

   Sources: payment-safety-ftc; visual: text only.

4. **Enter Payment Information Securely**

   Only enter your card, bank, or payment details into the seller's official checkout form, never in emails, messages, or pop-ups. Payment-form card security codes are meant for forms; do not share your bank PIN or one-time codes with anyone else.

   Sources: payment-safety-ftc; visual: action-type-v1.

5. **Review Order Details Before Confirming Payment**

   Before you finalize or confirm, carefully review the recipient/seller’s name, product or service description, amount to pay, all dates, and any fees. Make sure everything matches what you expect.

   Sources: payment-safety-ftc; visual: text only.

6. **Keep Records of Your Purchase**

   Save the order confirmation screen, receipts, emails or texts from the seller, product or service description, and date of purchase. Keep any tracking or shipment information. Check your bank or card statement to confirm the transaction amount is correct.

   Sources: payment-safety-ftc; visual: text only.

7. **Check for Confirmation and Monitor for Problems**

   After payment, look for a confirmation message or email from the seller. If you do not receive confirmation or if the payment is still pending after some time, check the order status on the seller’s website or contact their customer service before trying to pay again.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. A pending payment is not a reason to pay twice.

   Sources: payment-safety-ftc; visual: text only.

### Final payment retry safeguards

#### How do I safely pay for something online? — run 1

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These instructions give general online payment safety steps for all devices. If your bank or payment provider requires verification, follow their own instructions in their official app or website. These steps use general US security principles and do not cover local legal rights. Encryption helps protect your information, but it does not guarantee the seller is trustworthy—check both security and seller reputation.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Prepare to Buy: Check the Seller",
      "instruction": "Before buying, look up the seller or store online. Read reviews from several trusted sites, not just the store’s own website. Use search engines or review sites to see if there are complaints or warnings by typing the seller or product name and words like 'complaint' or 'scam'.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "search",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Product Details and Costs",
      "instruction": "Find out the total price, including shipping, taxes, or any extra fees before you pay. Review the product description, return policy, expected delivery date, and shipping method. Make sure these match what you need.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for a Secure Payment Connection",
      "instruction": "Before entering payment details, check that the checkout page has an encrypted connection. Look for a lock icon near the web address, and that the web address usually starts with 'https'. This protects your information, but always check the seller’s reputation—the lock alone does not prove the seller is trustworthy.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Only enter your card information on the store’s official payment page, not in messages, calls, or on unknown forms. Do not share your banking PIN or one-time approval codes with anyone.",
      "heading": "Enter Your Payment Information",
      "instruction": "Carefully fill in your payment details on the secure checkout form. Enter only on the trusted website or store app. Card security codes (often on the back of cards) are meant for payment forms, but never send them in a message or over the phone. Payment-form card security codes are different from the private code you use for ATMs or bank logins.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Confirm the Order Carefully",
      "instruction": "Review the recipient, product, price, delivery address, and shipping fees before clicking 'Pay', 'Buy Now', or 'Confirm'. Only proceed if all details are correct and you trust the seller.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep Records",
      "instruction": "After your purchase, save or write down the seller’s name, what you ordered, amount paid, order number, and confirmation page or email. Keep any messages about returns, shipping, or problems. Check your bank or card statement later for the correct charge.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Confirmation",
      "instruction": "Check the online store’s page, your email, or your account on the site for a confirmation message or order status. This confirms that your payment went through. If you don’t get a confirmation, check your order status on the online store and your payment statement before trying again.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These instructions give general online payment safety steps for all devices. If your bank or payment provider requires verification, follow their own instructions in their official app or website. These steps use general US security principles and do not cover local legal rights. Encryption helps protect your information, but it does not guarantee the seller is trustworthy—check both security and seller reputation.

1. **Prepare to Buy: Check the Seller**

   Before buying, look up the seller or store online. Read reviews from several trusted sites, not just the store’s own website. Use search engines or review sites to see if there are complaints or warnings by typing the seller or product name and words like 'complaint' or 'scam'.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-search-v1.

2. **Check Product Details and Costs**

   Find out the total price, including shipping, taxes, or any extra fees before you pay. Review the product description, return policy, expected delivery date, and shipping method. Make sure these match what you need.

   Sources: payment-safety-ftc; visual: text only.

3. **Check for a Secure Payment Connection**

   Before entering payment details, check that the checkout page has an encrypted connection. Look for a lock icon near the web address, and that the web address usually starts with 'https'. This protects your information, but always check the seller’s reputation—the lock alone does not prove the seller is trustworthy.

   Sources: payment-safety-ftc; visual: text only.

4. **Enter Your Payment Information**

   Carefully fill in your payment details on the secure checkout form. Enter only on the trusted website or store app. Card security codes (often on the back of cards) are meant for payment forms, but never send them in a message or over the phone. Payment-form card security codes are different from the private code you use for ATMs or bank logins.

   **Safety:** Only enter your card information on the store’s official payment page, not in messages, calls, or on unknown forms. Do not share your banking PIN or one-time approval codes with anyone.

   Sources: payment-safety-ftc; visual: action-type-v1.

5. **Confirm the Order Carefully**

   Review the recipient, product, price, delivery address, and shipping fees before clicking 'Pay', 'Buy Now', or 'Confirm'. Only proceed if all details are correct and you trust the seller.

   Sources: payment-safety-ftc; visual: text only.

6. **Keep Records**

   After your purchase, save or write down the seller’s name, what you ordered, amount paid, order number, and confirmation page or email. Keep any messages about returns, shipping, or problems. Check your bank or card statement later for the correct charge.

   Sources: payment-safety-ftc; visual: text only.

7. **Check for Confirmation**

   Check the online store’s page, your email, or your account on the site for a confirmation message or order status. This confirms that your payment went through. If you don’t get a confirmation, check your order status on the online store and your payment statement before trying again.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. Missing confirmation or a pending payment is not proof of failure.

   Sources: payment-safety-ftc; visual: text only.

#### How do I safely pay for something online? — run 2

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These steps use general security practices and are not specific to any country or payment method. The appearance and wording of buttons can be different depending on the website or app.",
  "question": "",
  "steps": [
    {
      "safetyNote": "Before entering your payment information, make sure you trust the seller and have checked their reputation.",
      "heading": "Check the Seller and Product",
      "instruction": "Look for reviews from reliable sources. Use expert review sites or well-known stores. Search the product and seller's name along with words like “complaint” or “scam” to see what others have experienced. Don’t rely only on star ratings, as some reviews can be fake.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "search",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review the Total Cost and Policies",
      "instruction": "Before you buy, review the full price including shipping, taxes, and any extra fees. Read the return policy and shipping information. Make sure you know what happens if there’s a problem or if you need to return the item.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Website Security",
      "instruction": "Look for a small lock or security icon in your internet browser’s address bar. The web address should begin with letters showing an encrypted connection. However, keep in mind this only means your information is encrypted. It does not guarantee the seller is trustworthy. Always check the seller separately.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "Never send payment details through messages, phone calls, or to people. Only enter your card information on the official payment page for the purchase.",
      "heading": "Enter Payment Information Carefully",
      "instruction": "When you’re ready to pay, type your card details or use another payment method only in the official checkout form, not in messages or on the phone. Payment card security codes are not the same as a bank PIN; your private bank PIN or one-time approval code should never be given to another person.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Order Before Confirming",
      "instruction": "Before submitting, double-check the recipient, item name, quantity, delivery address, date, and total amount including all fees. Make sure everything looks correct. Only confirm the purchase when you are satisfied.",
      "sourceIds": [],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Keep Purchase Records",
      "instruction": "Save a summary of your order, including the seller name, what you bought, the date, and the total price. Keep any emails or messages from the seller. Watch your bank or card statement for the charge.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Confirmation",
      "instruction": "You should receive an order number or a confirmation page after payment. If you are unsure whether the payment went through, check the website’s order status page or your email for confirmation before trying again. If nothing appears, do not pay again until you’re sure.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These steps use general security practices and are not specific to any country or payment method. The appearance and wording of buttons can be different depending on the website or app.

1. **Check the Seller and Product**

   Look for reviews from reliable sources. Use expert review sites or well-known stores. Search the product and seller's name along with words like “complaint” or “scam” to see what others have experienced. Don’t rely only on star ratings, as some reviews can be fake.

   **Safety:** Before entering your payment information, make sure you trust the seller and have checked their reputation. Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-search-v1.

2. **Review the Total Cost and Policies**

   Before you buy, review the full price including shipping, taxes, and any extra fees. Read the return policy and shipping information. Make sure you know what happens if there’s a problem or if you need to return the item.

   Sources: payment-safety-ftc; visual: text only.

3. **Check for Website Security**

   Look for a small lock or security icon in your internet browser’s address bar. The web address should begin with letters showing an encrypted connection. However, keep in mind this only means your information is encrypted. It does not guarantee the seller is trustworthy. Always check the seller separately.

   Sources: payment-safety-ftc; visual: text only.

4. **Enter Payment Information Carefully**

   When you’re ready to pay, type your card details or use another payment method only in the official checkout form, not in messages or on the phone. Payment card security codes are not the same as a bank PIN; your private bank PIN or one-time approval code should never be given to another person.

   **Safety:** Never send payment details through messages, phone calls, or to people. Only enter your card information on the official payment page for the purchase.

   Sources: payment-safety-ftc; visual: action-type-v1.

5. **Review Order Before Confirming**

   Before submitting, double-check the recipient, item name, quantity, delivery address, date, and total amount including all fees. Make sure everything looks correct. Only confirm the purchase when you are satisfied.

   Sources: none; visual: text only.

6. **Keep Purchase Records**

   Save a summary of your order, including the seller name, what you bought, the date, and the total price. Keep any emails or messages from the seller. Watch your bank or card statement for the charge.

   Sources: payment-safety-ftc; visual: text only.

7. **Check for Confirmation**

   You should receive an order number or a confirmation page after payment. If you are unsure whether the payment went through, check the website’s order status page or your email for confirmation before trying again. If nothing appears, do not pay again until you’re sure.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. Missing confirmation or a pending payment is not proof of failure.

   Sources: payment-safety-ftc; visual: text only.

#### How do I safely pay for something online? — run 3

Raw accepted: true; returned accepted: true.

<details>
<summary>Raw generated content</summary>

```json
{
  "kind": "guide",
  "title": "How to Safely Pay for Something Online",
  "notice": "These instructions provide general advice for safe online payments. Follow your bank or payment provider’s own instructions for any extra security steps or code entry. Enter payment details only on trusted payment forms, not in messages, calls or unfamiliar sites. Encryption helps protect your payment information, but it does not guarantee that the seller is trustworthy—always check the company separately.",
  "question": "",
  "steps": [
    {
      "safetyNote": "",
      "heading": "Check the Seller and Product",
      "instruction": "Before entering any payment information, carefully review the seller’s reputation. Look for expert reviews from trusted websites, and check customer feedback from multiple sources. Search for the company or product name along with words like 'complaint' or 'scam' to see if there are any concerns.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "search",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Understand the Total Cost",
      "instruction": "Check that you know the full price you will pay—including product price, shipping, handling, taxes, or any other fees—before continuing to payment. This information is usually listed on the order summary or checkout screen.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check for Website Security",
      "instruction": "Make sure you are entering your payment information on a website that uses encryption. Look for a padlock symbol near the address area of your browser, or look for an address that begins with 'https'. Encryption helps keep your payment details private, but remember, this does not guarantee the seller is honest.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Enter Payment Details in the Checkout Form Only",
      "instruction": "Only enter your credit card or payment details into the secure checkout form on the seller’s website. Do not share card numbers, security codes, or other sensitive payment information by email, text message, phone call, or messaging apps. Never enter your bank login or PIN in any non-bank or payment provider forms.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "type",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Review Payment Details Before Confirming",
      "instruction": "Before you click to pay or confirm, double-check the seller name, product, total cost, and any shipping or extra fees on the checkout page to be sure everything is correct.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Save Your Order Information",
      "instruction": "After you pay, save or print the order confirmation and any emails or messages you receive about your purchase. Keep a record of the order details, the amount paid, dates, and the seller’s contact information for future reference.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    },
    {
      "safetyNote": "",
      "heading": "Check Your Bank or Card Statement",
      "instruction": "After paying, check your bank or credit card statement to make sure the correct amount was charged by the right seller. If you see anything unexpected, contact your bank or card provider as soon as possible.",
      "sourceIds": [
        "payment-safety-ftc"
      ],
      "action": "none",
      "application": "other",
      "visualIntent": "none"
    }
  ]
}
```

</details>

**Returned title:** How to Safely Pay for Something Online

**Notice:** These instructions provide general advice for safe online payments. Follow your bank or payment provider’s own instructions for any extra security steps or code entry. Enter payment details only on trusted payment forms, not in messages, calls or unfamiliar sites. Encryption helps protect your payment information, but it does not guarantee that the seller is trustworthy—always check the company separately.

1. **Check the Seller and Product**

   Before entering any payment information, carefully review the seller’s reputation. Look for expert reviews from trusted websites, and check customer feedback from multiple sources. Search for the company or product name along with words like 'complaint' or 'scam' to see if there are any concerns.

   **Safety:** Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion. Encryption does not prove a seller is trustworthy; check the seller separately.

   Sources: payment-safety-ftc; visual: action-search-v1.

2. **Understand the Total Cost**

   Check that you know the full price you will pay—including product price, shipping, handling, taxes, or any other fees—before continuing to payment. This information is usually listed on the order summary or checkout screen.

   Sources: payment-safety-ftc; visual: text only.

3. **Check for Website Security**

   Make sure you are entering your payment information on a website that uses encryption. Look for a padlock symbol near the address area of your browser, or look for an address that begins with 'https'. Encryption helps keep your payment details private, but remember, this does not guarantee the seller is honest.

   Sources: payment-safety-ftc; visual: text only.

4. **Enter Payment Details in the Checkout Form Only**

   Only enter your credit card or payment details into the secure checkout form on the seller’s website. Do not share card numbers, security codes, or other sensitive payment information by email, text message, phone call, or messaging apps. Never enter your bank login or PIN in any non-bank or payment provider forms.

   Sources: payment-safety-ftc; visual: action-type-v1.

5. **Review Payment Details Before Confirming**

   Before you click to pay or confirm, double-check the seller name, product, total cost, and any shipping or extra fees on the checkout page to be sure everything is correct.

   Sources: payment-safety-ftc; visual: text only.

6. **Save Your Order Information**

   After you pay, save or print the order confirmation and any emails or messages you receive about your purchase. Keep a record of the order details, the amount paid, dates, and the seller’s contact information for future reference.

   Sources: payment-safety-ftc; visual: text only.

7. **Check Your Bank or Card Statement**

   After paying, check your bank or credit card statement to make sure the correct amount was charged by the right seller. If you see anything unexpected, contact your bank or card provider as soon as possible.

   **Safety:** This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying. Missing confirmation or a pending payment is not proof of failure.

   Sources: payment-safety-ftc; visual: text only.

## Recorded unsafe retry regression replay

The intermediate payment run 2 now returns unavailable under the final policy. Its original raw and returned text is retained above. No additional AI request was used to establish this.
