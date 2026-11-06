# Phase 1.1 — Live instructional-quality comparison

> Historical evaluation, superseded by the [current MVP scope and evaluation plan](Universal_Learning_Framework_v2.md). Physical household/gardening/measurement trials are retained as actual historical evidence, not current Explore requirements. The experimental numerical validator was removed. Original outputs and findings below have not been rewritten; historical release recommendations are not the current release decision.

Six actual generations; one per task/version, no retries or selected best outputs. Baseline: Phase 1 working-tree prompt captured before correction, not the older production prompt. Corrected: Phase 1.1. Model requested gpt-4.1; all responses resolved to gpt-4.1-2025-04-14. English, strict unchanged guide schema, 5,000 maximum output tokens, store=false, default sampling, unknown device, blank country/clarification, no evidence. No app endpoint, learner session, production data or AI allowance RPC was used. No extra model calls were added to the application.

Unknown device yields no retrieved evidence under the current source-selection rules. This is a prompt/validator evaluation, not an authenticated UI or factual verification test. All six responses completed. Scores are human-style editorial assessments by Codex, not independent learner testing.

0 = absent/problematic; 1 = partial; 2 = strong. Visible words count whitespace-separated heading, instruction and safety-note text, excluding title/notice and metadata. These counts are comparative, not limits.

| Task | Version | Prepare | Do | Check | Tips | Clarity | Safety | Total | Words | Steps | Validator |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Maps | Phase 1 | 1 | 1 | 2 | 1 | 1 | 1 | 7/12 | 295 | 7 | Pass |
| Maps | Phase 1.1 | 1 | 2 | 2 | 1 | 1 | 1 | 8/12 | 292 | 7 | Pass |
| Payment | Phase 1 | 1 | 1 | 1 | 1 | 1 | 0 | 5/12 | 284 | 6 | Fail |
| Payment | Phase 1.1 | 2 | 2 | 2 | 1 | 1 | 0 | 8/12 | 363 | 7 | Pass |
| Laundry | Phase 1 | 1 | 1 | 2 | 1 | 1 | 0 | 6/12 | 364 | 10 | Pass |
| Laundry | Phase 1.1 | 1 | 1 | 1 | 1 | 1 | 1 | 6/12 | 331 | 10 | Pass |

## Interpretation

- Maps: 295 → 293 words, seven steps in both. Better separation and observable route cues; consistent Google Maps application metadata. Remaining problems: unsupported exact UI claims without evidence, incomplete location-permission explanation, destination-selection tagged enter-destination despite no entry action, and a mixed review/start step tagged review-route. Physical movement cues also assume current-location tracking is available.
- Payment: 285 → 364 words, six → seven steps. Corrected output passes the unchanged validator; baseline fails on its protocol prefix. Improved pre-confirmation details and explicit do-not-pay-twice recovery. However, the corrected output never explicitly says a padlock cannot prove merchant trustworthiness despite that prompt instruction. It also says not to share the card security code, then instructs entering it, and uses overly loose wording about people who are part of payment. Baseline also has an unsafe exception for sharing a verification code and omits an explicit final payment action. Safety scores remain zero for these material ambiguities.
- Laundry: 365 → 332 words, ten steps in both. Less duplication and no redundant completion-only heading. Still adds optional Extra Rinse and an unsupported universal three-quarters loading rule; no clear final cleanliness check. Baseline suggests pausing and opening a shaking machine without requiring it to stop/unlock safely, contributing to safety zero. Corrected output avoids that advice but is not fully reliable.
- No unnecessary device clarification in these samples. Six valid JSON-schema responses, five accepted by runtime parsing. Prompt compliance is probabilistic; passing structural validation is not proof of safe teaching.
- Encryption is distinct from merchant legitimacy: see https://consumer.ftc.gov/articles/online-shopping. This source is evaluation context, not evidence supplied to these model calls.

Recommendation: retain the local correction, but do not regard this sample as a production quality gate passed. Review the payment safety ambiguity, semantic asset selection and remaining generic-machine assumptions before release. Do not relax URL validation. Repeat unstable cases and include Burmese/older-adult review when authorized. No additional prompt adjustment was made after seeing these results.

## Complete generated instructions

The following reproduces every title, notice, heading, instruction and nonempty safety note verbatim. Technical source/action/application/intent fields remain in the raw local JSON; no instructions have been rewritten.

### Phase 1 — How do I get walking directions to a nearby library using Google Maps?

**Title:** Getting Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions work for most modern smartphones and computers with Google Maps. You do not need a Google account. If you have location services turned off, you will need to enter your starting location manually.

1. **Open the Google Maps App or Website**

   Find and open the Google Maps app on your phone. If you're on a computer, go to maps.google.com in your browser.

   **Safety:** Stay aware of your surroundings, especially when using your phone while walking. Do not follow the directions while crossing streets or in unsafe environments.

2. **Allow Location Access (if prompted)**

   If asked, allow Maps to use your device's location for more accurate directions. If you do not wish to share your location, you can type your starting address in the next step.

3. **Search for A Nearby Library**

   Tap the search bar at the top. Type 'library' and press search or enter. Maps will show libraries near you. Tap on the library you wish to visit.

4. **Review the Library Location**

   Look for the library on the map and in the information panel. Make sure this is where you want to go. If not, you can go back and choose another library from the map or list.

5. **Request Walking Directions**

   Tap the 'Directions' button. Then, select the walking person icon among the travel mode options to get walking directions.

6. **Follow the Suggested Route**

   Once walking directions appear, review the path and estimated travel time. Begin your journey, following the step-by-step directions on the screen.

   **Safety:** Check the route for safety, avoiding busy roads or unfamiliar areas if you feel uncomfortable. Make sure your phone is charged before you head out.

7. **Check Your Arrival at the Library**

   When you reach the location shown on your map, look for the library sign or entrance. Confirm you've arrived by matching the address or building name with the information in Google Maps.

   **Safety:** Check for signs or the building name to confirm arrival. If you get lost, recheck the map or ask someone nearby for help.

### Phase 1.1 — How do I get walking directions to a nearby library using Google Maps?

**Title:** How to Get Walking Directions to a Nearby Library Using Google Maps

**Notice:** These instructions work for most smartphones, tablets, and computers with Google Maps. Exact button locations or labels may vary slightly but the steps remain similar. No account is needed to get directions.

1. **Open the Google Maps App or Website**

   Find and open the Google Maps app on your device. If you are using a computer, go to the Google Maps website through your internet browser.

   **Safety:** Make sure your device is connected to the internet. Using your current location improves results, but you can also enter a starting point manually.

2. **Search for 'library' Nearby**

   In the search bar at the top, type 'library' and press search or the enter button. A list or map of nearby libraries should appear.

3. **Choose a Library Destination**

   Look at the options on the map or in the list. Tap or click the name of the library you want to visit. This will bring up more details for that place.

4. **Select 'Directions'**

   Tap or click the 'Directions' button on the library's information page. If prompted, confirm your starting location or enter your current address if it's not filled in.

5. **Choose Walking as Travel Mode**

   Look for the row of travel options (car, walk, public transport, etc.). Tap or click the walking person icon to view walking directions. The route will update to show the walking path.

6. **Review and Begin Your Route**

   Check the estimated walking time and route details on the map. When you are ready, follow the walking directions displayed, or tap 'Start' if you would like turn-by-turn guidance as you walk.

   **Safety:** Use a safe place to check your phone for directions before you start walking. Keep aware of your surroundings if you use your phone while walking.

7. **Check Your Progress**

   As you walk, you can follow your position moving along the route in the app. To confirm you’re headed to the correct library, match the name and address in the app with the building signs as you arrive.

### Phase 1 — How do I safely pay for something online?

**Title:** How to Safely Pay for Something Online

**Notice:** These are general safety tips for online payments. Steps may look different depending on which device, website, or app you're using. Never share sensitive payment details through email or unsecured messages.

1. **Check the website or app’s reputation**

   Before paying, check that the website address starts with 'https://' and look for a small padlock symbol in your browser's address bar. These show your connection is secure. Use official apps downloaded from trusted stores.

   **Safety:** Only make purchases from reputable websites or official apps. If you're unsure, look for reviews or ask a trusted friend or family member.

2. **Choose your payment method**

   Whenever possible, use a credit card or a known secure payment service like PayPal, Apple Pay, or Google Pay. If prompted, select your preferred payment method on the checkout page.

   **Safety:** Using credit cards or secure payment services gives you extra protection in case of fraud compared to a debit card or bank transfer.

3. **Enter your payment details securely**

   Carefully type your card details or sign in to your secure payment account as requested. Never save your payment information on public or shared devices.

   **Safety:** Only enter payment details on secure checkout pages. Double-check the website address for any typos that might indicate a fake site.

4. **Complete any security checks**

   If you receive a verification code, enter it only on the secure website or app. This extra step helps protect your account.

   **Safety:** Some shops will send you a code by text or email to confirm your identity. Do not share this code with anyone except to complete the purchase.

5. **Check your payment confirmation**

   After payment, look for a confirmation message or email with details of your purchase. This usually displays an order number and a summary of what you bought.

6. **Keep records and review your statements**

   Save your confirmation message or email. Later, review your bank or payment account statements to make sure the charge matches your purchase.

### Phase 1.1 — How do I safely pay for something online?

**Title:** How to Safely Pay for Something Online

**Notice:** These are general safety steps for online purchases if you already have a debit card, credit card, or e-wallet you feel comfortable using. If you need account setup help, check your bank, e-wallet provider, or a trusted family member first.

1. **Prepare: Choose a Trustworthy Website**

   Select a website you trust. Look for product reviews and a clear description of the seller. On your browser, check for a small padlock icon in the corner of the address bar. This means the connection is encrypted and safer for entering personal details.

   **Safety:** If a website looks suspicious or too good to be true, or asks for strange details, consider finding another site or asking someone you trust for advice before paying.

2. **Prepare: Gather Your Payment Details**

   Have your payment card (debit/credit) or e-wallet/app ready. Keep it nearby, but do not share card details with anyone who is not part of the payment process.

3. **Find and Review Your Order**

   Add the items you want to buy to your cart or basket. When ready, tap or click the 'Checkout' or 'Pay' button. Check the list of items, quantities, the total amount to pay, and your delivery address. Make sure everything matches what you want.

   **Safety:** Do not share your card’s security code or PIN with anyone. No legitimate seller needs your PIN.

4. **Enter Payment Information**

   Choose your payment method (card, e-wallet, or other). Enter your card number, expiration date, and security code (the 3 or 4 digits on your card). For e-wallets, you may be redirected to log in or approve the payment.

5. **Review Payment and Confirm**

   Check that the amount and recipient are correct. Look for a clear confirmation or summary before you submit the payment. Only tap or click 'Confirm' or 'Pay' when you are sure the details are correct.

   **Safety:** Check for unusual fees or requests for extra personal information. Stop if anything feels wrong.

6. **Check for Confirmation**

   After paying, you should see a confirmation screen or receive an email receipt. It should show what you bought, the amount paid, and estimated delivery information, if applicable. If you don’t see a confirmation, check your email (including the junk folder), or the order history in your account.

7. **If Unsure, Verify Your Payment**

   If you’re worried the payment did not go through, do not pay twice. First, check your bank or wallet statement for the charge. Contact the seller’s customer support using the information on their website if needed.

### Phase 1 — How do I wash my clothes using a washing machine?

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** This guide gives general steps; washing machines may look different depending on brand and model. Always check if there are special instructions on your machine or clothes labels.

1. **Sort Your Laundry**

   Separate your laundry into different loads, such as whites, dark colors, and delicate fabrics. This helps prevent colors from bleeding and protects delicate items.

   **Safety:** Check clothing labels for special washing instructions. Remove items from pockets to avoid damaging your clothes or machine.

2. **Check and Prepare Clothing**

   Look for stains and treat them gently before putting clothes in the machine if needed. Zip up zippers and close buttons to protect other clothing.

3. **Load the Washing Machine**

   Open the washing machine door (front or top, depending on your model). Place your sorted clothes loosely inside, making sure not to overfill. Leave some space so clothes can move around.

4. **Add Detergent**

   Add the correct amount of laundry detergent to the designated compartment or directly into the drum, depending on your machine. Use more for large or heavily soiled loads, but do not use too much.

5. **Select the Wash Cycle**

   Choose a wash cycle that matches your load: for example, a regular cycle for everyday clothes, gentle for delicate items, or a hot wash for whites. Use settings or dials on the machine's control panel.

6. **Start the Machine**

   Press the 'Start' or 'On' button. The machine will begin washing your clothes. It may take from 30 minutes to over an hour depending on the cycle.

   **Safety:** If the machine starts making loud noises or shaking, pause and open it to check for any unbalanced items.

7. **Wait for the Cycle to Finish**

   The machine will usually beep, chime, or unlock when finished. Some display a message or light. Do not try to open a locked door during the cycle.

   **Safety:** Wait until the machine has finished completely before opening. Opening early on some models can cause water to spill.

8. **Remove Clothes Promptly**

   Open the washer and take out the clothes as soon as the cycle ends to prevent musty smells or wrinkles. Check that nothing is left inside.

9. **Check for Cleanliness**

   Look over your laundry to make sure it's clean. If stains or dirt remain, you may need to wash the item again or treat the stains.

10. **Dry Your Clothes**

   Either hang your clothes to dry or use a dryer, following any care instructions on the clothing tags.

### Phase 1.1 — How do I wash my clothes using a washing machine?

**Title:** How to Wash Clothes Using a Washing Machine

**Notice:** These instructions give a general guide for automatic washing machines found in many homes. Machines can vary; if you have a manual or very old model, some controls may be different. Always check the labels on your clothes for special wash instructions.

1. **Sort Your Laundry**

   Separate your clothes by color (light and dark), fabric type, and washer care instructions if possible. This helps prevent colors from bleeding and protects delicate fabrics.

   **Safety:** Empty all pockets to avoid damaging your clothes or the machine. Remove necklaces, pins, and other items.

2. **Check Laundry and Machine for Problems**

   Look for stains or spots that might need special treatment first. Check that the washing machine is empty of previous laundry and that the inside is clean.

3. **Place Clothes in the Drum**

   Open the washing machine door or lid. Place your sorted clothes inside, leaving space at the top (do not overfill, about three-quarters full is ideal).

4. **Add Laundry Detergent**

   Use the correct amount of detergent according to the machine size and the product instructions. Pour it into the labeled detergent drawer, or directly into the drum if your machine supports that.

5. **Select the Right Wash Cycle**

   Turn the control dial or press the necessary buttons to choose a suitable cycle for your laundry. Most machines have settings such as 'Normal', 'Delicate', or 'Heavy.' For everyday clothes, 'Normal' or 'Cotton' is usually fine.

6. **Adjust Temperature and Extras if Needed**

   Set the water temperature (cold, warm, or hot) depending on your clothes’ care labels—cold is safer for most laundry. Add extra options like 'Extra Rinse' if desired.

7. **Start the Machine**

   Close the washing machine door or lid completely. Press the 'Start' or 'On' button to begin the wash.

   **Safety:** Do not place your hand inside the drum during operation.

8. **Check That the Cycle Has Started**

   You should hear the machine filling with water and moving. A display or light may show the cycle is active.

9. **Wait for the Cycle to Finish**

   Let the washing machine run until it finishes. Most machines will make a sound or switch off when done.

   **Safety:** Some machines lock the door during the cycle for safety.

10. **Remove Clean Clothes Promptly**

   Open the door or lid and take out your washed clothes. This helps prevent wrinkles and mildew.
