# Explore Maps visual coverage and contextual warnings — local refinement

This pass changes visual compatibility and warning placement only. Prepare → Do → Check → Tips, dynamic generation, authentication, source verification, financial safeguards and AI allowance remain intact. No new illustrations, dependencies, database changes or live AI generations.

## Audit findings

The two approved PNGs and official recognition icon exist locally and are eligible under their current active/permission/review metadata. Existing tests verify the approved PNG hashes and proportions. The source screenshots were not published or changed.

The generation prompt deliberately assigned no intent to Directions and mode selection. The generation matcher also rejected `review-route` with `tap` and destination entry with `tap`, despite compatible actions already existing in the manifest. This explains text-only coverage for common actions without an asset or image-loading failure.

The client separately compared only the asset's single primary intent. It now shares semantic compatibility logic with the server, including approved secondary intents, preventing server matches from being discarded at rendering. Image loading, proportional frames, descriptions and the localized example-screen notice remain unchanged.

The exact latest deployed response was not supplied or queried, so its per-step metadata cannot be asserted. The diagnosed code paths reproduce the reported missing-visual conditions. Tests exercise generated metadata through the real endpoint and actual client component with mocked model responses; no fresh model-selection claim is made.

## Coverage before and after

| Action | Before | After |
| --- | --- | --- |
| Open Google Maps | Official icon | Unchanged official icon |
| Search/enter destination | Search/type matched; activating search field with tap was suppressed | Search/type/tap can match destination-entry illustration |
| Select a destination from results | Text-only | Text-only: neither approved image depicts a results list/selection control |
| Open Directions | Prompt said none; route/tap was suppressed | `get-directions` can reuse route overview |
| Choose travel mode | Prompt said none; route/tap was suppressed | `select-travel-mode` can reuse route overview |
| Review route, optionally followed by starting | Dedicated none-action review only | `review-route` supports none/tap, including a genuine mixed review/start step |
| Start/follow navigation without reviewing route | Text-only | `start-navigation` remains text-only; image does not depict Start or live navigation |
| OS permissions, unrelated apps or uncertain intent | Text-only | Unchanged fallback |

The route asset has two explicit before/after states: selected destination and Directions, then mode choices and route. Compatibility does not imply simultaneous controls, exact layout, a real route or successful navigation. No heading keywords or step numbers select images. Metadata remains application/action/intent based.

The intent vocabulary was additively extended; no new guide fields or fixed sequence were introduced. Existing IDs, original asset bytes, provenance, attribution, review dates and device/language/version eligibility checks are preserved. Existing snapshots/signatures are not rewritten and old null IDs do not automatically acquire pictures. New secondary-intent snapshots use the existing signed format and safely fall back if an asset is withdrawn.

## Warnings and verification

A targeted server normalizer moves clearly navigation-only warnings from Maps opening/search/Directions/mode-selection steps to an actual navigation step. Explicit `start-navigation` metadata is preferred; a limited English/Burmese fallback identifies starting/following instructions in older metadata. The original warning is preserved intact; exact duplicate notes are not added twice. Mixed privacy/payment/permission/setup notes, missing targets and field-bound overflows retain the original warning rather than discard safety. This is not a general semantic safety classifier. Processing occurs before signing new guides; old saved notes are not rewritten.

Previously every empty `sourceIds` array produced “We couldn’t check these instructions.” Missing citation IDs alone do not establish a retrieval failure. For a partially supported guide, an uncited recognized app-opening action now gets the existing screen-variation reminder. Other unsupported steps retain the existing unverified warning. A guide with no sources keeps one visible guide-level unverified notice, rather than a separate notice inside every step. Failed/absent evidence remains disclosed; visuals never count as verification.

While tracing the reader, an existing client URL restriction was found to reject the already allowlisted FTC source returned by the financial safety pipeline. The exact FTC URL and source ID are now accepted; arbitrary FTC paths and other hosts remain rejected. No new financial source or safety exception was added.

## Files and validation

- `app/api/companion/explore/route.ts`: focused semantic tagging instructions.
- `lib/explore-visuals.ts`: compatible intents and shared semantic compatibility.
- `lib/explore-visual-matching.ts`: reuse shared compatibility; remove conflicting extra suppression.
- `lib/explore-reliability.ts`: preserve and relocate clearly navigation-only notes.
- `app/assistant/explore.tsx`: preserve compatible IDs, contextual verification notices and existing FTC-source rendering.
- `tests/explore.test.mjs`, `tests/explore-saved.test.mjs`: matching, actual client rendering, eligibility failures, saved signatures, warning placement and English/Burmese notices.

238 automated tests, TypeScript, lint, production build/Sharp verification and diff checks passed. No live model batch, database operations, commits, pushes or deployments. Real-device display and the model's selection of the new intent labels have not been freshly tested. Unrelated SQL, private design references and preparation files remain outside this change.
