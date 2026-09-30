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
  medical_notes?: string | null;
};

type Memory = { type?: string | null; content?: string | null };

export type HealthcareContactContext = {
  type: "family_doctor" | "specialist" | "pharmacy";
  name?: string | null;
  specialty?: string | null;
  organization_name?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
};

export type EmergencyContactContext = {
  name?: string | null;
  relationship?: string | null;
  phone?: string | null;
  alternative_phone?: string | null;
  notes?: string | null;
};

function formatFields(fields: Array<[string, string | null | undefined]>) {
  return fields
    .filter(([, value]) => Boolean(value?.trim()))
    .map(([label, value]) => `- ${label}: ${value?.trim()}`)
    .join("\n");
}

function formatContact(contact: HealthcareContactContext) {
  const organizationLabel = contact.type === "family_doctor"
    ? "Practice / clinic"
    : contact.type === "specialist"
      ? "Clinic / hospital"
      : "Location";

  return formatFields([
    ["Name", contact.name],
    ...(contact.type === "specialist" ? [["Specialty", contact.specialty] as [string, string | null | undefined]] : []),
    [organizationLabel, contact.organization_name],
    ["Phone", contact.phone],
    ["Address", contact.address],
    ["Notes", contact.notes],
  ]);
}

function formatEmergencyContact(contact: EmergencyContactContext) {
  return formatFields([
    ["Name", contact.name],
    ["Relationship", contact.relationship],
    ["Phone", contact.phone],
    ["Alternative phone", contact.alternative_phone],
    ["Notes", contact.notes],
  ]);
}

export function buildContext(
  profile: EndUserProfile,
  health: HealthInformation | null,
  memories: Memory[],
  healthcareContacts: HealthcareContactContext[] = [],
  emergencyContacts: EmergencyContactContext[] = [],
) {
  const memoryContext = memories
    .map((memory) => `- ${memory.type || "Note"}: ${memory.content || ""}`)
    .join("\n");
  const familyDoctor = healthcareContacts.find((contact) => contact.type === "family_doctor");
  const specialists = healthcareContacts.filter((contact) => contact.type === "specialist");
  const pharmacy = healthcareContacts.find((contact) => contact.type === "pharmacy");
  const medicalInformation = formatFields([
    ["Health conditions", health?.conditions],
    ["Medications", health?.medications],
    ["Allergies", health?.allergies],
    ["Important medical notes", health?.medical_notes],
    ["Doctor visit frequency", health?.doctor_visit_frequency],
  ]);
  const legacyEmergencyContact = formatFields([
    ["Previously recorded contact note", health?.emergency_contact],
  ]);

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
MEDICAL INFORMATION
--------------------------------

${medicalInformation || "No medical information is recorded."}

--------------------------------
FAMILY DOCTOR
--------------------------------

${familyDoctor ? formatContact(familyDoctor) : "No family doctor is recorded."}

--------------------------------
SPECIALISTS & CLINICS
--------------------------------

${specialists.length > 0
    ? specialists.map((contact, index) => `Specialist ${index + 1}:\n${formatContact(contact)}`).join("\n\n")
    : "No specialists or clinics are recorded."}

--------------------------------
PHARMACY
--------------------------------

${pharmacy ? formatContact(pharmacy) : "No pharmacy is recorded."}

--------------------------------
EMERGENCY CONTACTS
--------------------------------

${emergencyContacts.length > 0
    ? emergencyContacts.map((contact, index) => `Emergency contact ${index + 1}:\n${formatEmergencyContact(contact)}`).join("\n\n")
    : legacyEmergencyContact
      ? "No structured emergency contacts are recorded."
      : "No emergency contacts are recorded."}
${legacyEmergencyContact ? `\n${legacyEmergencyContact}` : ""}

================================
MEMORIES AND PERSONAL CONTEXT
================================

${memoryContext || "No memories or personal context recorded yet."}
`;
}
