/**
 * Language of the companion (parent) screens' own wording.
 *
 * Burmese is paused for now (owner decision, 26 Nov 2026): the companion shows English for every
 * profile. The Burmese strings and code stay in place. To bring Burmese back, set this to `null`;
 * the companion then follows each profile's language again.
 */
export const COMPANION_UI_LANGUAGE: "en" | null = "en";

/** The language the companion screens should use for this profile. */
export function companionUiLanguage(profileLanguage: string | null | undefined): string | null | undefined {
  return COMPANION_UI_LANGUAGE ?? profileLanguage;
}
