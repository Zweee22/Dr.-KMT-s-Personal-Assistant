# Interactive card-learning game (Milestone 3)

Explore Games opens four equally available suits. Each uses the same game component and verified 13-card library/artwork. Previous/Next and horizontal touch swipes navigate; Flip card exposes the verified printed text, and Enlarge opens the existing accessible image dialog. English printed artwork/content remains unchanged; essential game controls, topic names, feedback and next-level placeholders support English and Burmese.

The optional arrangement challenge shuffles A–K, starts unsolved, and supports two-tap swaps. Native buttons support Enter/Space; arrow keys move between positions, and Escape clears selection. Selected state uses both styling and aria-pressed; position/card labels and live feedback support screen readers. Check My Order allows unlimited retries without penalties. Completion is card-order completion, not educational mastery. Using Grab, Everyday Health Skills, Using Everyday Apps and Recognizing Online Scams are text-only Coming Soon placeholders, with no AI lessons or playable links.

Ask About This Card reuses the existing editable draft and chat request pipeline. Asking does not submit automatically. Chat's back action returns to the mounted game at the same card or arrangement; conversation history and drafts remain intact. Each nested game screen has one back action. The original browser, including physical suit/rank lookup, remains available through Use the card browser. Learning Home remains the opening screen, even after reload.

## Device progress

No migration, database fields, new dependency or caregiver dashboard changes are needed. Existing profile preferences describe the learner; chat/memory stores are not repurposed for game state. Instead, versioned localStorage saves each suit's position, flip side, challenge order/stage and completion. The server supplies a SHA-256-derived profile scope, so browser storage is separated by learner without exposing a raw profile ID through this new prop. This scope is a namespace, not an authorization credential. All existing session mapping and RLS protections are unchanged.

Stored data contains only game metadata; no names, medical/home information, chat content, pairing tokens or PINs. Stored records are validated, and completion is a historical boolean retained during replay, independent of the current shuffled order. Only a correct order can newly complete a game through the UI; device storage remains untrusted metadata. This is low-stakes device state, not a trusted assessment or server security claim. Browser storage can be edited or cleared. It does not sync across devices/browsers, may be lost in private browsing, and concurrent tabs use the last save. If storage is blocked, play continues with a visible warning and in-memory state. Clearing site data resets game progress. No game metadata is added to AI prompts or memory.

## Validation and remaining manual checks

Automated tests cover all 52 artwork/content mappings, navigation boundaries, flip/swipe, shuffle invariants, swap, correct/incorrect orders, all four completion placeholders, malformed/blocked/restored storage, scoped keys, keyboard selection/focus/cancel, Burmese controls and editable AI handoff/return. The complete existing suite also exercises chat, authorization and caregiver functionality.

A temporary development-only review page with mock API responses was used to check the real UI at 390×844, editable chat draft/return, arrangement selection/swap/retry and reload persistence. It is removed after review; no real learner data or paid AI calls are required for this check. Native Safari touch gestures, iPhone safe-area behavior, VoiceOver announcements, larger system text and Burmese wording should still be checked on a real device. No new database policies were applied or live database writes performed for testing.

## UI refinement

Every suit selection enters Explore Cards at the saved card position, even when a challenge was previously open. Arrange Cards appears below exploration as the optional final challenge. Returning from chat preserves the active game; returning to a suit from Games starts in Explore. Replays reshuffle without erasing historical completion. Completion shows the correct ordered artwork, a static celebratory suit motif, the Coming Soon placeholder and Play Again/Games actions.

Arrangement uses portrait playing cards on a light tabletop, prominent rank/suit, and larger original artwork, without visible slot numbers. Screen-reader labels retain slot positions for ordering. A brief lift animation marks swapped cards, disabled under prefers-reduced-motion. Native Enter/Space, arrows, Escape, visible focus and aria-pressed remain. The instructions are “Arrange the cards from Ace to King.” and “Tap two cards to swap them.”, with corresponding Burmese labels.

The complete four-suit journey, all four placeholders and replay were checked through visible controls at 390 by 844. Cards measured 78 by 109 CSS pixels; no horizontal overflow, broken description references, or overlap between the scrolling surface and reserved chat dock was found. Larger artwork requires vertical scrolling; fine printed text should be read using Explore/Flip/Enlarge. Native iPhone VoiceOver, safe areas, enlarged text and Burmese wording still require device/human review.
