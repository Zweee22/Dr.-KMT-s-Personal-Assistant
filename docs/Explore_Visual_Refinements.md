# Explore visual refinements — local review

## Official Google Translate recognition icon

An unchanged 256×256 WebP is stored at `public/explore-visuals/google-translate-official-v1.webp` with manifest ID `google-translate-official-v1`.

- Official product page: https://translate.google.com/about/ (linked image labeled “Translate logo”).
- Exact source: https://www.gstatic.com/marketing-cms/df/f8/bb8f34744545a14b8a800ad7845a/translate-logo.webp
- SHA-256: `b55fbb70535283c647b2df4682a2777d09ccf779b4c5260f464b796fe7ebc4bf`.
- Guidance reviewed on 5 November 2026: https://about.google/brand-resource-center/guidance/ permits brand elements solely for school projects and certain educational teaching-material uses, while prohibiting implied affiliation, endorsement, and imitation of Google branding.
- Scope interpretation: Care Companion is the user's thesis prototype, and the icon appears only for instructional identification of the Google Translate app. This is the recorded educational/school-project reuse basis, not individual written approval, a general-purpose asset license, or permission for commercial/promotional branding. Review the terms again before broader use.
- Original bytes, colors and proportions are retained. Only proportional browser sizing is used, without cropping, filters, redraws, overlays or merging with the Care Companion logo. Google attribution appears below the image.

The existing labeled illustrative translation icon is retained under its original ID. Existing matcher ranking naturally prefers the eligible `app-icon` over the illustrative asset for the same supported opening intent; no matching algorithm or AI prompt changed. If permission is later uncertain, mark the official asset pending/withdrawn so new guides use the eligible illustrative fallback. Older saved IDs remain subject to the existing eligibility checks; no saved records are rewritten.

No other authentic application icon was investigated or added in this pass. The example interfaces remain original illustrations, not screenshots or source verification evidence.

## English-only artwork and shared presentation

Embedded labels in the language-selection/result SVGs are English only. Their meaning and versioned IDs remain unchanged; this is a presentation update. Burmese alt descriptions, guide content, captions, controls, example-screen notice and Listen remain localized through the existing architecture. The official logo is untouched and contains its original translation character.

All visual kinds now use one responsive 4:3 frame, maximum width 24rem, with the same background, 0.75rem padding, border and 1rem corners. Images use `object-fit: contain`: examples/screenshots fill the inner slot, gestures occupy 88%, and official app icons remain modest (45% width, capped at 9rem). No category uses a different frame size. Intrinsic image proportions remain intact. Missing/ineligible assets show existing text-only behavior, not substitute screenshots or decorative placeholders.

## Verification

Focused tests cover English-only SVG labels, retained Burmese descriptions/notices, common frame markup, proportional styling, official-file checksum/provenance, recognition preference and permission-based illustrative fallback. Existing tests continue covering semantic matching, Saved Guides, Listen and safety. A local four-panel raster preview was inspected to compare recognition, interface, outcome and gesture artwork in 320×240 frames; this is an approximate styling preview, not a real-browser/device capture.

No database changes, new dependencies, signing/auth changes, commits, pushes or deployments are part of this local pass. Real-device/VoiceOver review remains outstanding.
