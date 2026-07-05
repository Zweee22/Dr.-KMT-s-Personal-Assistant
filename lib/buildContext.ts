import { constitution } from "./constitution";

export function buildContext(
  profile: any,
  health: any,
  memoryContext: string
) {
  return `
${constitution}

--------------------------------
USER PROFILE
--------------------------------

Name: ${profile.full_name || profile.name || "Unknown"}
Age: ${profile.age || ""}
Gender: ${profile.gender || ""}
Profession: ${profile.profession || ""}
Education: ${profile.education || ""}
Location: ${profile.location || ""}

Living Situation:
${profile.living_situation || ""}

Technology Skill:
${profile.tech_skill_level || ""}

Learning Goals:
${profile.learning_goals || ""}

Language Preference:
${profile.language_preference || "English"}

--------------------------------
HEALTH INFORMATION
--------------------------------

Conditions:
${health?.conditions || "None recorded"}

Medications:
${health?.medications || "None recorded"}

Allergies:
${health?.allergies || "None recorded"}

Doctor:
${health?.primary_doctor || ""}

Emergency Contact:
${health?.emergency_contact || ""}

--------------------------------
LIFE RECORDS
--------------------------------

${memoryContext || "No life records recorded yet."}
`;
}