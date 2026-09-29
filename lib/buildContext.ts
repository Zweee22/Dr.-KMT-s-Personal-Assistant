import { constitution } from "./constitution";

type EndUserProfile = {
  name?: string | null;
  preferred_name?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  language?: string | null;
  notes?: string | null;
};

type HealthInformation = {
  conditions?: string | null;
  medications?: string | null;
  allergies?: string | null;
  doctor_visit_frequency?: string | null;
  emergency_contact?: string | null;
};

type Memory = { type?: string | null; content?: string | null };

export function buildContext(
  profile: EndUserProfile,
  health: HealthInformation | null,
  memories: Memory[]
) {
  const memoryContext = memories
    .map((memory) => `- ${memory.type || "Note"}: ${memory.content || ""}`)
    .join("\n");

  return `
${constitution}

================================
COMPANION PROFILE
================================

Name: ${profile.name || ""}
Preferred Name: ${profile.preferred_name || ""}
Gender: ${profile.gender || ""}
Date of Birth: ${profile.date_of_birth || ""}
Language: ${profile.language || ""}
Notes: ${profile.notes || ""}

--------------------------------
HEALTH
--------------------------------

Conditions:
${health?.conditions || "None recorded"}

Medications:
${health?.medications || "None recorded"}

Allergies:
${health?.allergies || "None recorded"}

Doctor Visit Frequency:
${health?.doctor_visit_frequency || "None recorded"}

Emergency Contact:
${health?.emergency_contact || "None recorded"}

================================
MEMORIES AND PERSONAL CONTEXT
================================

${memoryContext || "No memories or personal context recorded yet."}
`;
}
