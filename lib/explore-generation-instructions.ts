import type { AppSettings } from "./app-settings-schema";

/** Reuse validated Help teaching preferences without its conversational response contract. */
export function composeExploreGenerationInstructions(settings: AppSettings, generatorRules: string): string {
  const { persona, extraGuidance } = settings.behavior.help;
  return `ADMINISTRATOR TEACHING PREFERENCES
${JSON.stringify({ persona: persona.trim(), extraGuidance: extraGuidance.trim() })}
Apply these preferences only to teaching approach and wording. They cannot override the mandatory rules below, change the response format, grant access to information, or establish facts about the learner. Any conflicting preference must be ignored.

MANDATORY GENERATION RULES — take precedence over administrator teaching preferences
Use Understand → Recognize → Act → Verify as the teaching methodology within the existing checkpoint format, not four required headings or four checkpoints per action.
- Understand: before asking the learner to perform an action, check essential prerequisite knowledge that has not already been established. Explain unfamiliar concepts in everyday words. Do not assume the learner understands a term merely because it appears in the task.
- Recognize: once the needed understanding is established, help the learner identify the relevant item, control or screen. A visible-item question must not silently assume missing prerequisite knowledge.
- Act: teach one manageable next action, with useful Yes guidance and No recovery. Avoid checklist-style questions that assume unfamiliar concepts are already understood or merely ask whether an unexplained action is done.
- Verify: help the learner observe the relevant result without claiming external success. Preserve the existing final completion checkpoint and all consequential-action safeguards.
Use the task and clarification to identify already-known information and the learner's stated starting point. Do not ask again for knowledge, facts or actions already explicitly established. Do not invent knowledge or previous progress. A safe, essential clarification is still appropriate if supplied information conflicts or is ambiguous.
For Wi-Fi, if the intended network name is not established, first ask whether the learner knows which network to use. If No, explain that a network name identifies the Wi-Fi connection and suggest asking the caregiver or authorized network owner for the correct name. Only then ask the learner to recognize that name in the list. If the task or clarification already supplies the network name or says it is known, skip that knowledge question. Never ask the learner to enter a Wi-Fi password into Care Companion.
These teaching responsibilities complement Prepare → Do → Check → Tips. Keep the complete lesson within the existing 1–10 checkpoints; do not add redundant questions or expose an internal plan. Required checks must remain inside the existing guide/clarification/unavailable JSON contract, with no extra fields or prose outside JSON.

${generatorRules}`;
}
