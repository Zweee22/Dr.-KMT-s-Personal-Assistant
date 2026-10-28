# Milestone 2: learner-facing learning hub

The revised Home design is implemented: Explore Games, My Health Information, Home Information, and a floating Ask a Question action. See `revised-home-reference.md` for current behavior and data/security mapping. The entry-point descriptions below document the earlier iteration; Continue Learning is now reached by opening the existing conversation with Ask a Question, and the composer appears only in conversation.

The approved learner interface now opens at Learning Home on every initial visit, reload, restored page, and return to a visible app. Navigation state is not persisted. A return to Home retains the current draft and loaded conversation within the visit; drafts are not promised to survive a full reload. Backgrounding still uses the existing voice-recording cancellation behavior.

## Entry points

- Explore Cards opens a browser for the four suit/topic pairs. Each topic contains 13 cards with editorial descriptive titles, suit/rank identities, full rank names and thumbnails. Navigation titles are distinct from the verified printed content.
- I have a physical card is a visible expandable suit/rank finder near the top of the browser. Card details display the actual verified artwork and educational transcription. Enlarge card opens an accessible native dialog with a visible Close card control, Escape support and focus return.
- Ask a Question opens the familiar conversation and focuses a multiline draft. Learning Home also has the same directly available question composer. Enter inserts a newline; sending is an explicit button action.
- Continue Learning reopens the existing conversation without generating a request, inventing progress or requiring lesson completion. The control has a first-visit fallback and is disabled when no history is available or while it is loading. It resumes the existing conversation, including off-deck topics; it is not a separate topic-bookmark system.

Selecting topics, cards or images does not send an AI request. Ask About This Card adds an editable question and moves to the conversation. Existing draft text is preserved above the card question, and a status notice says nothing has been sent. The learner may replace that draft with any unrelated question. Only Send invokes the existing authenticated chat endpoint.

## Conversation and access

The existing message delivery, uncertain-delivery recovery, history pagination, Supabase ownership, memory, profile personalization, GPT-4.1 calls, card context, private Reference Photos, voice transcription and photo preparation are reused. Learner navigation does not remount or clear the conversation. A visible Learning Home control is available in the conversation and browser. Medication functionality remains available under Options; the caregiver dashboard and existing backend/database structures are unchanged.

Speak, Photo and Send have visible labels. The learner textarea is separate from their row. A selected photo can be removed before sending. Card previews in learner messages use the in-place viewer; caregiver preview behavior remains unchanged. New components/styles are restricted to learner mode.

AI replies are displayed with paragraphs, headings, basic emphasis, code and ordered/unordered lists. A small React renderer escapes HTML and only makes HTTP/HTTPS Markdown links clickable. It does not inject HTML, load model-supplied image markup, or claim full Markdown support. No new dependency is required.

## Language and accessibility

The existing profile language is passed to the learner interface. Core Home/navigation/composer labels support English and Burmese, with English fallback for other languages. The learner region carries an appropriate language attribute. The deck artwork, editorial navigation titles and verified transcription remain English; the model retains preferred-language explanations. Existing detailed backend/recording error messages are not fully localized. Burmese copy and generated language quality still need human review.

The layout uses relative text sizing, visible focus, large controls, labeled native selects, polite conversation announcements, safe-area spacing and the existing visual-viewport handling. At 200% text size Home can scroll naturally instead of trapping its content between a large header and fixed composer. New screens are keyboard operable and their headings receive focus on navigation.

## Validation and acceptance

Automated checks include new/returning default-Home behavior, reopening, drafts across navigation, no automatic AI calls while browsing, 52-card catalog completeness, suit/rank lookup, editable question preparation, arbitrary questions, unchanged printed content, safe reply rendering, language fallback and dialog focus return. The existing chat, authorization, delivery-recovery, history, image and voice tests remain in use.

A temporary development-only fixture rendered the actual components with non-personal sample history and blocked AI submission. It was used for browser checks at 390 × 844 and 320 × 568, enlarged text at 200%, English/Burmese core labels, physical-card lookup, card enlargement/close, prepared drafts, Home return and reload behavior. The fixture was removed after review. No live profile data, AI calls or database writes were needed for this visual check.

Before release, test on a real iPhone in Safari and the installed app: keyboard opening/closing, dictation permissions and transcript review, photo selection, background/reopen behavior, pinch zoom, VoiceOver, connection failure and uncertain-message recovery. Browser viewport checks do not substitute for real-device or full accessibility acceptance. No commit, push, merge or deployment is part of this implementation.
