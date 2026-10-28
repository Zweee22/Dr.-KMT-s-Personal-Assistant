# Revised Home and caregiver reference information

Implemented on `pilot/caregiver-usability` on top of the uncommitted Milestone 2 work. Home remains the opening screen for new/returning learners. No branch switch, merge, push or deployment is involved.

## Four actions

- **Explore Games** — “Discover topics through games and cards.” Opens the existing four-topic/52-card browser. `lib/learning-activities.ts` defines the single current activity, the card deck; additional games are not implemented. Card selection, artwork, editable question preparation and AI grounding are unchanged.
- **My Health Information** — “Medicines, allergies, and emergency contacts.” Opens a read-only reference to the existing caregiver-configured health list and contacts. Medicines, allergies and emergency contacts are prioritized; missing core information is labeled Not recorded, not interpreted as no allergies or no medicines. Other saved health details are displayed when present. The existing medication page is retained as a link, not reimplemented as new tracking.
- **Home Information** — “Wi-Fi, utilities, and household instructions.” Opens saved household details. Only populated sections are shown; an empty record has a Not recorded message. No password vault or secret-storage feature is added.
- **Ask a Question** — A clearly labeled floating-style action opens the existing conversation, including its prior history and any in-visit draft. It is available on Home, card browsing and reference screens. A separate bottom region reserves its height and iPhone safe-area inset; it does not overlay the scrollable content. The Home composer and old Continue Learning tile are replaced; the multiline composer, Speak/Photo/Send and history remain in the conversation.

New essential labels and reference-field labels have English/Burmese variants using the existing learner language preference, with English fallback for other languages. Caregiver-entered reference values are displayed as saved; they are not sent to AI for automatic translation. Burmese wording still requires human review.

## Existing data reused; no migration

The existing schema migrations, learner authorization resolver and caregiver dashboard were inspected. No live database catalog export or SQL migration was executed.

| Reference information | Existing source | Caregiver configuration |
| --- | --- | --- |
| Medicine list, allergies, conditions, medical notes | `health_info` | Existing Health/Healthcare form |
| Emergency contacts | `emergency_contacts`; previously recorded `health_info.emergency_contact` when present | Existing emergency-contact form |
| Healthcare contacts | `healthcare_contacts` | Existing family doctor/specialist/pharmacy forms |
| Wi-Fi network, internet provider and service phone | `home_services.wifi_network_name`, `internet_provider`, `internet_service_phone` | Existing Internet/Wi-Fi form |
| Router location and household instructions | `home_services.home_notes` | Existing Home form, relabeled “Household instructions and router location” |
| Utility contacts and instructions | Existing electricity/gas/water provider, service phone and notes columns | Existing Utilities form |
| Useful service contacts and other instructions | `home_services.notes` | Existing Other notes field, relabeled for household instructions/service contacts |
| Home address/type/floor/elevator | Existing `home_services` fields | Existing Home form |

The medicine reference is the caregiver's saved health-information text. It does not merge or reinterpret the separate medication-schedule system; that existing screen remains available. Router location and extra service contacts remain plain-text notes rather than new structured records.

Caregiver form changes are explanatory labels/help only. Existing save operations, profile ownership and RLS protections are reused. The rest of the dashboard is unchanged. No new database field/table/policy, dependency or credential storage is necessary for the requested scope.

## Access and privacy

`GET /api/companion/reference-information?section=health|home` resolves the learner from the verified Supabase session using `resolveCompanionAccess()`. It accepts no profile ID or arbitrary query keys. Only mapped end-user sessions can use this endpoint; caregivers configure information through their existing dashboard. Reads use the session Supabase client with explicit column projections and `user_id = resolved profile.id`, retaining existing RLS. No service-role bypass is used for reference reads. There are no write methods. Responses use `Cache-Control: private, no-store` and `Vary: Cookie`; failures return generic messages.

Reference data loads on demand when a section opens and is discarded when its component unmounts. Reopening reads the latest caregiver changes; there is no background polling or offline cache. Unknown/legacy fields are not serialized. In particular `wifi_password` is not selected or displayed; the existing migration removing that field is unchanged.

Household free text (`home_notes`, electricity/gas/water notes and general notes) is now excluded from automatic chat queries **and** from `buildContext`, even if an older caller supplies those properties. It is rendered as plain text in the authenticated Home Information view. Opening a reference or pressing Ask a Question neither copies these values into a draft nor writes a message or invokes AI. Provider/service phone/network-name and structured home fields continue to support existing chat personalization; health context, memory and conversation behavior remain intact.

This is a separation of data flows, not a general-purpose secret detector. Do not put passwords/access codes into other profile fields, photo descriptions, memories or messages. Existing conversation history and images are not retroactively audited or deleted. Sensitive values manually sent in chat follow the existing chat flow. Caregiver instructions explicitly say to keep passwords/access codes outside Care Companion.

## Validation and remaining acceptance

Tests cover four Home actions, default opening/reopening, return navigation, history/draft preservation, unchanged card content, editable card questions, authorized profile-scoped reference reads, fresh caregiver updates, caregiver/unsigned/unpaired denials, rejected client IDs, no secret columns, missing data and error states, no-store responses, escaped reference text, cancellation, and household notes excluded from AI input/persistence. Existing caregiver Home-form read/write tests are retained.

A temporary development fixture used sample non-personal reference data and blocked real AI submission for mobile browser checks. All four actions, reference screens, Home return, preserved sample conversation and chat-area geometry were checked at 390 × 844 and 320 × 568. The fixture is removed after review. Real-device Safari/installed-app/VoiceOver testing remains recommended; browser viewport checks do not establish full accessibility conformance. No production data, RLS policies or medication tracking were modified for this work.
