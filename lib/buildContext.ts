import { constitution } from "./constitution";

export function buildContext(
  profile: any,
  health: any,
  wifeProfile: any,
  wifeHealth: any,
  memoryContext: string
) {
  return `
${constitution}

================================
PRIMARY USER
================================

Name: ${profile?.name || ""}
Preferred Name: ${profile?.preferred_name || ""}
Relationship: ${profile?.relationship || ""}
Gender: ${profile?.gender || ""}
Date of Birth: ${profile?.date_of_birth || ""}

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
SPOUSE
================================

Name: ${wifeProfile?.name || ""}
Preferred Name: ${wifeProfile?.preferred_name || ""}
Relationship: ${wifeProfile?.relationship || ""}
Gender: ${wifeProfile?.gender || ""}
Date of Birth: ${wifeProfile?.date_of_birth || ""}

--------------------------------
HEALTH
--------------------------------

Conditions:
${wifeHealth?.conditions || "None recorded"}

Medications:
${wifeHealth?.medications || "None recorded"}

Allergies:
${wifeHealth?.allergies || "None recorded"}

Doctor Visit Frequency:
${wifeHealth?.doctor_visit_frequency || "None recorded"}

Emergency Contact:
${wifeHealth?.emergency_contact || "None recorded"}

================================
LIFE RECORDS
================================

${memoryContext || "No life records recorded yet."}
`;
}