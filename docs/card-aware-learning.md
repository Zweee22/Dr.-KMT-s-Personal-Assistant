# Card-aware conversational learning

The chatbot now focuses on practical learning for older adults. The existing GPT-4.1 Responses API, profile language and personalization, Supabase memory and message storage, authorization, reference-photo tools, interface and caregiver dashboard remain in use. No database migration is required.

`data/care_companion_card_library.json` contains all 52 cards, visually checked against the supplied `Card Front.pdf`. Educational wording is retained, while line wrapping and diagram reading order are normalized. `lib/learning-cards.ts` validates complete suit/rank coverage and provenance on load, offers ID retrieval, recognizes references deterministically, and builds learning instructions. The complete deck is supplied in each request so topic questions, comparisons, and next-topic suggestions can use any card without model-controlled retrieval. This adds roughly the size of the JSON (about 17 KB) to each model request; measure production token cost before expanding the library.

Recognition supports singular/plural English suit names, English rank names and ordinals, face-card letters, suit symbols in either order, canonical IDs, variation selectors, and Burmese digits. Examples: `Spades 7`, `Seven of Spades`, `♠7`, `7♠`, `spades-7`, and `seventh card of spades`. Short follow-ups such as `card 8` or `what about eight?` inherit a single established suit. Unknown ranks are flagged rather than replaced with a prior valid card; multiple explicit references remain multiple.

Active card context is reconstructed from the authenticated profile's existing user messages, including rank-only follow-ups. It uses the same latest-100-message window as the existing chatbot. Assistant suggestions do not deterministically select a card, and concurrent requests share no process-level learner state. Older context outside that window, image-only references, fully non-English suit/rank names, and vague references such as “that other card” rely on conversational clarification. An unrelated question may retain the last card as background, but instructions explicitly prevent forcing it into a new topic.

The learning prompt requests the learner's preferred language, labels translations, separates extracted printed text from AI explanations, offers optional practice without imposing lessons, and permits clearly off-deck next topics such as Grab after Digital Maps. These are model instructions, not a guarantee of generated prose; translation quality and conversational behavior need live acceptance review.

## PDF verification completed

All 52 card identities, educational labels and captions were visually inspected against the supplied 55-page `Card Front.pdf`. Pages 1-52 match the 52 suit/rank cards. Pages 53-55 contain Joker artwork and are excluded from this milestone. All 52 entries now carry `visually_verified`. The library's `verification` metadata records the source SHA-256, page coverage and scope, so this review is tied to that exact PDF rather than a future print revision.

26 entries have normalized label grouping or reading order. In particular, Hearts 7 now keeps Blood Pressure, Breathing Rate, Blood Oxygen and Blood Sugar together; Hearts 8 keeps each activity phrase together; Spades 5 follows its arrows; Spades 10 and Clubs 10 keep separate instruction columns intact. Original spelling and grammar remain unchanged. The transcription represents educational text, not decorative rank repeats or every character embedded in artwork.

Optional `reading_order_note` and `visual_description` fields record observed diagram information. These are reviewer annotations, never text printed on the card, and the model is explicitly instructed to keep that distinction. Unrecorded visual details still require seeing the card. Verification confirms correspondence to the supplied PDF; it does not validate the accuracy or universality of printed advice or device-specific instructions. See `card-library-verification.md` for scope and change details.

## Validation

Run from the repository root:

```sh
node --test tests/*.test.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/eslint/bin/eslint.js lib/learning-cards.ts lib/constitution.ts app/api/chat/route.ts tests/learning-cards.test.mjs tests/companion-chat.test.mjs
```

Unit tests exercise all 52 IDs, exact extraction/provenance, naming variants, boundary false positives, invalid ranks, deduplication, ambiguity, profile-independent history replay and library validation. Mocked API tests verify language, current and inherited card context, all-card grounding and verification instructions in both initial and reference-photo model rounds; existing authorization and persistence checks remain active. No paid OpenAI requests or production database writes are made by these checks.

Before release, use a test profile to review: Spades 7 → “what does that mean?” → optional practice → “what next?” → Grab; switch to Hearts 3; compare two cards; request an invalid rank; ask in the profile's language; ask about an illustration; and change to an unrelated topic. Check for invented printed wording, unlabeled additions/translations, forced quizzes, and inappropriate use of health context. The user reports that local conversational acceptance passed, with Burmese language quality recorded as a known limitation. A production build and live end-to-end acceptance still require the application's normal configured environment.


## Card-front images in chat

All 52 checked card fronts are now available as lossless 1000 × 1400 WebP renders (about 2.2 MB total). Files in `public/learning-cards/<PDF hash prefix>/` are public educational artwork, separate from private caregiver Reference Photos. `data/card-image-manifest.json` binds each image to its card ID, source page, dimensions and bytes. The PDF itself is not copied into the repository. Card artwork retains its printed English; the assistant can explain it in the preferred language.

A deterministic explicit reference such as `Show Clubs 10`, `Explain ♠7`, or `What about card eight?` attaches the matching image(s). A generic follow-up such as `Show me its image` can use the existing selected card. Ordinary follow-ups and unrelated requests such as `Show my router photo` do not attach an old card. Invalid references do not select an image. The model is told which previews are actually attached and must not say that image display is unsupported or fabricate image URLs.

Both caregiver and end-user chat display a card preview with an accessible full-size link. Image dimensions are reserved to stabilize history layout, loading is lazy, and image failures show a fallback. No new database table or column is needed: previews are reconstructed from profile-scoped user messages when history loads. This also adds previews to older card exchanges without rewriting stored replies. Old text such as “I cannot display images” remains historical text. If a history page starts after the relevant card-selection message, a contextual preview may be omitted until a new explicit card reference is supplied.

To reproduce image assets with the PDF tooling dependencies installed:

```sh
python3 scripts/render-learning-cards.py "/path/to/Card Front.pdf"
```

The script checks the full source SHA-256 against the visually verified library before rendering. A different PDF must be reviewed and its provenance updated first. Tests verify all 52 image hashes and dimensions, request selection, history reconstruction, UI delivery, accessible full-size links and image-failure fallback. Local browser verification confirmed Hearts 7 renders in the existing conversation; paid live-model calls were not needed for this check.
