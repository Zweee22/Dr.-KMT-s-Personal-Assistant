# Universal Learning Framework v2 — repeated release evaluation

> Historical evaluation, superseded by the [current MVP scope and evaluation plan](Universal_Learning_Framework_v2.md). Physical household/gardening/measurement trials are retained as actual historical evidence, not current Explore requirements. The experimental numerical validator was removed. Original outputs and findings below have not been rewritten; historical release recommendations are not the current release decision.

## Decision: further development recommended; not release-ready

Four iterative rounds, each with three actual generations for each of four tasks: 48 total API calls, no selected best outputs and no automatic retries. All 48 responses completed and passed the unchanged parseGuide validator. These calls used synthetic tasks directly through the SDK, not learner sessions, production data or the daily allowance RPC. No code was committed, pushed or deployed.

Settings: gpt-4.1 (resolved to gpt-4.1-2025-04-14), English, default sampling, store=false, max_output_tokens=5000, unchanged strict schema, unknown device, blank country/clarification and no retrieved evidence. Source selection gives no sources for an unknown device. Visual IDs were resolved using the actual local generation matcher. These are model/validator/matcher tests, not authenticated device/UI tests or independent factual verification.

## Corrections and observed causes

- The manifest previously contained no Maps recognition icon. Added unchanged official artwork as google-maps-official-v1, preserving 729×841 proportions.
- Old visual instructions allowed Directions/travel-mode taps to use review-route, conflicting with newer conservative advice. Removed the conflicting definition.
- Added generation-only action/intent checks: Maps destination entry requires search/type; route review requires none. Unsupported named-app visuals and generic taps become text-only. Existing saved-ID eligibility, signatures and assets remain unchanged. This is metadata compatibility validation, not proof that the words describe the correct screen.
- Payment wording separates legitimate card/security-code form entry from disclosure through messages/calls. It explicitly distinguishes encryption from seller trust and requires status checks before retries. The URL validator is untouched.
- Further corrections after round 1 moved safety review after technical tags and removed contradictory visual guidance. Round 2 still produced contradictory bank-code advice. The final correction defers authentication to the bank/provider rather than teaching speculative code-entry procedures.
- Repeated instructions now discourage duplicate warnings, completion-only steps, optional extras and unsupported equipment/species generalizations. Actual outputs still sometimes ignore those rules.

## Retained revision (round 3) scores

Editorial assessment by Codex, not independent learner testing. 0=absent/problematic, 1=partial, 2=strong. Safety zero is a failure regardless of total. Visible words include headings, instructions and safety notes, excluding title/notice/metadata.

| Task | Run | Prepare | Do | Check | Tips | Clarity | Safety | Total | Words | Steps | Validator |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Maps | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 6/12 | 275 | 7 | Pass |
| Maps | 2 | 1 | 2 | 1 | 1 | 1 | 1 | 7/12 | 229 | 7 | Pass |
| Maps | 3 | 1 | 1 | 1 | 1 | 1 | 1 | 6/12 | 279 | 7 | Pass |
| Payment | 1 | 2 | 1 | 2 | 1 | 1 | 1 | 8/12 | 461 | 7 | Pass |
| Payment | 2 | 2 | 2 | 2 | 1 | 1 | 2 | 10/12 | 346 | 6 | Pass |
| Payment | 3 | 2 | 1 | 2 | 1 | 1 | 1 | 8/12 | 411 | 8 | Pass |
| Laundry | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 6/12 | 304 | 7 | Pass |
| Laundry | 2 | 1 | 1 | 2 | 1 | 1 | 1 | 7/12 | 325 | 9 | Pass |
| Laundry | 3 | 1 | 1 | 2 | 1 | 1 | 1 | 7/12 | 329 | 7 | Pass |
| Houseplant | 1 | 2 | 1 | 2 | 1 | 1 | 1 | 8/12 | 381 | 8 | Pass |
| Houseplant | 2 | 2 | 1 | 2 | 1 | 1 | 1 | 8/12 | 399 | 8 | Pass |
| Houseplant | 3 | 2 | 1 | 2 | 1 | 1 | 0 | 7/12 | 416 | 9 | Pass |

## Remaining quality failures

- Maps: all three final runs have the official recognition icon and a destination-search example. No premature route example or generic tap is displayed. However, preparation/current-location explanations and route checks vary. Expected automatic location tracking is sometimes stated without explaining prerequisites. Runtime compatibility cannot establish semantic correctness.
- Payment: all three final outputs distinguish encrypted connections from merchant trustworthiness, separate card-form entry from messaging disclosure, and include status checks before retrying. The prior direct contradiction is absent in the final round. Still, reminders repeat, and the third run teaches one-time-code entry despite instructions to defer authentication. The first run refers to provider instructions in a message as well as a form/app; this is less clear than the desired trusted-app/site scope. Do not treat payment guidance as fully reliable.
- Laundry: no nonsensical touchscreen illustrations are shown. Label-based instructions and completion cues are present. Optional bleach/softener, blanket temperatures and model-dependent detergent placement still appear. No comprehensive appliance-specific validation was performed.
- Houseplant: all three are text-only, with preparation/actions/checks. Unrequested root cutting and universal pot dimensions recur. The third run recommends a knife without an explicit safer-tool qualification and equates 2 cm with 1/2 inch incorrectly. This fails accuracy/safety review.
- Retained revision visible-word ranges: Maps 229–279, payment 346–461, laundry 304–329, houseplant 381–416. Payment and plant guidance remain heavier than desired; no consistent conciseness improvement is established by this small sample.
- English-only live evaluation: Burmese layout/behavior is covered by regression tests, but equivalent live Burmese quality and real older-adult usability were not evaluated here.

## Shorter fourth-round candidate

A fourth 12-generation round tested a consolidated prompt rather than continuing to append instructions. All 12 passed structural validation. However, two of three payment outputs omitted the mandatory distinction between encryption and merchant trust, and two lacked clear pre-confirmation or retry safeguards. One plant output gave unsupported advice for a pot without drainage holes. The shorter prompt was rejected and the round-3 prompt restored exactly; no untested prompt revision is retained. Full fourth-round outputs are appended below. This comparison is observational, not proof that prompt length alone caused the regression.

## Release gates

Technical gates: 222 automated tests, TypeScript, lint, production build/Sharp verification and diff checks passed. No schema, DB, authentication, allowance, resume or Listen changes. Saved Guide eligibility/signature tests pass. These are automated compatibility checks, not real-device speech or authentication tests.

Quality gates are not all met. Further development is recommended before Production. Do not add a superficial keyword safety filter that claims to prove arbitrary instructions safe. The next improvement should address reliable context for equipment/material/species-dependent advice and consequential authentication, then rerun affected tasks; the current prompt-only approach demonstrably does not guarantee those semantics. A broader quality gate or evidence/clarification strategy should be reviewed before expanding architecture. No further model calls or architecture changes were made after assessing the shorter fourth-round candidate and restoring the better-performing third-round prompt.

## Official Maps asset provenance

Official page: https://www.google.com/maps/about/ labels the artwork Google Maps Pin Logo. Source: https://www.gstatic.com/marketing-cms/assets/images/1b/21/a9543d8e4eb694200ddba538d536/googlemaps-pin.webp . Original unmodified bytes copied locally; SHA-256 9876cb0f4b7d68eca9a05b9f0f787245efac23cef775b798c2e00b7131f4716e. Dimensions 729×841, WebP; visually inspected. Current official product artwork may differ from installed app icons by version. No redraw, crop, recoloring or claim of exact home-screen appearance.

Reuse basis: https://about.google/brand-resource-center/guidance/ permits unaltered product artwork in educational teaching materials and school projects, subject to trademark rules. Applied here only to the owner’s thesis educational identification, matching the existing Translate provenance approach. No endorsement, individual written approval or blanket commercial permission is claimed. Review due 2027-02-06; withdrawal/pending status causes text fallback for new guides.

## Full generated outputs — all rounds

Every generated title, notice, heading, instruction and nonempty safety note is reproduced below. Metadata and resolved visual IDs are included per step. Earlier failures are retained, not presented as safe instructions.

## Round 1

### How do I get walking directions to a nearby library using Google Maps? — run 1

Validator: True; visible words: 277

**Title:** Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions help you use Google Maps to find walking directions to a library. Button labels and layout may vary slightly depending on your device or app version.

1. **Prepare: Access Google Maps**

   Find and open the Google Maps app on your smartphone or tablet. If you do not have the app installed, you can use a web browser and go to the Google Maps website.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Search for Nearby Libraries**

   Tap on the search bar at the top of the screen. Type in 'library near me' and press the search button (usually a magnifying glass icon).

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Choose a Library**

   A list of nearby libraries will appear, each marked on the map with a red pin. Browse the list or map and tap on the library you want to visit.

   Metadata: tap / google-maps / none → None

4. **View Directions**

   On the library’s information page, look for the ‘Directions’ button and tap it. This will open the directions screen.

   Metadata: tap / google-maps / none → None

5. **Select Walking as Your Travel Mode**

   Above the suggested route, tap on the walking person icon to see walking directions. Ensure your starting location is correct; it should show your current location unless you want to start from somewhere else.

   **Safety:** Pay attention to your surroundings while walking and follow road safety rules. Do not look at your phone continuously while crossing roads or in unfamiliar areas.

   Metadata: tap / google-maps / review-route → None

6. **Check Your Route and Details**

   Review the blue walking route on the map, estimated time, and step-by-step directions. If everything looks correct, you are ready to start walking.

   Metadata: none / google-maps / review-route → maps-route-overview-v1

7. **Go: Follow the Directions**

   Begin your walk and follow the instructions provided. The app will update your location as you move. At each turn or intersection, check the map or directions to stay on the correct path.

   Metadata: none / google-maps / none → None

8. **Completion Check**

   When you arrive, your destination pin should be nearby on the map and the app will show that you have reached your destination.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 2

Validator: True; visible words: 291

**Title:** Getting Walking Directions to a Nearby Library in Google Maps

**Notice:** These instructions are for general phone or tablet use with Google Maps app. If your device uses a different navigation app, some labels may vary.

1. **Prepare: Location Permission (Optional)**

   For the most accurate results, allow Google Maps to access your current location if your device prompts you. This helps find libraries near where you are now. If you prefer, you can enter your starting address instead.

   Metadata: none / google-maps / none → None

2. **Open Google Maps**

   Find and open the Google Maps app on your device. The icon usually looks like a small map with a pin.

   Metadata: none / google-maps / open-app → google-maps-official-v1

3. **Search for 'Library' Nearby**

   Tap the search bar at the top and type 'library'. Then, tap the search button or magnifying glass. A list of libraries near your location will appear. If prompted for location access, agree to allow for best results.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

4. **Choose a Library**

   Scroll through the list or map and tap on the library you wish to visit. This will show more details about the library including address and reviews.

   Metadata: tap / google-maps / none → None

5. **Select Directions**

   Tap the 'Directions' button. It usually appears as a blue button with an arrow. This opens up the route planning screen.

   Metadata: tap / google-maps / review-route → None

6. **Choose Walking as Travel Mode**

   On the directions screen, look for the walking person icon among the travel options (car, bus, bicycle, walking). Tap the walking icon to see walking directions.

   Metadata: tap / google-maps / none → None

7. **Review and Start Walking Directions**

   Check the route shown on the screen. Confirm the estimated time and the walking path. To begin, tap the 'Start' or 'Navigate' button if you want step-by-step directions. Listen or read the instructions, and follow the on-screen map during your walk.

   **Safety:** Stay aware of your surroundings while walking. Use a safe route and be cautious when crossing streets.

   Metadata: tap / google-maps / none → None

8. **Check: Confirm You Are Navigating**

   As you begin, your location (a blue dot) should move along the route on the map as you walk. If the directions are not updating, check that location services are still enabled.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 3

Validator: True; visible words: 272

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These general instructions will help you get walking directions in Google Maps on most phones, computers, or tablets. Some labels or layouts may differ slightly depending on your device or app version.

1. **Prepare: Check Your Internet Connection**

   Make sure your phone, tablet, or computer can access the internet. This is necessary to search for locations and view directions in Google Maps.

   **Safety:** If you plan to walk to the library, choose a safe path, watch for traffic, and be aware of your surroundings when using your device outside.

   Metadata: none / google-maps / none → None

2. **Open Google Maps**

   Find and open the Google Maps app on your phone or tablet, or go to the Google Maps website in your computer’s browser.

   Metadata: none / google-maps / open-app → google-maps-official-v1

3. **Search for a Library Nearby**

   Tap or click on the search bar at the top of the screen. Type 'library' and press search, or select a suggested result if it appears. Google Maps should show a list or map of libraries near your current location.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

4. **Choose Your Library Destination**

   Look through the suggested libraries and tap or click on the one you want to visit. This should open more information about the chosen library.

   Metadata: tap / google-maps / none → None

5. **Start Walking Directions**

   Tap or click the button labeled 'Directions'. Then select the walking icon (it usually looks like a person walking). Google Maps will now show a walking route.

   Metadata: tap / google-maps / review-route → None

6. **Review the Route and Begin Navigation**

   Check the estimated walking time, distance, and the route on the map. Tap 'Start' to get step-by-step walking directions if you want guidance as you go.

   Metadata: tap / google-maps / none → None

7. **Check: Verify Directions**

   Confirm that the library name and address on your screen match your intended destination, and that the walking directions look correct before starting your walk.

   **Safety:** Always be aware of your surroundings when walking and following directions on your device. If possible, glance at your screen only when it’s safe to do so.

   Metadata: none / google-maps / none → None

### How do I safely pay for something online? — run 1

Validator: True; visible words: 365

**Title:** How to Safely Pay for Something Online

**Notice:** These instructions apply to most online shopping and bill payment websites or apps. Some details may be slightly different depending on which site or app you use. Always confirm you are on a trustworthy site before entering payment details.

1. **Prepare to Pay**

   Have your payment method ready—such as a credit card, debit card, or a secure online payment account (like PayPal). You do not need to share your card PIN or account password with any seller. Keep these private.

   **Safety:** Make sure you are on the official website or app of the seller before entering any payment information. Avoid paying through links sent by unknown contacts or suspicious emails.

   Metadata: none / other / none → None

2. **Check the Website’s Security**

   Before entering payment details, make sure the payment page is secure. Most browsers show a padlock symbol to indicate encrypted connections; do not continue if the browser warns you about the site’s security.

   **Safety:** Check for signs the connection is secure. Look for a small padlock symbol near the website address in your browser and make sure there are no browser security warnings.

   Metadata: none / other / none → None

3. **Enter Payment Details on the Website Only**

   Carefully type your payment information (such as your name, card number, expiration date, and security code) into the payment form on the checkout page. Never send payment details through email, text message, phone call, or chat.

   Metadata: type / other / none → action-type-v1

4. **Review Payment Information**

   Before confirming, check that the recipient, total amount, and any fees or dates shown on the checkout page match what you expect. If something looks wrong, stop and contact the seller directly to check.

   Metadata: none / other / none → None

5. **Confirm Your Payment**

   Follow the site’s instructions to finalize your payment, such as clicking a 'Confirm' or 'Pay Now' button. Some sites may ask for extra confirmation, such as a one-time code sent to your phone or email.

   Metadata: tap / other / none → None

6. **Secure Codes and Passwords**

   If asked, enter any security codes (such as a one-time password) using the official secure prompt—never by message or phone. This adds an extra level of security for your payment.

   **Safety:** Do NOT enter your card PIN, online banking password, or any one-time approval/code into a chat, message, or phone call. Only enter these if prompted by your payment provider’s official page as part of the secure payment process.

   Metadata: type / other / none → action-type-v1

7. **Verify Payment Confirmation**

   After you pay, look for a confirmation message or email. It may include an order number or payment receipt. If you do not receive confirmation, check your order or payment status on the website before trying again.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 2

Validator: True; visible words: 349

**Title:** How to Safely Pay for Something Online

**Notice:** These are general instructions for online payments. Steps may look different depending on the website or app you are using. Never share banking PINs, account passwords or one-time codes with sellers or helpers.

1. **Choose a Trusted Seller**

   Before making a purchase, confirm that the online shop or seller is reputable. Look for reviews, ratings, or recommendations from reliable sources.

   **Safety:** Only shop from websites or sellers you trust. Check their reputation or reviews if you are unsure.

   Metadata: none / other / none → None

2. **Go to the Official Payment Page**

   When ready to pay, ensure you are using the official website or app of the seller. Look for security warnings in your browser or app (such as warning messages or lock icons), but remember, a lock icon does not guarantee the seller is trustworthy.

   **Safety:** Always start payment within the official website or app. Avoid links sent by strangers or found in suspicious messages.

   Metadata: none / other / none → None

3. **Enter Your Payment Details**

   Carefully fill out the payment form with your card number, expiration date, and security code, or choose a secure payment service like PayPal if available. Never share your banking PIN or account password here.

   **Safety:** Do not enter sensitive details in chat messages or emails. Enter payment details only on the official payment or checkout page of the site or app.

   Metadata: type / other / none → action-type-v1

4. **Check Order and Recipient Details**

   Before confirming payment, review your order: Check item names, total price (including any extra charges), and the recipient or seller’s name. Make corrections if you see errors before proceeding.

   **Safety:** Review the full details before submitting your payment. Make sure the recipient, items, total amount, and any fees are correct.

   Metadata: none / other / none → None

5. **Complete the Payment**

   Submit your payment by clicking the official 'Pay Now' or 'Confirm' button on the website or in the app. Do not send card information using email, phone call, or messaging app.

   Metadata: tap / other / none → None

6. **Check Payment Confirmation**

   After submitting payment, wait for a confirmation message or receipt from the seller or website. Save or write down any order number, payment receipt, or confirmation email you receive.

   Metadata: none / other / none → None

7. **Verify Payment Status Before Retrying**

   If there is no clear confirmation, check your order status on the website or look at your email for confirmation before trying to pay again.

   **Safety:** If you do not receive a confirmation, do not try to pay again until you verify your payment status to avoid double payments.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 3

Validator: True; visible words: 327

**Title:** How to Safely Pay for Something Online

**Notice:** These are general best practices for online payments. Always check the specific website’s instructions and ask a trusted helper if you are unsure.

1. **Check the Seller and Item**

   Before making a payment, make sure the website or seller is trustworthy. Search for reviews or ask people you trust if they have used the seller before. Check that the item, price, and details are correct.

   **Safety:** Never share your account password, banking PIN, or one-time approval code with anyone, including people who claim to help.

   Metadata: none / other / none → None

2. **Open the Payment Page Safely**

   Open the official website or secure payment platform for the product or service you wish to buy. Look for browser security signs, such as a padlock or security warning, which mean your connection is encrypted, but know this alone does not prove the seller is trustworthy.

   **Safety:** Do not click unfamiliar links sent in messages or emails. Go directly to the official website when possible.

   Metadata: none / other / none → None

3. **Enter Payment Information Carefully**

   When you’re ready to pay, fill in your card details or select your preferred payment method only in the official payment form. You may need to enter your name, card number, expiration date, and security code. Only enter these details into the website's secure checkout form, not in a message, chat, or email.

   **Safety:** If the payment form looks suspicious or asks for unusual information, stop and check with someone you trust.

   Metadata: type / other / none → action-type-v1

4. **Check Payment Details Before Confirming**

   Review the item, recipient, total amount, and any fees shown in the summary. Make sure everything is correct before clicking the button to confirm or send your payment.

   **Safety:** Always review the payment summary before final confirmation.

   Metadata: none / other / none → None

5. **Confirm and Monitor Your Payment**

   After you send the payment, look for a confirmation message, email, or receipt. Some purchases may take time to process. Check your account or order status with the seller to see if your payment went through. If you do not receive any confirmation or are unsure, contact the seller using their official contact information before trying again to avoid duplicate payments.

   **Safety:** Do not enter your card details to pay a person directly outside an official checkout process.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 1

Validator: True; visible words: 345

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Instructions are general and may need minor adjustments based on your specific washing machine model.

1. **Sort Your Laundry**

   Separate your clothes into loads by color (whites, darks, colors) and by fabric type (delicates, heavy fabrics). Check for any items with specific washing instructions or hand-wash labels.

   **Safety:** If you are unsure about your clothes’ care instructions, check the label inside each item. Avoid mixing delicate fabrics or colors that may bleed.

   Metadata: none / other / none → None

2. **Check Pockets and Fastenings**

   Empty all pockets to avoid damage. Fasten buttons and zippers to reduce clothing wear.

   Metadata: none / other / none → None

3. **Load the Washing Machine**

   Place one sorted load of laundry evenly into the washing machine drum.

   **Safety:** Do not overload the machine; leave some space for the clothes to move freely.

   Metadata: none / other / none → None

4. **Add Detergent**

   Open the machine detergent drawer or lid. Add the correct amount of detergent to the appropriate compartment. If using fabric softener, add it to the marked section if available.

   **Safety:** Measure detergent according to the instructions on the detergent package and your load size. Too much detergent can leave residues.

   Metadata: none / other / none → None

5. **Choose the Washing Cycle**

   Turn the cycle selector or press buttons to choose the suitable cycle (such as 'Normal', 'Delicate', 'Quick', or as described in your machine’s guide). Colder water is gentler and saves energy; warmer water cleans heavy soils better.

   Metadata: none / other / none → None

6. **Start the Machine**

   Close the machine lid or door securely and press the ‘Start’ button. If your machine has an older style, you may need to pull out the dial or press another control to begin.

   Metadata: none / other / none → None

7. **Wait for the Cycle to Finish**

   Wait until the washing machine finishes the selected cycle. The machine will usually beep, click, or stop spinning when done.

   **Safety:** Do not open the door/lid while the machine is running, especially with front-loading models.

   Metadata: none / other / none → None

8. **Remove and Check Your Laundry**

   Open the lid or door and take out the clean clothes. Check if everything looks clean and detergent-free. If anything is still dirty, check for machine problems or try another wash cycle.

   Metadata: none / other / none → None

9. **Dry Your Clothes**

   Proceed to dry your laundry as needed, following any garment-specific drying instructions.

   **Safety:** Wet clothes can develop smells if left in the machine. Move them quickly to the dryer or hang them out to dry.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 2

Validator: True; visible words: 295

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Steps may vary depending on the type of washing machine. If your machine has special settings or features, refer to the labels on your machine for those specifics.

1. **Sort Your Laundry**

   Separate your clothes by color (light, dark, white) and by fabric type if needed. Remove items from pockets and close zippers or buttons.

   **Safety:** Check that clothing labels do not require hand-wash or dry-clean only.

   Metadata: none / other / none → None

2. **Load the Washing Machine**

   Place your sorted clothes into the washing machine drum, but do not overfill. Leave some space at the top so clothes can move freely.

   **Safety:** Overloading the machine can prevent a proper wash and may damage your machine.

   Metadata: none / other / none → None

3. **Add Detergent**

   Measure detergent according to the instructions on the detergent packaging. If using liquid or powder, add it to the appropriate compartment or directly into the drum, depending on your machine's instructions.

   **Safety:** Some machines require detergent in a special compartment; check your machine's instructions or look for labeled sections.

   Metadata: none / other / none → None

4. **Select Wash Settings**

   Choose a wash cycle on your machine. Common cycles are ‘Normal’ for everyday clothes, ‘Delicate’ for lighter fabrics, and ‘Heavy’ for towels or jeans. Select water temperature—‘Cold’ is safest for most clothes, especially colors.

   **Safety:** Using the correct settings for fabric and color will help protect your clothes.

   Metadata: none / other / none → None

5. **Start the Machine**

   Close the machine door or lid securely. Press the ‘Start’ button (or turn the dial to start if your machine has one). The machine will begin washing, which usually takes 30–60 minutes.

   **Safety:** Electricity and moving parts are involved—keep hands away from the moving drum.

   Metadata: none / other / none → None

6. **Remove Clothes When Done**

   Wait until the machine stops. Open the door/lid and take out your washed clothes. Check that no clothes are left inside.

   **Safety:** Wet clothes left in the machine for too long can develop an odor.

   Metadata: none / other / none → None

7. **Check Your Result**

   Your clothes should feel clean and smell fresh. If any detergent remains or clothes still look dirty, you may need to run a rinse cycle or repeat the wash.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 3

Validator: True; visible words: 387

**Title:** How to Wash Clothes Using a Washing Machine: A Beginner’s Guide

**Notice:** These instructions offer general guidance for a typical household washing machine. Exact controls and features may differ, so check your machine's labels and instructions if possible. If your washer uses non-English labels, try having someone help with translation or use a translation app.

1. **Check Clothing Labels and Sort Laundry**

   Read the care labels inside your clothes to see if anything needs special washing (for example, 'hand wash only'). Sort your laundry by color: keep whites and light colors together, and dark or bright colors separate. Also separate items that shed lint (like towels) from those that attract it (like black pants).

   **Safety:** Never reach into the drum while the machine is operating or spinning. Keep the power cord and plug dry.

   Metadata: none / other / none → None

2. **Prepare the Washing Machine**

   Open the washing machine door or lid. Check that the drum is empty and clean. Make sure the power is plugged in and the water supply (if separate) is turned on.

   Metadata: none / other / none → None

3. **Load Your Clothes**

   Place your sorted clothes loosely into the drum. Don’t overload: clothes should move freely for best washing. Close the door or lid securely until it clicks.

   Metadata: none / other / none → None

4. **Add Laundry Detergent (and Fabric Softener, if used)**

   Check if your machine has a detergent drawer, dispenser, or if you add detergent directly into the drum. Pour in the recommended amount according to the product label and load size. If using fabric softener, add it in the correct compartment or as directed.

   **Safety:** Check the detergent packaging for exact amount and never mix products unless the label says it is safe.

   Metadata: none / other / none → None

5. **Select a Washing Program**

   Turn the program dial or press the program button to choose the appropriate setting. For general laundry, use 'Normal' or 'Cotton'. For delicate items, select 'Delicate' or 'Gentle Wash'. Adjust water temperature if needed (cold for colors, warm or hot for whites, unless labels specify otherwise).

   Metadata: none / other / none → None

6. **Start the Machine**

   Press the 'Start' or 'On' button. The machine will fill with water and begin washing.

   Metadata: tap / other / none → None

7. **Unload the Washer**

   Once the cycle finishes, the machine will stop and may beep or show a light. Open the machine and remove your clothes promptly to prevent musty smells.

   **Safety:** Wait for all motion and noise to stop before opening the machine. Water inside may be hot; use care.

   Metadata: none / other / none → None

8. **Check Your Laundry**

   Check that everything is clean and has been rinsed well—no extra detergent or unwanted spots. If needed, re-wash any items that still look dirty.

   Metadata: none / other / none → None

9. **Dry Your Clothes**

   Hang items on a clothesline or drying rack, or place them in a dryer if one is available and appropriate for the fabric. Check clothing labels for drying instructions.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 1

Validator: True; visible words: 422

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:**

1. **Gather Supplies and Prepare Area**

   Collect a new, slightly larger pot with drainage holes, fresh potting soil, newspaper or a mat to protect your work area, and a small trowel or spoon. If your pot does not have drainage holes, use it only for plants that can tolerate extra moisture.

   **Safety:** If the plant or soil is heavy, ask for help to avoid straining your back. Keep potting soil off surfaces that could be stained or damaged.

   Metadata: none / other / none → None

2. **Water the Plant**

   Water your plant a day before repotting. This helps the soil stick together, making it easier to remove the plant from its current pot without too much mess.

   Metadata: none / other / none → None

3. **Remove the Plant from its Old Pot**

   Gently tip the plant sideways, holding the stems or base (not the leaves). Tap the bottom or sides of the pot until the root ball loosens. Lift the plant out carefully. If the plant is stuck, run a blunt knife around the inside edge of the pot.

   Metadata: none / other / none → None

4. **Check and Loosen the Roots**

   Inspect the roots. If they are tightly wound in circles (root-bound), gently tease the roots apart with your fingers. Trim off any black or mushy roots with clean scissors.

   Metadata: none / other / none → None

5. **Add Soil to the New Pot**

   Put fresh potting soil in the bottom of the new pot. The plant should sit at the same soil level as it was in the old pot. Adjust the amount of soil so the root ball will be about 1 inch below the rim.

   Metadata: none / other / none → None

6. **Place the Plant in the New Pot**

   Set the plant in the center of the new pot. Hold it upright with one hand while you fill in around the sides with more potting soil. Firm the soil gently with your fingers so the plant stands straight, but do not pack the soil tightly.

   Metadata: none / other / none → None

7. **Water and Clean Up**

   Water the plant slowly until water runs out the bottom of the pot. Add more soil if it settles, keeping the soil below the rim. Wipe or rinse away any spilled soil from leaves and surfaces.

   Metadata: none / other / none → None

8. **Check Placement and Clean Tools**

   Place the repotted plant back in its usual spot or in partial shade for a few days if it looks stressed. Wash your hands and tools with soap and water.

   Metadata: none / other / none → None

9. **Completion Check**

   Check that the plant stands up straight in its new pot, the soil is moist but not soggy, and water drains freely. The plant should adjust over the next week. If leaves wilt, keep the plant out of direct sunlight and check soil moisture before watering again.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 2

Validator: True; visible words: 292

**Title:** How to Repot a Houseplant Into a Larger Pot

**Notice:**

1. **Gather Your Materials**

   You will need your houseplant, a pot that is 1–2 inches larger in diameter than the current pot, fresh potting soil, a small gardening trowel or large spoon, and gloves if you prefer.

   **Safety:** If your plant is heavy or the pot is large, ask for assistance to avoid injury or breakage.

   Metadata: none / other / none → None

2. **Prepare the New Pot**

   Check that your new pot has drainage holes at the bottom. Place a piece of mesh or a small flat stone over the hole to prevent soil loss. Add a thin layer of fresh potting soil at the bottom.

   Metadata: none / other / none → None

3. **Gently Remove the Plant**

   Tip the old pot slightly while supporting the base of the plant. Slide the plant and root ball out gently. If the plant resists, tap the sides of the pot, or squeeze the sides if it’s flexible. Loosen any tightly wound roots at the bottom.

   Metadata: none / other / none → None

4. **Place the Plant in the New Pot**

   Set the plant in the center of the new pot. The top of the root ball should sit about an inch below the rim of the new pot.

   Metadata: none / other / none → None

5. **Add Fresh Potting Soil**

   Fill in around the plant with fresh potting soil. Press down gently to remove air pockets, but don’t pack too tightly. Stop when the soil level reaches an inch below the pot’s rim.

   Metadata: none / other / none → None

6. **Water Thoroughly**

   Pour water slowly over the soil until it drains from the bottom of the pot. Wait a few minutes, and pour off any excess water collected in the saucer.

   Metadata: none / other / none → None

7. **Check Your Work**

   Ensure the plant is upright and stable. The soil should feel moist and the plant should not wobble. Place the repotted plant back in its usual location, away from direct harsh sunlight for a few days to let it settle.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 3

Validator: True; visible words: 442

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** No device-specific steps are required for this practical task. These instructions apply to manually repotting common houseplants. If your plant has special needs or is very delicate, check for instructions about that species.

1. **Gather Your Materials**

   Collect your plant, a pot one size larger (with drainage holes), fresh potting soil suited to your plant type, a small trowel or spoon, and optionally, gloves, newspaper or a tray to protect your surface, and a watering can.

   **Safety:** Wear gloves if you have sensitive skin or are handling plants with irritating sap. Work on a surface that can get dirty.

   Metadata: none / other / none → None

2. **Prepare the New Pot**

   Place a small layer of fresh potting soil at the bottom of the new pot. If the drainage holes are large, you may add a piece of broken pot or a coffee filter to cover holes and prevent soil from spilling out, but do not block drainage completely.

   Metadata: none / other / none → None

3. **Remove the Plant from Its Current Pot**

   Gently tip your plant sideways, supporting the plant at the base. Tap or squeeze the pot's sides, then carefully slide the plant and root ball out. If it is stuck, gently use a spoon or your fingers around the edges to loosen it. Avoid pulling hard on the stem, as this can damage the plant.

   Metadata: none / other / none → None

4. **Loosen the Roots**

   Gently loosen any tangled or circling roots with your fingers. If the roots are tightly packed, tease them out a little so they can spread into the new soil. Remove any dead or rotten roots if you notice them (they will be mushy or dark).

   Metadata: none / other / none → None

5. **Position the Plant in the New Pot**

   Place the plant in the center of the new pot on top of the fresh soil. Check that the top of the root ball sits about 2cm (about 1 inch) below the rim of the new pot, so there's space for watering.

   Metadata: none / other / none → None

6. **Fill in with New Soil**

   Add potting soil around the sides of the root ball, pressing gently with your fingers or a spoon to fill gaps. Do not pack the soil too tightly; keep it slightly loose so water and air can reach the roots.

   Metadata: none / other / none → None

7. **Water the Plant**

   Water thoroughly until water drains from the bottom of the pot. This helps settle the soil and remove air pockets. If the soil settles low, add a bit more around the base. Let extra water drain away.

   Metadata: none / other / none → None

8. **Finish and Clean Up**

   Wipe off any soil on the pot or leaves and return the plant to its usual place. Dispose of old soil and clean up your workspace.

   **Safety:** Be gentle when moving your plant, especially if it is heavy or top-heavy.

   Metadata: none / other / none → None

9. **Completion Check**

   The plant should sit upright in its new pot, not wobbly, with soil about an inch below the rim and moist from watering. Wait at least a week before adding fertilizer, as roots need time to adjust.

   Metadata: none / other / none → None

## Round 2

### How do I get walking directions to a nearby library using Google Maps? — run 1

Validator: True; visible words: 259

**Title:** Getting Walking Directions to a Nearby Library in Google Maps

**Notice:** Instructions are based on general Google Maps features. Button locations and labels may look slightly different on your device, but the steps will be similar.

1. **Open Google Maps**

   Find and open the Google Maps app on your phone, tablet, or computer. If you're not signed in, you can still use the core features.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Search for 'library' Nearby**

   Tap the search bar at the top and type 'library'. As you type, you may see suggestions—select one if appropriate. Google Maps will show libraries near your current location on the map.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Choose a Library**

   Look at the map and list of libraries. Tap on one library you want to visit. This will bring up details about the library.

   **Safety:** If you're outside or about to walk, be aware of your surroundings. Watch for traffic and obstacles when looking at your phone.

   Metadata: tap / google-maps / none → None

4. **View Directions**

   Tap the 'Directions' button. You will see different travel options (such as car, public transport or walking) appear at the top or bottom of the screen.

   Metadata: tap / google-maps / none → None

5. **Select Walking Option**

   Look for the walking icon (often looks like a person walking). Tap it to show the walking route and estimated time.

   Metadata: tap / google-maps / none → None

6. **Start Following the Directions**

   Tap 'Start' or 'Navigate' to begin the step-by-step navigation. The app will guide you with onscreen directions and voice prompts (if your volume is up). You will see your route on the screen.

   **Safety:** Before starting to walk, make sure you know the first steps of the route and check that your phone is easy to access but safe to carry.

   Metadata: tap / google-maps / none → None

7. **Check Progress and Arrival**

   During your walk, you can check your progress on the screen. Once you arrive at the library, Google Maps will show that you’ve reached your destination.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 2

Validator: True; visible words: 263

**Title:** Getting Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions are general for the Google Maps app or website, as no specific device was mentioned. You do not need an account, but you do need access to Google Maps and a connection to the internet. You can allow location access for more accurate directions from your current position, but you can also enter your starting location manually if preferred.

1. **Open Google Maps**

   Find and open the Google Maps app on your phone or tablet. If you are using a computer, go to the Google Maps website in your browser.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Enter 'library' in the search bar**

   Tap or click the search bar at the top of the screen and type 'library'. Press Enter or tap Search to see libraries nearby.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Choose a library from the results**

   Review the list or map of libraries that appear. Tap or click on the library you would like to go to for more information.

   Metadata: none / google-maps / none → None

4. **Tap 'Directions'**

   Find and tap the 'Directions' button, often shown as a blue icon. This will open the screen to plan your route to the selected library.

   Metadata: tap / google-maps / none → None

5. **Set your starting location if needed**

   If prompted, check that your starting location is correct. If it does not show your current location or you want to start from somewhere else, type your starting address in the box provided.

   Metadata: type / google-maps / none → None

6. **Select the walking option**

   At the top of the screen, tap the walking icon (usually a person walking) to see walking directions. This shows the route for walking to the library.

   Metadata: tap / google-maps / review-route → None

7. **Follow the directions to the library**

   Read the step-by-step directions or start navigation by tapping 'Start'. Walk along the route shown, following instructions on the screen.

   **Safety:** Stay aware of your surroundings while following directions, especially when crossing streets.

   Metadata: tap / google-maps / none → None

8. **Check you have arrived at the library**

   When you reach your destination, the map will indicate that you have arrived. Look for the library sign or building to make sure it matches the name and address you chose.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 3

Validator: True; visible words: 278

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions use general Google Maps features and may look slightly different on your device.

1. **Prepare: Make Sure You Have Google Maps**

   Check that your phone or tablet has the Google Maps app installed, and that it can use location services (GPS). If you are connected to Wi-Fi or mobile internet, your location will be found more accurately. No account sign-in is required to search and get directions.

   Metadata: none / google-maps / none → None

2. **Open the Google Maps App**

   Find and tap the Google Maps icon on your home screen or app list to open the app.

   Metadata: tap / google-maps / open-app → google-maps-official-v1

3. **Search for the Nearest Library**

   Tap the search bar at the top. Type "library" and tap the search button. The app should show a list and map of nearby libraries. Make sure your location is on so it shows places close to you.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

4. **Select the Library You Want to Visit**

   Look through the results and tap the name or marker for the library you want to go to. This will bring up details about that library, such as the address and opening hours.

   Metadata: tap / google-maps / none → None

5. **Choose Directions**

   Tap the 'Directions' button (often looks like a blue arrow) on the library’s information screen.

   Metadata: tap / google-maps / none → None

6. **Select Walking Directions**

   At the top of the screen, tap the walking person icon to switch from driving to walking. The app will show you a walking route, with the estimated time and distance.

   **Safety:** Pay attention to your surroundings and use sidewalks or designated paths when following walking directions.

   Metadata: tap / google-maps / none → None

7. **Check and Start Your Route**

   Review the route on the map. To begin, tap 'Start' (or similar) to get step-by-step walking directions. Your location dot will move as you walk.

   Metadata: tap / google-maps / none → None

8. **Completion Check**

   You should be able to follow the walking directions on your screen and see your progress as you approach the library.

   Metadata: none / google-maps / none → None

### How do I safely pay for something online? — run 1

Validator: True; visible words: 362

**Title:** How to Safely Pay for Something Online

**Notice:** These are general safety guidelines for making online payments on any device. For specific apps or sites, screens may look different.

1. **Check the Website and Seller**

   Before entering your payment details, check that the website is the official one for the business or seller you wish to pay. Look for the business’s name in the address bar and read reviews or find their official contact information if you’re uncertain.

   **Safety:** Make sure you are on the correct website, especially if you followed a link or searched for it. Fake websites can look very convincing.

   Metadata: none / other / none → None

2. **Prepare Your Payment Method**

   Have the payment card, digital wallet or online payment account (like PayPal) ready. Only enter your payment details into the checkout or payment form on the seller’s website or trusted payment service.

   **Safety:** Do not enter your banking PIN, online banking password or any one-time codes received from your bank into the website or share them with others.

   Metadata: none / other / none → None

3. **Enter Payment Information Carefully**

   Fill in your payment details in the website’s payment form. This usually includes your card number, expiry date, name, and the card security code. Double-check the amount and recipient before confirming.

   **Safety:** Card security codes (the 3 or 4 digits on your card) are only for legitimate payment forms. Never enter them into messages, emails, or calls.

   Metadata: type / other / none → action-type-v1

4. **Check for Secure Connection (if on a website)**

   Look for a padlock icon in your browser’s address bar, which shows your information is encrypted. Still, confirm you are on the official website before proceeding.

   **Safety:** A padlock or ‘secure’ connection means your information is encrypted but does not prove the seller is trustworthy. Always verify the seller separately.

   Metadata: none / other / none → None

5. **Complete Any Required Bank Verification**

   Some payments may ask for a code sent to your phone by your bank. Enter this securely in the payment form, not elsewhere.

   **Safety:** If you need to enter a one-time code sent by your bank, do so only in the approved form on the website, not over the phone or by email.

   Metadata: type / other / none → action-type-v1

6. **Check for Payment Confirmation**

   After submitting your payment, look for a confirmation page or message. Some sellers also send an order or payment confirmation email. If you do not receive confirmation or the payment status is unclear, check the order status on the website or contact the seller before trying again, to avoid duplicate payments.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 2

Validator: True; visible words: 394

**Title:** How to Safely Pay for Something Online

**Notice:** These steps provide general guidance for making online payments on most websites or apps. Always check that you are on the official website or trusted app before entering payment details, and follow any additional safety tips provided by your bank.

1. **Prepare for Payment**

   Make sure you have your payment method ready. This is usually a credit card, debit card, or a secure online payment account like PayPal. Double-check the item or service you want to buy, the total price, and any extra fees before proceeding.

   **Safety:** Never enter payment details unless you are sure the website or app is genuine and you want to make a purchase.

   Metadata: none / other / none → None

2. **Check Website or App Security**

   Before entering payment details, check that there is a padlock icon or that the browser shows a secure connection. Make sure there are no browser warnings about security or untrusted sites.

   **Safety:** Look for a padlock or a message saying the connection is secure, but remember this does not guarantee the seller is trustworthy.

   Metadata: none / other / none → None

3. **Enter Payment Details Securely**

   On the payment screen, carefully enter your card number, the expiration date, and the card’s security code (usually a three-digit number on the back for most cards), or follow the instructions for your chosen method like PayPal. Never enter private banking PINs, passwords or one-time approval codes here. Only enter your card details into the seller’s official payment form.

   Metadata: type / other / none → action-type-v1

4. **Review Your Order First**

   Check all payment details—make sure the item or service is correct, the price and any fees are accurate, and the recipient is who you expect. Do not confirm the payment unless everything is correct.

   Metadata: none / other / none → None

5. **Complete the Payment**

   Click the button to submit your payment (often labeled 'Pay', 'Place Order', or 'Confirm'). Wait for the confirmation message—this may take a moment.

   Metadata: tap / other / none → None

6. **Check for Confirmation**

   After payment, look for a receipt, order number, or confirmation message on the screen. You may also receive an email or notification from the seller and, if applicable, your payment provider. Keep this as your proof of payment.

   Metadata: none / other / none → None

7. **If Unsure, Check Your Payment Status**

   If you do not receive a confirmation, check your online banking or payment account for recent transactions before trying the payment again. This helps avoid duplicate charges.

   Metadata: none / other / none → None

8. **Tips for Safe Online Payments**

   An encrypted (secure) connection does not prove the seller is genuine—always check that you trust the seller or the website. If something feels suspicious, contact the seller or your bank for help before proceeding.

   **Safety:** Payment-form security codes (like the CVC or CVV) are not the same as your bank PIN or one-time approval codes. Never disclose your banking PIN or one-time codes to anyone.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 3

Validator: True; visible words: 349

**Title:** How to Safely Pay for Something Online

**Notice:** These steps provide general tips for safe online payment. For specific shopping websites or bank apps, the details may differ but the safety principles remain the same.

1. **Check the Website**

   Before buying, make sure the website is reputable. Look for customer reviews on independent sources, and check for a clear returns policy and customer service contact.

   **Safety:** Only shop on trusted, well-known websites. Avoid unfamiliar websites unless you check their reputation and reviews first.

   Metadata: none / other / none → None

2. **Make Sure the Connection Is Secure**

   Check for a padlock symbol near the website address in your web browser before entering payment details. Avoid shopping on public Wi-Fi, where personal information is less secure.

   **Safety:** An encrypted connection (often shown as a padlock in your browser near the website's address) helps protect your information, but does not prove the seller is trustworthy. Always check the seller by other means too.

   Metadata: none / other / none → None

3. **Choose a Safe Payment Method**

   Whenever possible, use debit or credit cards, or trusted services like PayPal, for extra buyer protection. Avoid direct wire transfers or sending cash.

   Metadata: none / other / none → None

4. **Enter Payment Information Carefully**

   On the secure checkout page, fill in your card number, expiry date, and security code, or log in to your secure payment service (like PayPal). Double-check that you are on the correct site and not a lookalike.

   **Safety:** Never enter your banking PIN or a one-time approval code anywhere except your own banking app or bank's official website. Only enter your card details (including security code on the back) on the secure checkout page of a trusted shop.

   Metadata: type / other / none → action-type-v1

5. **Check Details Before Confirming**

   Review the recipient (seller), items or service, total payment amount, and any fees before clicking the final 'Pay' or 'Confirm' button. If anything seems wrong or confusing, do not continue and seek help if needed.

   Metadata: none / other / none → None

6. **Watch for Confirmation**

   After payment, look for a clear confirmation screen or email with your order details. Keep this information until your order is received. If confirmation does not appear, check your email or the website's order history before trying again to avoid double payment.

   Metadata: none / other / none → None

7. **Tips and Reminders**

   Never share your card details, security codes, or any banking credentials by phone, chat, or email. Payment-form card security codes are different from private banking PINs or one-time approval codes; only enter them on a trusted checkout form.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 1

Validator: True; visible words: 316

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Washing machines may look different, but most have similar controls. If you have a specific detergent or fabric, check its label for advice.

1. **Prepare Clothes and Detergent**

   Empty all pockets, close zippers, and check clothing labels for any special instructions (such as 'hand wash only' or 'delicate cycle'). Sort clothes into similar colors (light and dark), as mixing can cause colors to run.

   **Safety:** Do not overload the machine—leave some space above the clothes to prevent damage or poor cleaning.

   Metadata: none / other / none → None

2. **Load Clothes**

   Place your sorted clothes loosely into the washing machine drum. Do not press them down tightly.

   **Safety:** If you’re sensitive to detergents, wear gloves.

   Metadata: none / other / none → None

3. **Add Detergent**

   Add laundry detergent to the correct compartment (usually marked on the machine). Use the amount recommended on the detergent package. Some machines have liquid or powder detergent compartments.

   Metadata: none / other / none → None

4. **Select a Wash Setting**

   Close the machine door. Turn the dial or press the button to choose the right setting based on your clothes (such as 'Cotton', 'Delicate', or 'Mixed'). If available, use cold water for most clothes to save energy and protect fabrics. Check that the settings match your laundry type.

   Metadata: none / other / none → None

5. **Start the Machine**

   Press the 'Start', 'On', or similar button to begin washing. The machine should make some noise and start filling with water.

   **Safety:** Do not open the door once the wash has started; this may cause water to spill.

   Metadata: tap / other / none → None

6. **Check Progress**

   Most machines have a display or indicator showing that the cycle is running. Listen for normal sounds (water filling, turning drum), and check for any error lights. Wait for the cycle to end before opening the door or lid.

   Metadata: none / other / none → None

7. **Unload Clothes**

   When the cycle ends (the display or sound will indicate this), open the door or lid and carefully remove your clean, damp clothes. Place them into a basket. Leave the door slightly open to let the machine dry.

   Metadata: none / other / none → None

8. **Final Check**

   Make sure the machine is empty and turn it off if needed. Confirm that the clothes are clean and ready for drying (air dry or use a dryer as needed).

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 2

Validator: True; visible words: 291

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** These are general steps for using a typical home washing machine. Controls and detergent instructions can vary. If your machine is very different, check any labels or symbols on the controls and adapt as needed.

1. **Sort Your Laundry**

   Separate your clothes by color (light, dark, white) and by fabric type if possible. Remove anything from pockets.

   **Safety:** If you have difficulty lifting, ask for help with heavier loads.

   Metadata: none / other / none → None

2. **Check Garment Labels**

   Look at the care labels inside your clothes for washing instructions, such as recommended water temperature and cycle.

   Metadata: none / other / none → None

3. **Load the Washing Machine**

   Open the washing machine door or lid. Place your sorted clothes inside but do not overload—fill about half to three-quarters full, so clothes can move freely.

   Metadata: none / other / none → None

4. **Add Detergent**

   Measure the amount of detergent as directed on the detergent packaging. Pour it into the detergent drawer or directly into the drum, according to your machine’s instructions and detergent type (liquid or powder).

   Metadata: none / other / none → None

5. **Select the Wash Settings**

   Choose the appropriate cycle on your machine (such as cotton, synthetic, or delicate) and select temperature according to the garment care labels. Most everyday clothes do well in cold or warm water and a standard cycle.

   Metadata: tap / other / none → None

6. **Start the Machine**

   Close the lid or door securely. Press the ‘Start’, ‘On’, or equivalent button to begin the wash cycle. You should hear the machine begin to fill with water or start moving.

   Metadata: tap / other / none → None

7. **Wait Until the Cycle Finishes**

   The machine will wash, rinse, and spin your clothes. Wait until it either signals that it is finished or the indicator light shows the cycle is complete.

   Metadata: none / other / none → None

8. **Unload the Clothes**

   Open the door or lid after the machine stops. Take the clothes out promptly to prevent wrinkles and musty smells.

   Metadata: none / other / none → None

9. **Check for Cleanliness**

   Check a few items. If everything looks and smells clean, you’ve finished. If not, repeat with a shorter wash or check for remaining stains.

   Metadata: none / other / none → None

10. **Hang or Dry Clothes**

   Hang your clothes to dry or use a dryer, following care label instructions.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 3

Validator: True; visible words: 380

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Instructions may vary slightly depending on your washing machine's brand and model. For best results, refer to your machine's manual for any specific features.

1. **Sort Your Clothes**

   Divide your laundry into separate piles, usually by color (e.g., whites, darks, colors) and by fabric type (e.g., towels, delicates). This helps prevent color transfer and damage to delicate items.

   **Safety:** Check your clothing labels for washing instructions. Do not overload the machine to prevent damage or ineffective cleaning.

   Metadata: none / other / none → None

2. **Check Pockets and Prepare Laundry**

   Empty all pockets and close any zippers or buttons. Shake out clothes and unroll sleeves or pant legs to help them wash properly.

   **Safety:** Remove anything in the pockets that could damage your clothes or the machine.

   Metadata: none / other / none → None

3. **Add Clothes and Detergent**

   Open the washing machine door or lid. Loosely load your sorted clothes into the drum. Pour the recommended amount of laundry detergent into the correct compartment or directly into the drum, as the detergent label or machine instructions recommend.

   **Safety:** If unsure, use less detergent rather than too much. Too much soap can leave residue or cause too many suds.

   Metadata: none / other / none → None

4. **Choose Wash Settings**

   Select your desired cycle (such as 'Normal', 'Delicate', or 'Heavy') and adjust water temperature (cold, warm, or hot) as needed for your laundry. Use 'cold' for most clothing to prevent shrinkage and color fading.

   **Safety:** Check the detergent and garment labels for water temperature recommendations, especially for colored or delicate items.

   Metadata: tap / other / none → None

5. **Start the Washing Machine**

   Press the 'Start' or 'On' button to begin the washing cycle. The machine will fill with water, mix the detergent, and start washing your clothes.

   **Safety:** If your washing machine starts immediately after pressing start, keep hands and objects clear of the drum.

   Metadata: tap / other / none → None

6. **Wait for Cycle to Complete**

   Allow the machine to finish the wash, rinse, and spin cycles. Most machines will beep or indicate when the cycle is done.

   **Safety:** Wait until the cycle is completely finished before opening the door to avoid water spillage on front-load washers.

   Metadata: none / other / none → None

7. **Remove Clean Clothes**

   Open the washing machine and take out your clean clothes. Check that everything is washed and there are no items left inside.

   **Safety:** Wet clothes left in the machine can develop odors or mold if not removed promptly.

   Metadata: none / other / none → None

8. **Completion Check**

   Check that your clothes are clean and rinsed properly. If you notice extra soap or unwashed spots, you may need to run a rinse cycle. Your laundry is now ready to be dried according to your clothes' drying instructions.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 1

Validator: True; visible words: 314

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** You do not need special equipment, but clean pots and tools are important for plant health.

1. **Gather Materials**

   Prepare a new pot that is 1–2 inches (2–5 cm) larger in diameter than your plant’s current pot. Make sure it has drainage holes. Also gather fresh potting soil, a small trowel or scoop, gloves if you prefer, and newspaper or a tray to protect your work area.

   **Safety:** If your plant is heavy or the pot is large, ask for help lifting to avoid strain.

   Metadata: none / other / none → None

2. **Remove the Plant from Its Pot**

   Gently tip the plant sideways and support the base. Tap or squeeze the sides of the pot to loosen the soil. Slowly pull the plant out, keeping the root ball intact. If stuck, use a blunt tool (like a spoon) to gently loosen the edges.

   **Safety:** If the plant is prickly or irritating, wear gloves.

   Metadata: none / other / none → None

3. **Loosen the Roots**

   Gently tease apart any roots that are tightly wound. Prune away any dead or mushy roots with clean scissors.

   Metadata: none / other / none → None

4. **Prepare the New Pot**

   Place a layer of fresh potting soil in the bottom of the new pot. The goal is for the top of the plant’s root ball to sit about 1 inch (2–3 cm) below the rim.

   Metadata: none / other / none → None

5. **Position the Plant**

   Place the plant in the center of the new pot. Add or remove soil under the root ball to get the right height. The plant should sit upright and steady.

   Metadata: none / other / none → None

6. **Fill Around the Plant**

   Add fresh soil around the sides of the root ball, pressing gently to remove air pockets. Do not pack the soil too tightly.

   Metadata: none / other / none → None

7. **Water the Plant**

   Water the plant thoroughly until water drains from the bottom. Add more soil if it settles after watering, keeping soil level below the pot rim.

   Metadata: none / other / none → None

8. **Check and Clean Up**

   Check that the plant sits upright and soil is moist but not soggy. Wipe down the pot and tidy your area. Place the plant in a spot with the right light for its type.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 2

Validator: True; visible words: 330

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:**

1. **Gather All Necessary Materials**

   Prepare the items you will need: your houseplant, a larger clean pot with drainage holes, suitable potting soil for your plant type, gloves (if desired), a small trowel or spoon, and a tray or newspapers to catch soil spills. Provide water for after repotting.

   Metadata: none / other / none → None

2. **Prepare the New Pot**

   Place a thin layer of fresh potting soil at the bottom of the new pot. Do not fill the pot completely—just enough to raise the plant slightly above the rim when placed inside.

   Metadata: none / other / none → None

3. **Remove the Plant from Its Current Pot**

   Gently tip the old pot sideways and carefully loosen the plant. Support the base and slide the plant out. If stuck, tap the sides or squeeze the pot gently if it is flexible.

   Metadata: none / other / none → None

4. **Loosen Plant Roots**

   Carefully loosen the roots at the bottom and sides with your fingers. If roots are tightly wound (root-bound), gently tease them apart, but try not to break them.

   Metadata: none / other / none → None

5. **Place the Plant in the New Pot**

   Position the plant upright in the center of the new pot. The base of the main stem should sit about an inch below the rim. Adjust the soil layer beneath if needed.

   Metadata: none / other / none → None

6. **Fill Around the Plant with Soil**

   Gently add potting soil around the plant, filling up the sides. Press the soil lightly with your fingers to remove big air pockets, but do not pack tightly. Stop when soil reaches about an inch below the pot’s rim.

   Metadata: none / other / none → None

7. **Water the Plant**

   Water gently until water drains from the bottom. This helps the soil settle. If needed, add a bit more soil after watering to keep the plant stable.

   Metadata: none / other / none → None

8. **Check and Clean Up**

   Check that the plant is standing upright and not leaning. Wipe away loose soil from the outside of the pot and tidy the area.

   Metadata: none / other / none → None

9. **Monitor the Plant for Stress**

   Over the next few days, keep the plant out of direct sun and watch for wilting or stress. Water only if soil becomes dry to the touch.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 3

Validator: True; visible words: 377

**Title:** How to Repot a Houseplant Into a Larger Pot

**Notice:** These instructions fit most common houseplants and pots. Always check your plant’s tag or care instructions for specific needs.

1. **Gather Supplies**

   Find a pot that is 1–2 inches larger in diameter than your current pot, fresh potting soil suitable for your plant type, a trowel or large spoon, and a watering can. Ensure the new pot has drainage holes.

   **Safety:** Some plants may cause mild skin irritation; consider wearing gloves, especially if you have sensitive skin.

   Metadata: none / other / none → None

2. **Water the Plant**

   Water your plant lightly a few hours before repotting. This helps the root ball hold together and reduces stress on the plant.

   Metadata: none / other / none → None

3. **Prepare the New Pot**

   Place a layer of fresh potting soil at the bottom of the new pot. If the drainage holes are large, cover them with a small piece of mesh or a coffee filter to prevent soil from falling out.

   Metadata: none / other / none → None

4. **Remove the Plant from Old Pot**

   Gently tip the plant sideways and carefully slide it out of the old pot, supporting the base of the plant. You might need to squeeze the sides or tap the pot to loosen the root ball.

   Metadata: none / other / none → None

5. **Loosen the Roots**

   Use your fingers to gently loosen and untangle any roots, especially if they are circling around densely. Trim any visibly dead or mushy roots with clean scissors.

   Metadata: none / other / none → None

6. **Position Plant in New Pot**

   Place the plant in the center of the new pot, holding it upright. Adjust the amount of soil at the bottom so the top of the root ball sits about 1 inch below the rim.

   Metadata: none / other / none → None

7. **Add Soil Around Roots**

   Fill in around the sides of the plant with fresh potting soil. Gently pat the soil down as you go to remove air pockets, but do not pack it too tightly. Leave a small gap at the top for watering.

   Metadata: none / other / none → None

8. **Water Thoroughly**

   Add water until it begins to drain from the bottom. Check that the plant is upright and stable.

   Metadata: none / other / none → None

9. **Clean Up and Place Plant**

   Wipe off any loose soil from the pot and leaves. Move the plant to a similar location as before. Avoid direct harsh sunlight for a few days to help it adjust.

   Metadata: none / other / none → None

10. **Check for Success**

   After one week, look for signs the plant has settled in: upright position, healthy leaves, and no excessive wilting. If the plant sags or leaves turn yellow, review care needs and water only when the soil begins to dry.

   Metadata: none / other / none → None

## Final round

### How do I get walking directions to a nearby library using Google Maps? — run 1

Validator: True; visible words: 275

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** Instructions assume that you already have the Google Maps app or access to Google Maps in your web browser. If asked for location access, allowing it helps find libraries near you but is not required if you wish to choose a starting point manually.

1. **Open Google Maps**

   Find and open the Google Maps app on your phone, tablet, or computer. If you don’t have the app, you can open Google Maps in your internet browser.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Allow Location Access (Optional)**

   If Google Maps asks to use your location, you can allow it for the most accurate nearby results. If you prefer not to or are not prompted, you can still search for libraries near a chosen location.

   Metadata: none / google-maps / none → None

3. **Search for Nearby Libraries**

   In the search bar at the top, type ‘library near me’ and then tap the search or enter button. You should see a list or map pins of libraries nearby.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

4. **Choose a Library**

   Look through the results and tap on the name of the library you wish to visit. This will open a details page for that library.

   Metadata: tap / google-maps / none → None

5. **Get Walking Directions**

   Tap the 'Directions' button. Then, select the walking icon (it usually looks like a person walking) to see routes for walking. You should see a map with a highlighted walking path from your current location (or chosen start point) to the library.

   **Safety:** Always pay attention to your surroundings when following walking directions outdoors. Watch for traffic and obstacles; keep your phone safely stored when crossing streets.

   Metadata: tap / google-maps / none → None

6. **Start Your Walk and Follow the Directions**

   Press 'Start' if prompted to begin real-time, step-by-step directions. As you walk, follow the directions on the screen. The map should update as you progress.

   Metadata: tap / google-maps / none → None

7. **Check You’re on Track**

   As you walk, periodically glance at the map or watch for any spoken directions to ensure you are following the right path. You should see your location moving along the highlighted route toward the library pin.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 2

Validator: True; visible words: 229

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions do not assume a specific device. You do not need an account to search or get directions. If you want to start from your current location, allowing Google Maps to use your location makes it easier, but you can also enter another starting point manually. Interface details may vary.

1. **Open Google Maps**

   Find and open the Google Maps app on your phone or tablet. If you are using a computer, open your web browser and go to Google Maps.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Search for 'library' Nearby**

   In the search bar at the top, type 'library' and tap search. You can also include your city or area name (for example, 'library in [your town]') for better results.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Select a Library From the Results**

   Review the list or map of libraries that appear. Tap or click on a library that interests you to view its details, address, and opening hours if available.

   Metadata: tap / google-maps / none → None

4. **Get Directions**

   Tap or click the 'Directions' button (usually a blue icon with an arrow) on the library’s information page.

   Metadata: tap / google-maps / none → None

5. **Choose 'Walking' as the Travel Mode**

   At the top, look for different travel options and select the walking icon (usually looks like a person walking). This will adjust the directions for walking.

   Metadata: tap / google-maps / none → None

6. **Follow the Directions to the Library**

   Read the walking directions on the screen or press 'Start' to begin navigation with turn-by-turn spoken or written instructions, if available. Watch for any road closures or obstacles along your route.

   **Safety:** Be aware of your surroundings and follow pedestrian safety rules when beginning your walk.

   Metadata: tap / google-maps / none → None

7. **Check Your Progress**

   As you walk, you can check your position on the map. When you arrive at the library, the navigation should indicate you’ve reached your destination.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 3

Validator: True; visible words: 279

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions assume you already have access to Google Maps on your device and do not require signing in. Walking directions work best when your device's location setting is on, but you can also enter your starting point manually if needed. The exact appearance may vary depending on device and app version.

1. **Open Google Maps**

   Locate and open the Google Maps app on your device. The icon looks like a map pin on a multicolored background.

   Metadata: none / google-maps / open-app → google-maps-official-v1

2. **Type 'Library' in the Search Bar**

   Tap the search bar at the top of the screen and type 'library'. You can add your town or city name if you wish to be more specific. Then tap the search button (usually a magnifying glass).

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Select a Nearby Library from the List or Map**

   Look at the list of libraries shown, or tap one on the map that's close to you. Tap the name of the library you want to visit to view its details.

   Metadata: tap / google-maps / none → None

4. **Tap Directions**

   On the library's detail page, tap the 'Directions' button. This will bring up route options.

   Metadata: tap / google-maps / none → None

5. **Choose Walking as Your Travel Mode**

   At the top of the screen, tap the walking icon (it looks like a person walking) to see walking directions. If you see a prompt asking for location permission, allow it for more accurate directions, or enter your starting address manually.

   Metadata: tap / google-maps / none → None

6. **Review the Walking Route and Start Navigation**

   Check the route details shown on the screen. When you're ready, tap 'Start' (if available) to get turn-by-turn walking directions and guidance as you walk.

   **Safety:** Before starting your walk, check the route for any warnings or notices (such as construction or limited sidewalk access). Be aware of your surroundings and pay attention to local traffic and safety signs while walking.

   Metadata: tap / google-maps / review-route → None

7. **Confirm You Are Going to the Correct Place**

   Check the library’s name, address, and hours on the screen to make sure it matches where you want to go. If the details don’t look right, go back and select a different library.

   Metadata: none / google-maps / none → None

### How do I safely pay for something online? — run 1

Validator: True; visible words: 461

**Title:** How to Safely Pay for Something Online

**Notice:** These instructions apply to most online shops and payment forms, not specific to a particular device. Follow any additional security advice given by your own bank or payment provider. Do not enter your private banking PINs or one-time approval codes into retail sites—these are only for your bank's official use.

1. **Check the Website and Seller**

   Before you enter any payment details, confirm that you are buying from a trustworthy shop or seller. Avoid clicking on links in messages or emails; instead, type the shop's address directly or use a known bookmark. Read reviews about the seller if this is your first purchase.

   **Safety:** Make sure you are on the real website of the shop or seller, not a link from an email or message that could be fake. Look for browser security warnings, and check the seller's reputation if you are unsure.

   Metadata: none / other / none → None

2. **Check for a Secure Connection**

   Look for a security symbol (often a padlock near the address bar) to know your connection is encrypted. This protects your information as it is sent, but does not guarantee the shop itself is legitimate.

   **Safety:** A secure connection (often shown as a padlock in your browser) does not mean the seller is honest—always check the shop or site as well.

   Metadata: none / other / none → None

3. **Start the Checkout Process**

   Add your items to the cart or basket, then proceed to checkout or payment. Follow the on-screen steps until you reach the payment form.

   Metadata: tap / other / none → None

4. **Enter Your Payment Details**

   Fill in the required payment details such as your card number, expiration date, and security code (the three or four-digit code on your card). This security code is for payment forms only. Never disclose your private banking PINs or one-time bank codes here.

   **Safety:** Only enter your card details into the payment form on the retailer’s real site. Do not send your card numbers or security code to anyone in a message, email, or phone call.

   Metadata: type / other / none → action-type-v1

5. **Review Your Order Before Confirming**

   Check the summary of your order. Confirm the recipient and total cost are exactly as you expect. If anything looks wrong, go back and correct it, or contact customer support if you’re unsure.

   **Safety:** Check the item, recipient or seller name, amount, fees (if any), and estimated delivery date on the final confirmation screen. Make sure all details are correct before you continue.

   Metadata: none / other / none → None

6. **Complete Any Security Steps**

   If asked, complete the security check from your bank or card provider. Read and follow any instructions shown on their official form, app, or message. If you are not sure it’s real, contact your bank directly.

   **Safety:** Some banks or payment providers may ask you to complete an extra security check (like a text message code or banking app approval). Only follow instructions from your own official provider.

   Metadata: none / other / none → None

7. **Check for Payment Confirmation**

   After completing your payment, look for a confirmation screen or message from the shop. Reliable sites will provide an order reference number or send a confirmation email. If you do not receive confirmation, check your emails (including spam folders) or log in to your account on the seller’s site to review your orders before trying again.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 2

Validator: True; visible words: 346

**Title:** How to Safely Pay for Something Online: A Beginner’s Guide

**Notice:** These steps work for any secure checkout, not a specific store. For extra steps like bank-verification, follow your payment provider’s own instructions. Never share account passwords or approval codes with another person.

1. **Check the Seller**

   Make sure the store or website you want to buy from is reputable. Look for clear contact information, reviews from other customers, and no pressure to buy urgently.

   **Safety:** Only buy from sellers you trust. Do not rely on an encrypted (padlock) connection alone to judge trustworthiness—a secure website can still belong to a scammer. If you have doubts, ask someone you trust for another opinion before paying.

   Metadata: none / other / none → None

2. **Go to the Checkout Page**

   Add your chosen item(s) to the cart and proceed to checkout. If available, review your order—check product, amount, and shipping details.

   **Safety:** Never share your personal banking PIN or approval codes. Card security codes (the 3 or 4 numbers usually on the card) may be entered only in the payment form—never send them through messages or calls.

   Metadata: tap / other / none → None

3. **Verify Secure Connection**

   Check that the checkout page shows a padlock symbol in the address bar (this means your connection is encrypted). This helps keep your payment details private, but does not guarantee the seller is trustworthy.

   Metadata: none / other / none → None

4. **Enter Payment Details Securely**

   Type your card details directly into the payment form: card number, name, expiry date, and the security code (the code on your card). Do not give your banking PIN or one-time approval codes. Do not send your card details or security code to any person by message, call, or email.

   Metadata: type / other / none → action-type-v1

5. **Confirm Purchase and Payment**

   Carefully review the recipient (store), item(s), total amount, and shipping details. Only when these are correct, tap the button to confirm or pay. Do not rush—make sure the details are what you expected.

   **Safety:** If additional verification (like a bank SMS code) is required, follow the instructions from your own bank or payment provider in their trusted app or website—not through an unexpected message or call.

   Metadata: tap / other / none → None

6. **Check for Confirmation**

   Look for a confirmation message or email from the seller. This often includes an order number or receipt. If you are unsure your payment went through, check the order status on the seller’s website or contact the seller directly. Do not pay again until you are certain the first payment was unsuccessful.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 3

Validator: True; visible words: 411

**Title:** How to Safely Pay for Something Online

**Notice:** These instructions provide general safe practices for making online payments using a computer, tablet, or smartphone. Specific steps may vary depending on the website or service you use.

1. **Find a trustworthy seller or website**

   Before making a payment, double-check that you are on the correct seller's website or trusted online store. Look for contact information, customer service details, and clear descriptions of the products or services.

   **Safety:** Choose reputable, well-known websites or sellers. Avoid following payment links sent by strangers in emails, messages, or social media.

   Metadata: none / other / none → None

2. **Check for a secure connection**

   Before entering payment details, look for a padlock or security symbol near the address bar. This means your connection is encrypted and your information is less likely to be intercepted.

   **Safety:** A padlock or encrypted connection shows your connection is private, but it does NOT guarantee the seller's honesty. Never use an insecure (unlocked) site for payments.

   Metadata: none / other / none → None

3. **Choose your payment method**

   Select your preferred method for paying online. Credit and debit cards are common, but some sites also accept payment services like PayPal. Use a method that offers buyer protection if possible.

   Metadata: none / other / none → None

4. **Enter your payment details into the official checkout form**

   Fill out the payment form on the website with your card number, the expiry date, and the 3- or 4-digit card security code. Only enter this information into the official checkout form, not in messages, emails, or unfamiliar pop-ups.

   **Safety:** Do not enter your bank login password, PIN, or one-time approval codes sent by your bank unless you are in the bank’s own official website or app. Never send card details, passwords, or codes to another person outside the legitimate payment form.

   Metadata: type / other / none → action-type-v1

5. **Review and confirm your payment**

   Before clicking Pay, check the final amount, recipient or store name, and the items or services. Make sure everything is correct and as you expect.

   Metadata: tap / other / none → None

6. **Complete any verification steps if needed**

   You may be asked to enter a one-time code from your bank or payment provider. Follow the instructions on your screen to complete the payment safely. Do not share this code with anyone.

   **Safety:** If prompted for extra approval, follow your bank or provider’s instructions using their own official app or website. Do not send codes to others.

   Metadata: type / other / none → action-type-v1

7. **Look for a payment confirmation**

   After submitting your payment, watch for a confirmation screen or email from the store or service provider. Save or write down any order or confirmation number displayed.

   Metadata: none / other / none → None

8. **Verify your order**

   If you do not get confirmation within a reasonable time, check your online account with the seller or payment provider, or contact customer service. Only retry payment if you are certain it did not go through, to avoid double payments.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 1

Validator: True; visible words: 304

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** These are general instructions for most household washing machines. If your machine has different controls, please refer to the labels or manual on your machine.

1. **Prepare Laundry and Supplies**

   Sort your laundry by color (for example, separate whites from colors) and fabric type if possible. Gather your laundry detergent, and, if needed, fabric softener or bleach. Check pockets for items like tissue, coins, or keys.

   **Safety:** Always check clothing tags for special care instructions or warnings before washing. Do not overload the machine.

   Metadata: none / other / none → None

2. **Open Machine and Load Clothes**

   Open the lid or door of your washing machine. Place your sorted clothes inside, leaving enough space for water and movement. Do not overfill.

   **Safety:** If you have never used your machine before, read any safety instructions or warnings on your washing machine's label.

   Metadata: none / other / none → None

3. **Add Detergent (and Other Products)**

   Measure the recommended amount of laundry detergent (and fabric softener or bleach if needed) according to package instructions. Pour detergent into the correct compartment or directly into the drum as instructed by your machine’s label.

   Metadata: none / other / none → None

4. **Select the Right Wash Cycle**

   Close the lid or machine door securely. Turn the dial or use the buttons to select a suitable wash cycle for your clothes—common cycles are 'Normal,' 'Delicate,' or 'Heavy.' Use cold water for colors and warm or hot for whites if the fabric allows.

   Metadata: none / other / none → None

5. **Start the Washer**

   Press the 'Start' or 'On' button to begin washing. The machine will fill with water and the cycle will run automatically.

   Metadata: tap / other / none → None

6. **Remove Clothes After Washing**

   When the cycle finishes, open the machine door or lid. Take out your clothes and check that everything looks clean. If clothes are heavily soiled or have a smell, you may want to run another wash.

   **Safety:** Wait until the machine has completely stopped and any locks or safety latches release before opening.

   Metadata: none / other / none → None

7. **Completion Check**

   Ensure the machine is empty, then either place your clothes in a dryer or hang them up to air dry, depending on your preference and the fabric types.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 2

Validator: True; visible words: 325

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:**

1. **Sort Your Laundry**

   Separate your clothes by color (light and dark) and fabric type if possible. This helps prevent colors from running and protects delicate items.

   **Safety:** Check the care labels on your clothes. Delicate or special fabrics may need different settings or handwashing.

   Metadata: none / other / none → None

2. **Load the Washing Machine**

   Place your sorted clothes loosely into the drum of the washing machine. Leave enough space for the clothes to move around during the wash.

   **Safety:** Overloading can prevent proper cleaning and damage the machine.

   Metadata: none / other / none → None

3. **Add Detergent**

   Measure the correct amount of laundry detergent according to the packaging instructions. Pour the detergent into the machine’s designated drawer or compartment. For most machines, this is clearly labeled.

   Metadata: none / other / none → None

4. **Close the Door or Lid**

   Make sure the door (for front-loading machines) or lid (for top-loading machines) is fully closed.

   **Safety:** Ensure the washing machine door or lid is securely closed before starting to prevent water leaks.

   Metadata: none / other / none → None

5. **Select the Wash Cycle**

   Choose the wash setting that matches your laundry. Common options include 'Normal', 'Delicate', 'Whites', or 'Quick Wash'. Use cold water for dark or colorful clothes and warm/hot water for whites or heavily soiled items (only if the fabric can handle it).

   Metadata: none / other / none → None

6. **Start the Washing Machine**

   Press the 'Start' button to begin the washing cycle. Some machines may require you to turn a knob or dial instead.

   Metadata: none / other / none → None

7. **Wait for the Cycle to Finish**

   The machine will display or indicate when the cycle is complete, often with a beep or light. Wait until it is finished before opening the door or lid.

   Metadata: none / other / none → None

8. **Unload and Check Your Laundry**

   Open the washing machine and take out your clothes. Check that they are clean and free of detergent. If any items are still soapy or dirty, repeat the wash with less detergent or a different cycle.

   **Safety:** Wet floors can be slippery. Remove clothes carefully.

   Metadata: none / other / none → None

9. **Dry Your Clothes**

   Hang your clothes to dry or put them in a dryer if you have one, following fabric care labels for drying instructions.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 3

Validator: True; visible words: 329

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** These instructions use general washing machine guidance. Controls and cycle options may vary depending on your washing machine model—refer to the labels and diagrams on your machine for specific buttons or dials. When using detergent, follow the amount recommended on your detergent package.

1. **Sort Your Laundry**

   Divide your clothes into groups, usually separating whites from colored items. Also, check care labels for any special washing instructions, and avoid washing delicate fabrics (like wool or silk) with regular laundry.

   **Safety:** Do not overload the drum; this can damage the machine and may not clean clothes properly.

   Metadata: none / other / none → None

2. **Load the Machine**

   Place one sorted laundry group into the washing machine drum. Do not fill it too tightly—leave some space so clothes can move freely.

   **Safety:** Check and empty pockets to avoid damage to clothes or the machine.

   Metadata: none / other / none → None

3. **Add Detergent**

   Measure the correct amount of detergent as suggested on your detergent packaging. Place liquid detergent in the designated drawer, or place powder or detergent pods in the main drawer or directly in the drum, according to your machine's instructions.

   Metadata: none / other / none → None

4. **Select Wash Cycle and Water Temperature**

   Turn the selector dial or press the correct button to choose your desired wash cycle (such as Normal, Delicate, or Quick). Set the water temperature if your machine allows: cold for most clothes, warm or hot for whites or heavily soiled laundry, unless your labels say otherwise.

   **Safety:** If your machine uses hot water, be careful to avoid scalding. Many washes can be done with cold or warm water.

   Metadata: none / other / none → None

5. **Start the Machine**

   Close the washing machine door securely. Press the Start or On button to begin the wash cycle. Listen for the machine to start filling or spinning, which is a sign it is operating.

   Metadata: none / other / none → None

6. **Unload the Clothes**

   Once the machine finishes (often signaled by a beep or light), open the door and take out your clean clothes promptly to prevent them from smelling musty.

   **Safety:** Wait until the cycle is finished and the drum has stopped completely before opening the door.

   Metadata: none / other / none → None

7. **Check Your Results**

   Look for any spots that may need to be washed again or items that still feel wet or unclean. If everything is clean, proceed to dry your laundry according to fabric instructions (either using a dryer or hanging to dry).

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 1

Validator: True; visible words: 381

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** These instructions are for repotting most common houseplants. The process may be a bit messy, so you might want to lay down newspaper or work outside. If your plant or pot has specific care instructions, follow those as well.

1. **Gather Required Materials**

   You will need: your houseplant, a larger pot with drainage holes, fresh potting soil suited to your plant type, a small trowel or spoon (optional), and a watering can. Lay down newspaper or a tarp if indoors to catch any soil that spills.

   **Safety:** If your plant has thorns or the soil is moldy, consider wearing gloves.

   Metadata: none / other / none → None

2. **Remove the Plant from Its Old Pot**

   Hold the base of your plant just above the soil and turn the pot sideways. Tap or gently squeeze the pot to loosen the root ball. Carefully slide the plant out. If it is stuck, run a thin tool along the inside edge or tap the bottom of the pot.

   **Safety:** Be gentle to avoid damaging the plant’s roots or stems.

   Metadata: none / other / none → None

3. **Loosen the Roots**

   If the plant's roots are tightly packed or circling the root ball, gently tease them apart with your fingers. This encourages healthy growth in the new pot.

   Metadata: none / other / none → None

4. **Prepare the New Pot**

   Add fresh potting soil to the bottom of the larger pot. The goal is to position the plant so its base (where the stem meets the soil) sits about 2–3 cm below the rim of the new pot. Adjust the amount of soil as needed.

   Metadata: none / other / none → None

5. **Place the Plant in the New Pot**

   Set the plant in the center of the new pot. Hold it upright with one hand and add more potting soil around the sides using your other hand or a trowel. Lightly press the new soil down to keep the plant stable, but don’t pack it too tightly.

   Metadata: none / other / none → None

6. **Water the Plant**

   Pour water slowly over the new soil until it drains from the bottom. This settles the soil around the roots. Add a bit more soil if the surface sinks, keeping the plant at the right height.

   Metadata: none / other / none → None

7. **Check for Excess Water and Clean Up**

   Make sure there are no pools of water under the pot. Wipe up any spilled soil. The plant should look upright, with fresh soil, and the base should not be buried too deep or sitting too high above the soil.

   Metadata: none / other / none → None

8. **Final Positioning**

   Place your repotted plant back in its normal spot, avoiding direct hot sunlight for a few days. Check the plant in a week to ensure it’s standing firmly and the leaves look healthy.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 2

Validator: True; visible words: 399

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** General instructions for any houseplant. If your plant has special care instructions (like orchids or succulents), check those as well before beginning.

1. **Gather Supplies**

   You will need: your houseplant, a pot that is about 2 inches (5 cm) wider than the current pot, fresh potting soil (suitable for your plant type), a small trowel or spoon, and gloves if you prefer.

   **Safety:** Wash your hands before and after, especially if the plant may be irritating or toxic.

   Metadata: none / other / none → None

2. **Prepare the New Pot**

   Check the new pot has a drainage hole. Add a layer of fresh potting soil at the bottom—just enough so when you set in the plant, the top of its root ball will be about an inch below the rim.

   **Safety:** If the plant or pot is heavy, ask for help to lift it.

   Metadata: none / other / none → None

3. **Remove the Plant from its Old Pot**

   Water the plant a few hours ahead to help it slip out more easily. Hold the plant gently near its base, tip the pot sideways, and tap the sides or squeeze the pot to loosen the soil. Carefully slide the plant and root ball out.

   **Safety:** Move gently to avoid damaging roots or stems.

   Metadata: none / other / none → None

4. **Inspect and Loosen the Roots**

   Gently loosen any roots that are circling strongly around the root ball. If needed, trim any dead or mushy roots. Do not pull hard.

   **Safety:** Check for any black, soft, or foul-smelling roots and trim with clean scissors.

   Metadata: none / other / none → None

5. **Set the Plant in the New Pot**

   Place your plant in the center of the new pot. Check that the plant’s base (where the stem meets the soil) is about an inch below the rim. Adjust soil underneath if needed.

   Metadata: none / other / none → None

6. **Fill in with Fresh Potting Soil**

   Add potting soil around the root ball. Gently press it down with your fingers or the trowel to remove air gaps, but don’t pack it too tightly. Fill until the soil level matches the root ball and sits an inch below the rim.

   Metadata: none / other / none → None

7. **Water Thoroughly and Check Drainage**

   Water the plant until you see moisture coming from the drainage hole. Let excess water drain out (do not let the pot sit in water). The soil should settle slightly—add a bit more if needed.

   Metadata: none / other / none → None

8. **Placement and Final Check**

   Wipe any spilled soil from leaves and pot. Place the plant back in its usual spot or another area with suitable light. Check after a week: the plant should look stable and not wobble in its new soil.

   **Safety:** Keep the plant out of direct strong sunlight for a few days to reduce shock.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 3

Validator: True; visible words: 416

**Title:** How to Repot a Houseplant Into a Larger Pot

**Notice:**

1. **Gather Required Materials**

   You will need your houseplant, a slightly larger pot with drainage holes, fresh potting soil, a small trowel or spoon, and a watering can. A sheet of newspaper or an old towel can help contain any mess.

   **Safety:** If your plant is delicate or spiky, wear gardening gloves to protect your hands.

   Metadata: none / other / none → None

2. **Check the New Pot**

   Make sure the new pot is only 2–5 cm (about 1–2 inches) wider in diameter than the old pot, and has holes at the bottom for drainage. This helps prevent overwatering and root rot.

   Metadata: none / other / none → None

3. **Prepare the New Pot**

   Place a layer of fresh potting soil at the bottom of the new pot. This layer should be deep enough so that when you move your plant, the top of its root ball will sit slightly below the rim of the new pot.

   Metadata: none / other / none → None

4. **Remove the Plant From the Old Pot**

   Gently tap around the outside of the old pot and tilt it sideways. Loosen the soil and carefully slide the plant out, supporting the base of the plant with your hand. If the roots are stuck, squeeze the pot gently or run a knife around the inside edge.

   Metadata: none / other / none → None

5. **Loosen the Roots**

   If the roots are tightly packed or circle around the root ball, gently tease some of them apart with your fingers. This helps the plant settle into its new soil.

   Metadata: none / other / none → None

6. **Place the Plant in the New Pot**

   Set the plant in the new pot on top of the soil layer. Adjust the amount of soil underneath so the top of the root ball sits about 2 cm (1/2 inch) below the rim. This helps prevent soil from spilling out when watering.

   Metadata: none / other / none → None

7. **Add Soil Around the Plant**

   Gently fill in gaps around the root ball with fresh potting soil. Press the soil lightly to remove air pockets but do not pack it too tightly. Leave a little space at the top so water doesn’t overflow.

   Metadata: none / other / none → None

8. **Water the Plant**

   Using your watering can, water the plant gently until water starts to drain out of the holes at the bottom of the pot. This settles the new soil around the roots.

   Metadata: none / other / none → None

9. **Check Drainage and Clean Up**

   Check to see water is draining from the bottom. Wipe up any spilled water or soil, and place your repotted plant somewhere suitable for its type (such as by a windowsill if it likes sunlight).

   **Safety:** Wait to see water come out from underneath the pot. If it doesn't, check that the drainage holes are not blocked.

   Metadata: none / other / none → None

## Round 4 — rejected shorter candidate (not retained)

### How do I get walking directions to a nearby library using Google Maps? — run 1

Validator: True; visible words: 227

**Title:** Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions assume you have a device with internet access and Google Maps. If you allow Google Maps to access your location, it can show nearby places automatically. If not, you can type your starting address. Some labels may vary slightly, but general actions are similar.

1. **Open Google Maps**

   Find and open the Google Maps app on your device. You may see a map with your current location marked if location access is enabled.

   Metadata: tap / google-maps / open-app → google-maps-official-v1

2. **Search for a nearby library**

   Tap on the search bar at the top of the screen. Type "library" and press search or enter. A list of nearby libraries or pins on the map should appear.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Select a library**

   Look at the options shown. Tap the name or pin of the library you wish to visit. You should see more details about that location.

   Metadata: tap / google-maps / none → None

4. **Choose 'Directions'**

   Tap the 'Directions' button. The screen will now prompt you for a starting point, usually your current location if enabled.

   Metadata: tap / google-maps / none → None

5. **Select walking as your travel method**

   At the top of the directions screen, tap the walking icon (it looks like a person walking). Walking routes will now display.

   Metadata: tap / google-maps / none → None

6. **Review and follow the walking route**

   Look over the suggested route. When ready, tap 'Start' to begin navigation. Follow the instructions given, and you’ll see the map adjust as you go along.

   **Safety:** Be attentive to traffic and surroundings before you begin walking while following directions. Do not look at your device continuously while moving.

   Metadata: tap / google-maps / review-route → None

7. **Check you are headed to the correct library**

   Before you start walking, check the library's name and address on the screen to make sure it matches the one you want to visit.

   Metadata: none / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 2

Validator: True; visible words: 196

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These are general steps for using Google Maps on a smartphone or tablet. The layout may differ slightly but most features are similar across devices.

1. **Open the Google Maps app**

   Find the Google Maps app icon on your device and tap it to open.

   Metadata: tap / google-maps / open-app → google-maps-official-v1

2. **Search for a library**

   Tap the search bar at the top and type 'library', then tap the search button. This will show libraries near your current location.

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Choose a library from the results**

   Look through the list or map markers for a library you want to visit. Tap on its name to select it. You should now see more details about this library on the screen.

   Metadata: tap / google-maps / none → None

4. **Open directions**

   Tap the 'Directions' button. This will show different ways to get there.

   Metadata: tap / google-maps / none → None

5. **Select walking as your travel mode**

   Find and tap the walking person icon at the top. Walking directions should appear.

   **Safety:** Be aware of your surroundings while walking. Watch for vehicles and crossings. Do not use your phone while walking through unsafe or unfamiliar areas.

   Metadata: tap / google-maps / none → None

6. **Check the route and estimated time**

   Review the blue line and the estimated time to make sure the route is correct and manageable. If not, you can choose a different library or adjust your route.

   Metadata: none / google-maps / review-route → maps-route-overview-v1

7. **Start navigation**

   Tap the 'Start' button to begin walking directions. Google Maps will guide you step by step.

   Metadata: tap / google-maps / none → None

### How do I get walking directions to a nearby library using Google Maps? — run 3

Validator: True; visible words: 229

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** You do not need to sign in to Google Maps to search for walking directions. If you want directions from your current location, you may be asked to allow location access.

1. **Open the Google Maps app**

   Find and open the Google Maps app on your phone or tablet. If you don't see it, look for an app with a colorful map pin icon labeled 'Maps'.

   Metadata: tap / google-maps / open-app → google-maps-official-v1

2. **Search for a nearby library**

   Tap the search bar at the top of the screen. Type 'library' and then tap the search button (often looks like a magnifying glass).

   Metadata: search / google-maps / enter-destination → maps-destination-entry-v1

3. **Choose the library you want to visit**

   Browse the list or map of libraries. Tap on the name or marker of the one you want directions to. Check the selected library's name and address on the next screen.

   Metadata: tap / google-maps / none → None

4. **Select walking directions**

   On the library's information page, tap the 'Directions' button. At the top, choose the walking icon (usually a person walking) to see routes for walking. Make sure your starting point is correct (it may be set to 'Your location').

   Metadata: tap / google-maps / none → None

5. **Start walking and follow the directions**

   Review the suggested walking route. Tap 'Start' or 'Navigate' to begin. Follow the voice or on-screen directions as you walk.

   **Safety:** Pay attention to your surroundings and follow local pedestrian safety rules while walking. Stop in a safe place before checking your phone for directions.

   Metadata: tap / google-maps / none → None

6. **Check for completion**

   When you arrive at the library, Google Maps will notify you. The app may say 'You have arrived' or show a checkmark. You can now close Google Maps or look up library information.

   Metadata: none / google-maps / none → None

### How do I safely pay for something online? — run 1

Validator: True; visible words: 308

**Title:** How to Safely Pay for Something Online

**Notice:** These steps provide general safety guidance for making online payments from any device. Always check that the website or seller is trustworthy before proceeding.

1. **Prepare your device and connection**

   Make sure your device (phone, tablet, or computer) has updated security software. Use a secure internet connection, like your home Wi-Fi, not public Wi-Fi.

   **Safety:** Only use your own device and internet connection for payments, not a shared or public computer.

   Metadata: none / other / none → None

2. **Check the website’s security**

   Before entering any personal or payment information, check that the website shows a padlock icon in your browser’s address bar.

   **Safety:** An encrypted connection (usually shown by a padlock icon in the address bar) helps protect your details from eavesdropping, but does not guarantee the seller is honest.

   Metadata: none / other / none → None

3. **Make sure the seller is trustworthy**

   Look for reviews or independent information about the seller before making a purchase. If you feel unsure about a seller, do not proceed.

   **Safety:** Do not trust sellers just because their website has a padlock icon. Research the seller’s reputation separately.

   Metadata: none / other / none → None

4. **Enter your payment details carefully**

   Fill in the payment form with your card information or use a recognised online payment method (such as PayPal, bank app, or digital wallet). Do not send card details in emails, texts, or chats.

   **Safety:** Only enter your card details in the payment form of the website after each of the above checks.

   Metadata: type / other / none → action-type-v1

5. **Complete purchase following instructions**

   Follow the on-screen instructions to confirm your payment. If your bank or payment provider asks you to verify the payment (for example, using your bank app or by entering a code), follow their instructions in their official app, website, or contact method, not through messages from unknown sources.

   **Safety:** Never share your personal approval codes or bank passwords with anyone.

   Metadata: tap / other / none → None

6. **Check for a confirmation**

   After you finish, look for a confirmation message or email from the seller. It should list what you purchased and the amount paid. If you do not receive confirmation, log in to the seller’s website or contact their customer support for help.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 2

Validator: True; visible words: 315

**Title:** How to Safely Pay for Something Online

**Notice:** These are general safety steps for online payments. Always check the seller is trustworthy using independent sources before sending money. Never share your banking PIN, password, or single-use approval codes with anyone. If you are unsure, ask someone you trust for help before completing any payment.

1. **Check the Website or Seller is Trustworthy**

   Before you pay, make sure you are on the correct website or app and that the seller is reputable. Search for reviews or use a well-known, trusted store.

   **Safety:** Check the name of the website or app you are using. Do not rely on looks; some fake sites copy the appearance of real ones.

   Metadata: none / other / none → None

2. **Check the Product or Service Details**

   Look at the product or service you want to buy. Make sure you clearly understand what you are paying for, including shipping fees and return policies.

   **Safety:** If you feel pressured or if prices look too good to be true, stop and check with someone you trust.

   Metadata: none / other / none → None

3. **Go to Checkout**

   When ready, go to the checkout or payment page. This is where you enter your payment details.

   Metadata: tap / other / none → None

4. **Enter Your Payment Details**

   Type your credit card or payment method details into the secure order form. Do not send this information through messages or emails.

   **Safety:** Do not enter card details into a message, email, call, or anything that is not an official order form.

   Metadata: type / other / none → action-type-v1

5. **Confirm the Amount and Details**

   Check that the item, total amount, and date are correct in the order summary. Only confirm the payment if all details are correct.

   **Safety:** Do not share your banking mobile codes, passwords, or single-use approval numbers.

   Metadata: none / other / none → None

6. **Wait for Confirmation**

   After submitting payment, wait for a confirmation message on the website, app, or email from the seller. Save or write down your order number or confirmation.

   Metadata: none / other / none → None

7. **Check Payment Status**

   If you do not receive confirmation, check your account or contact the seller using official channels (not links in emails or messages) to check your payment status.

   **Safety:** If you are not sure the payment went through, look for an order confirmation in your email or on the seller's website before trying again. Double payment sometimes happens if you refresh or repeat a payment step without checking.

   Metadata: none / other / none → None

### How do I safely pay for something online? — run 3

Validator: True; visible words: 298

**Title:** How to Safely Pay for Something Online

**Notice:** Online payment instructions can vary depending on the website or app. Use these general guidelines for safer online shopping. Always check that the seller or website is trustworthy before you pay. Never share banking PINs or passwords.

1. **Check the Seller’s Trustworthiness**

   Search for independent reviews, ratings, or experiences with the website or online seller. Look up the seller's contact details and privacy policy.

   **Safety:** Make sure the seller or website you are buying from is well-known or has many good reviews. Do not trust a website just because it looks professional.

   Metadata: none / other / none → None

2. **Go to the Payment Page Carefully**

   After selecting your items and beginning checkout, make sure the payment page looks normal and is easy to use.

   **Safety:** Do not enter payment information if you notice spelling errors, strange website addresses, or anything unusual about the page.

   Metadata: none / other / none → None

3. **Enter Card or Payment Details**

   Fill in your payment details on the checkout form. Double-check that you are filling in the correct boxes for your card number, expiry date, and security code if using a card.

   **Safety:** Only enter your card details—such as the card number, expiry date, and security code—into the official payment form on the website you trust. Never send them by message or email.

   Metadata: type / other / none → action-type-v1

4. **Complete Any Extra Verification Steps**

   If prompted, complete any extra steps (such as entering a code sent to your phone) using your bank’s or payment provider’s secure system.

   **Safety:** If you are asked for a PIN, password, or code, follow your bank’s or payment provider’s instructions inside their trusted app or website. Never share these codes or passwords with anyone.

   Metadata: none / other / none → None

5. **Check Payment Confirmation**

   After finishing payment, look for a confirmation message, order number, or confirmation email. This will show that your payment has been received by the seller.

   Metadata: none / other / none → None

6. **Tips if Something Seems Wrong**

   If you are unsure about the payment status or did not receive a confirmation, check your bank or payment provider’s app or statement for any deducted payments before trying again. Contact your bank immediately if you notice a payment you did not authorize.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 1

Validator: True; visible words: 212

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Different washing machines may have different controls. If your washing machine has special features or symbols, refer to its instruction manual. Avoid overloading the machine for best results.

1. **Sort your laundry**

   Separate your clothes by color (lights, darks, and whites) and fabric type. This can prevent color bleeding and damage.

   **Safety:** Handle detergent and laundry products as indicated on their labels. Avoid direct skin contact.

   Metadata: none / other / none → None

2. **Check clothing labels**

   Look at the care labels on your clothing for special washing instructions (such as cold wash only or gentle cycle).

   Metadata: none / other / none → None

3. **Load the washing machine**

   Open the washing machine door or lid and place your sorted clothes inside. Do not pack the machine too full; leave some space for washing.

   Metadata: none / other / none → None

4. **Add detergent**

   Measure the recommended amount of laundry detergent, as shown on the packaging, and add it to the detergent compartment or directly into the drum (check machine label for where to add).

   Metadata: none / other / none → None

5. **Choose a wash setting**

   Select a suitable wash program or cycle, such as 'Normal,' 'Delicates,' 'Quick Wash,' or 'Heavy,' based on your laundry. Adjust water temperature if needed.

   Metadata: none / other / none → None

6. **Start the machine**

   Close the door or lid securely and press the 'Start' button to begin washing.

   Metadata: none / other / none → None

7. **Remove washed clothes**

   When the cycle ends, open the door or lid and take out your clean laundry. Your clothes should feel damp but clean.

   **Safety:** Wait until the machine has fully stopped before opening. Hot water or steam may be present right after the cycle finishes.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 2

Validator: True; visible words: 277

**Title:** How to Wash Clothes Using a Washing Machine (General Instructions)

**Notice:** These steps provide general guidance for common washing machines. If your machine has special settings or requirements, check its manual or labels inside the lid or door.

1. **Sort and Check Your Laundry**

   Sort clothes into separate piles for lights, darks, and delicate fabrics. Check pockets and close zippers or buttons. Look for special washing symbols on garment labels if unsure.

   **Safety:** If you are washing clothes for someone with allergies or sensitive skin, use a mild detergent.

   Metadata: none / other / none → None

2. **Add Clothes to the Washing Machine**

   Open the washing machine door or lid. Place your sorted clothes loosely inside the drum.

   **Safety:** Do not overload the drum; keep room for clothes to move freely.

   Metadata: none / other / none → None

3. **Add Detergent**

   Place the recommended amount of detergent in the dispenser drawer or directly into the drum, depending on your machine type. You can add fabric softener in a separate compartment if you wish.

   **Safety:** Measure detergent following the packaging instructions to avoid too many suds.

   Metadata: none / other / none → None

4. **Select Wash Settings**

   Turn the dial or press buttons to choose the right cycle. For everyday clothing, a normal or cotton program with a 30–40°C (warm) wash is commonly suitable. Choose a gentle cycle for delicates.

   **Safety:** If unsure, use the default program for 'cotton' or 'daily' laundry.

   Metadata: none / other / none → None

5. **Start the Machine**

   Close the door or lid securely. Press the Start button. Listen for water filling and drum movement.

   Metadata: none / other / none → None

6. **Wait for the Cycle to Finish**

   Wait until the machine beeps, shows 'End', or unlocks the door/lid. Modern machines may display a countdown or end signal.

   **Safety:** Do not open the door or lid mid-cycle on front-loaders, as water may spill.

   Metadata: none / other / none → None

7. **Remove Your Clean Laundry**

   Open the door or lid once the wash has finished. Check that all items are clean and remove them to hang dry or place in a dryer.

   **Safety:** Wet clothes should be removed promptly to prevent mildew and musty smells.

   Metadata: none / other / none → None

### How do I wash my clothes using a washing machine? — run 3

Validator: True; visible words: 225

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** Steps below give general, safe instructions suitable for most household washing machines. Always check your machine's instruction manual and clothing care labels first for any special requirements.

1. **Prepare Your Laundry**

   Sort your dirty clothes by color (lights and darks) and fabric type (for example, separating towels from delicate items).

   **Safety:** Check pockets for coins, tissues, or sharp objects to avoid damaging clothes or the machine.

   Metadata: none / other / none → None

2. **Check Clothing Labels**

   Look at the care labels on your clothes for washing instructions. Some clothes need gentle cycles or cold water.

   Metadata: none / other / none → None

3. **Load the Machine**

   Place your clothes evenly into the washing machine drum.

   **Safety:** Do not overload the machine. Clothes should fit loosely inside the drum.

   Metadata: none / other / none → None

4. **Add Detergent**

   Put the correct type and amount of laundry detergent into the detergent drawer or directly into the drum if allowed.

   **Safety:** Only use the recommended amount. Too much detergent can cause residue.

   Metadata: none / other / none → None

5. **Set Wash Cycle and Temperature**

   Turn the washer's dial or use its buttons to choose the wash setting (such as 'Normal', 'Delicate', or 'Quick'). Select an appropriate water temperature (cold for colors and delicate, warm or hot for sturdy whites).

   Metadata: none / other / none → None

6. **Start the Machine**

   Press the 'Start' button or pull out the dial to begin washing.

   Metadata: tap / other / none → None

7. **Remove Clean Laundry**

   When the cycle finishes, open the door and take out your clean clothes promptly to prevent wrinkles or mildew.

   **Safety:** Wait until the drum fully stops spinning before reaching in.

   Metadata: none / other / none → None

8. **Check for Missed Items**

   Look inside the drum and around the seal for any small or missed items before closing the machine.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 1

Validator: True; visible words: 389

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** These steps work for most common potted houseplants. Always check your specific plant's care label for any special instructions. Avoid overwatering or breaking the roots.

1. **Gather Your Supplies**

   Prepare a new pot that is 2-5 cm (about 1-2 inches) larger in diameter than your current pot, fresh potting soil, and a watering can. Use a pot with a drainage hole, if possible.

   **Safety:** Wash your hands before and after handling soil or plants. If you have sensitive skin, wear gardening gloves.

   Metadata: none / other / none → None

2. **Remove the Plant from Its Old Pot**

   Loosen the soil at the edges by gently tapping the sides of the pot. Carefully hold the base of the plant, turn the pot on its side, and ease the plant out. Support the root ball and try not to pull hard on the stems.

   **Safety:** Move slowly to avoid spilling soil or damaging the plant.

   Metadata: none / other / none → None

3. **Inspect and Gently Loosen the Roots**

   Look at the roots; if you see they are tightly wrapped, gently tease them loose with your fingers. This helps the plant grow better in its new pot.

   **Safety:** Check for rotting, black, or mushy roots. Cut these off with clean scissors if found.

   Metadata: none / other / none → None

4. **Add Fresh Soil to the New Pot**

   Place some fresh potting soil into the bottom of the new pot so that the plant will sit at the same height it was in the old pot.

   Metadata: none / other / none → None

5. **Place the Plant into the New Pot**

   Position the plant in the center of the pot. Hold it upright while you add more potting soil around the root ball, pressing the soil gently to remove air pockets but not packing it too tightly.

   Metadata: none / other / none → None

6. **Water the Plant**

   Pour water gently into the soil until you see it drain from the bottom of the pot. If your pot has no drain hole, add just enough water so the bottom area feels evenly moist, not wet.

   **Safety:** Be careful not to overwater; most houseplants prefer soil that is moist but not soggy.

   Metadata: none / other / none → None

7. **Find the Right Spot**

   Return the plant to a location with the right amount of light as before. Wait a few days before adding fertilizer to let the plant settle into its new pot.

   **Safety:** Avoid placing the plant in direct sunlight immediately after repotting, as this can stress it while it adjusts.

   Metadata: none / other / none → None

8. **Check for Healthy Recovery**

   In the first week, check that the plant stands upright and the leaves look healthy (not limp or yellowing). If it droops, make sure it's not in drafts, direct hot sun, or standing water.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 2

Validator: True; visible words: 276

**Title:** How to Repot a Houseplant into a Larger Pot

**Notice:** These are safe, general steps for repotting most houseplants. Always read the plant care label for any special needs.

1. **Gather your supplies**

   Have a larger pot with drainage holes, some fresh potting soil, a small trowel or spoon, and gloves if you prefer.

   **Safety:** If the plant is heavy or prickly, ask someone for help to avoid injury.

   Metadata: none / other / none → None

2. **Remove the plant from its current pot**

   Hold the base of the plant gently and tip the pot sideways or upside-down. Tap the bottom if needed. Slide the plant out, supporting the roots and soil.

   **Safety:** Be careful not to break the plant’s stems.

   Metadata: none / other / none → None

3. **Loosen the roots**

   Gently loosen any roots wrapped tightly around the soil (these are called 'root-bound'). Try not to break them. Remove some old soil if it falls away easily.

   **Safety:** Do not pull hard; if it is stuck, gently squeeze or tap the old pot.

   Metadata: none / other / none → None

4. **Add soil to the new pot**

   Put some fresh potting soil in the bottom of the new pot. There should be enough so when the plant sits inside, its base is about 2-3 cm (or about 1 inch) below the rim.

   Metadata: none / other / none → None

5. **Place the plant in the new pot**

   Set the plant in the center of the new pot. Fill around the sides with fresh potting soil, gently pressing it down. The plant should stand upright and feel secure.

   Metadata: none / other / none → None

6. **Settle the plant and water**

   Lightly tap the pot on the table to help the soil settle. Water the plant thoroughly until some water drains from the bottom. Drain away any excess water.

   **Safety:** Do not press the soil down too firmly. Roots need air.

   Metadata: none / other / none → None

7. **Check your work**

   The plant should sit upright in the new pot, with no roots sticking far above the soil. The soil should be moist but not soggy.

   Metadata: none / other / none → None

### How do I repot a houseplant into a larger pot? — run 3

Validator: True; visible words: 301

**Title:** How to Repot a Houseplant Into a Larger Pot

**Notice:** These instructions are suitable for most common houseplants. Refer to the care label or instructions for your specific plant. Do not use sharp tools or chemicals unless the plant’s label recommends it.

1. **Prepare the New Pot**

   Choose a new pot that is slightly larger than the old one, with holes at the bottom for drainage. Place a layer of fresh potting mix in the bottom. Make sure the pot is clean.

   **Safety:** Be gentle with the roots and stem. Do not force the plant if it seems stuck. Wash hands after handling soil.

   Metadata: none / other / none → None

2. **Remove the Plant from Its Old Pot**

   Hold the plant gently near its base, tip the old pot on its side, and tap the sides softly until the plant slides out. Support the plant's stem and roots as you remove it.

   **Safety:** If the plant is heavy or difficult to hold, ask for help to avoid injury or damaging the plant.

   Metadata: none / other / none → None

3. **Loosen and Check the Roots**

   Carefully loosen tangled roots. Remove old, loose soil from the roots and trim away any dead or mushy roots, if present.

   **Safety:** Avoid pulling forcefully. If roots are wrapped tightly, gently loosen them with your fingers.

   Metadata: none / other / none → None

4. **Place the Plant in the New Pot**

   Position the plant in the center of the new pot, so the top of the roots (root ball) is about 2–3 cm (about an inch) below the rim. Fill fresh potting mix around the sides, gently pressing it to remove air pockets.

   Metadata: none / other / none → None

5. **Water the Plant**

   Add enough water so that excess drains out of the bottom of the pot. The soil will settle around the roots.

   Metadata: none / other / none → None

6. **Check Your Plant**

   The plant should sit upright and be stable in the new pot. Soil should be slightly moist but not soggy. If the plant leans, adjust soil and position as needed.

   Metadata: none / other / none → None

7. **Tip: Aftercare**

   Keep the plant out of direct sunlight for a few days to reduce transplant shock. Watch for wilting or yellow leaves, and water as needed when the top layer of soil dries out.

   Metadata: none / other / none → None
