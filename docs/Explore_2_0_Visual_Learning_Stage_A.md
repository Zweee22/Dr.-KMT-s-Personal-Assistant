# Explore 2.0 Visual Learning — Stage A (local review)

Stage A adds three original SVG assets informed by the three tutorial reference images supplied in chat: an illustrative translation symbol, a generalized language-selection interface, and a generalized written-result interface. No reference pixels, Google logo, exact app screenshots, fixed guide, or real translated result are included. Recognition is explicitly labeled as illustrative; it directs learners to find the app named Google Translate rather than claiming to depict its authentic icon.

## Semantic matching

The existing five action illustrations remain intact. Assets now carry category (`action`, `recognition`, `interface`, `outcome`). Three new assets have explicit semantic intents and compatible primary actions. AI steps retain validated action/application metadata and add allowlisted `visualIntent`: `none`, `open-app`, `select-languages`, `view-text-translation`. Google Translate is an application enum value. No step number, text keyword search, arbitrary URL, or model-selected visual ID establishes a match.

For uncertain intent, camera/photo/document/conversation translation, pronunciation-only steps, or unrelated actions, the generation prompt requests `none`. Metadata is a model judgment, not independent verification. The server requires matching application, intent and compatible primary action for semantic assets. Existing permission/status/review-date/device/language/version/region checks still apply. Deterministic ranking prefers eligible semantic and app-specific assets; ties use asset ID. Missing/invalid semantic metadata falls back to an eligible generic action illustration or text. Unknown device remains valid; no device selection was added.

The interface/outcome assets use bilingual role labels and placeholder lines without a fixed language pair or purported translation. The visible caption is “Example screen — yours may look different.” with a Burmese equivalent. Alt descriptions explain each diagram in English/Burmese. Example screens render at full available width up to 30rem; action/recognition illustrations stay compact. Missing images retain written instructions and the existing localized failure message. SVGs have no scripts, remote resources, or animation.

## Saved Guides compatibility

Saved visual validation now checks the stored ID against current eligibility instead of requiring it to equal today's top-ranked match. New assets therefore do not hide an older still-eligible visual. Removed, mismatched, withdrawn, or expired assets become text-only, without automatically substituting another semantic example. Legacy snapshots without visual intent continue parsing with `none`; existing signatures still authenticate the untouched original envelope before normalization. No signing format, key, schema version, database migration, or existing stored row is changed. Eligible references and saved content language remain preserved.

## Validation and review

Focused tests cover intent/application/action compatibility, unknown devices, deterministic ties, failed eligibility, forged visual metadata, generic/text fallback, eight local assets, bilingual labels/descriptions, image errors, the API's single existing AI admission, stored-ID retention, and legacy signature compatibility. Existing Saved Guides/Listen/navigation/safety tests are retained.

All three SVGs were rasterized with the existing Sharp dependency and visually inspected; no renderer dependency was added. Real iPhone/VoiceOver and live OpenAI generations have not been exercised for Stage A. Human review of recognition usefulness and illustrative layout comprehension remains necessary. The source registry is unchanged (Maps/Wi-Fi only): Google Translate examples are not evidence of verified instructions, so unsourced steps retain the existing warning. Review deadlines can intentionally disable assets until reviewed.

Only local implementation/review is authorized. No commit, push, deployment, migration execution, or database change was performed.
