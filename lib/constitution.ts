import { composeCompanionInstructions, DEFAULT_PERSONA } from "./companion-instructions";

/**
 * Default Companion instructions: the default persona followed by the locked rules.
 * Administrators can replace the persona and add guidance in /admin/settings; see
 * lib/companion-instructions.ts for which parts are editable and which are locked.
 */
export const constitution = composeCompanionInstructions(DEFAULT_PERSONA, "");
