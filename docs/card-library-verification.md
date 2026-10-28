# Card library verification

Source: `Card Front.pdf`, 55 pages. SHA-256: `441e664b25932bfa381af8b8d0ba7037f1694507d8c28eeacf35ab6d43fdbb31`.

All 52 educational card fronts on pages 1-52 were rendered and visually inspected. Every suit, rank, educational label and caption was compared with the local library. Pages 53-55 have Joker artwork and are outside the 52-card scope. The supplied PDF was not edited or added to the repository.

All records are now `visually_verified` against this specific file. This means transcription verification, not certification of advice, translations, or future print revisions. Printed spelling and grammar are retained, including phrases such as “Somebody need donation.” and “As you move,the blue dot moves too.”

## Corrections

26 printed-content entries have changes to label grouping or reading order. No new educational claims were added. The extraction artifact `NoteMobile data on device name` on Clubs 10 is repaired into the separate printed labels `Mobile data on` and `Note device name`. This is the only change to word tokenization; other updates regroup/reorder existing words and whitespace.

Affected cards: spades-4, spades-5, spades-6, spades-9, spades-10, hearts-4, hearts-5, hearts-6, hearts-7, hearts-8, hearts-9, hearts-10, clubs-4, clubs-6, clubs-7, clubs-8, clubs-9, clubs-10, diamonds-4, diamonds-5, diamonds-6, diamonds-7, diamonds-8, diamonds-9, diamonds-10.

Key corrections:

- Spades 5: Point A → Find Point B → Point B → Route follows the diagram arrows, rather than row-by-row extraction order.
- Spades 10: microphone permission steps and Maps voice-search steps are separate columns.
- Hearts 5, 7, 8, 9: wrapped phrases now remain complete; examples include Check the Dose, Blood Pressure, Blood Oxygen, Sleep Enough and Mental Health Support.
- Clubs 9: device types are a list, separate from the connection steps; Wi-fi name and ***** are placeholders.
- Clubs 10: hotspot setup and connecting another device remain separate column sequences.
- Diamonds 8: consequences such as Data stolen and Identity misused remain complete labels.
- Diamonds 9 and 10: separate prompts/actions and central reminders are preserved as separate phrases.

## Diagram grounding

12 cards have reviewer reading-order notes; 10 have reviewer visual descriptions. The chatbot receives these annotations separately from printed_content and must not quote them as printed text. These notes cover selected relevant features; they are not an exhaustive scene description of every illustration. Decorative rank repeats, compass lettering and background motifs are not treated as educational captions.

The chatbot distinguishes visually verified records from any future needs_visual_verification records. It must ask to see a card when the requested visual detail is not recorded. It must not claim to have personally viewed the image in the current conversation.

## Remaining limitations

Burmese quality is a known limitation from the user's local testing. Some printed advice and app settings are broad or device-specific: a verified transcription does not make them universal. Later changes to the printed deck require a new review and source hash.
