# Learner UI refinement — 4 November 2026

Implemented locally on `pilot/caregiver-usability`. No commit, push, merge, deployment, dependencies or database changes. Unrelated local work is preserved.

## Changes

- Learner Home replaces its logo/Options header with the personalized greeting and an accessible, localized logout icon. The main question and four destination buttons remain. Other screens retain their branding.
- Options was inspected: it contains Medications and Log out only. My Health already includes the Medications route, including when reference loading fails; that existing route is preserved without changing Health. Other screens retain their Options menu.
- Logout reuses the same confirmation dialog, same-origin POST endpoint, session release and safe pairing redirect. The new icon opens confirmation only. Cancel/Escape restores focus and makes no request; duplicate confirmed submissions remain blocked. English/Burmese dialog and icon labels are available.
- Explore uses one labelled Home icon (`Go to Learning Home`) instead of the Learning Home and Back to Explore text buttons. Previous/Next and guide-level chatbot Help/return remain. Entering Explore creates a same-document history entry; browser Back returns Home and Forward restores Explore. The Home icon consumes its Explore history entry. Reloaded history state is normalized to avoid bouncing back into Explore when pressing Home. Existing state fields are preserved.
- Explore generic illustrations are 100px wide with preserved proportions and localized alt descriptions. Captions, enlargement buttons and dialogs are removed from Explore only. Physical-card enlargement is unchanged. Future eligible screenshots retain a larger responsive layout and required attribution. Broken/missing/unmatched assets still fall back to text.
- About this guide includes the existing new-task action so learners can return to the task input/suggestions without completing the guide. Existing in-memory guide state is preserved when returning from chat/Home.
- The generation prompt places navigation/travel warnings beside relevant travel steps rather than opening/search steps. This is prompt guidance, not a guarantee of model judgment. Existing safety content is not deleted or hidden by a keyword filter. Previously generated guides are not rewritten; generate a new guide to use the revised instructions.

## Google Maps icon review

The official [Google product-icon guidance](https://partnermarketinghub.withgoogle.com/brands/google/branding-guidelines/how-to-show-googles-brand/) currently directs users to obtain assets and request permission through Partner Marketing Hub. The [Maps brand page](https://partnermarketinghub.withgoogle.com/brands/google-maps/overview/brand-introduction/) provides asset/update information but did not establish permission for this particular prototype. No branded icon was downloaded, fabricated or activated. App-opening therefore remains text-only unless another genuinely relevant supported action is present. Matching a future authorized Maps icon to opening the app remains deferred until permission and provenance are recorded.

## Validation

Tests cover the Home header/icon, confirmation/Cancel/Escape and confirmed logout, medication-route preservation through existing reference tests, Explore Home and history/reload handling, Previous/Next, guide Help and return, compact localized illustrations without dialogs/captions, image failure, matching rules and existing functionality. All 179 tests passed; TypeScript, lint, diff checks, production build and Sharp runtime/route-trace checks passed.

Browser navigation again failed in the connected browser, so real small-phone visual layout, VoiceOver and interactive browser Back/Forward remain unverified. Automated component/history tests are not substitutes for that review. No fresh paid generation was performed in this pass; safety placement needs a fresh-guide check and Burmese wording needs fluent-speaker review.

Local review: open a paired learner Home, check the greeting and logout confirmation, cancel logout, open My Health → Medications, then Explore. Confirm Home and browser Back/Forward, generate a new guide, inspect compact illustrations and relevant safety placement, try guide Help/Back to Guide, and use About this guide → Ask About Another Task. Repeat on a small iPhone with large text and a Burmese-language profile. The general Ask a Question remains available in its reserved secondary dock.
