import { constitution } from "./constitution";
import { composeCompanionInstructions } from "./companion-instructions";

/** Which caregiver-entered categories the chat may use (Admin → Settings → AI behaviour). */
export type ContextKnowledge = { profile: boolean; health: boolean; contacts: boolean; home: boolean; memories: boolean };
const ALL_KNOWLEDGE: ContextKnowledge = { profile: true, health: true, contacts: true, home: true, memories: true };

type EndUserProfile = {
  timezone?: string | null;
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

export type HomeServicesContext = {
  home_address?: string | null;
  home_type?: string | null;
  floor?: string | null;
  has_elevator?: boolean | null;
  home_notes?: string | null;
  internet_provider?: string | null;
  internet_service_phone?: string | null;
  wifi_network_name?: string | null;
  electricity_provider?: string | null;
  electricity_service_phone?: string | null;
  electricity_notes?: string | null;
  gas_provider?: string | null;
  gas_service_phone?: string | null;
  gas_notes?: string | null;
  water_provider?: string | null;
  water_service_phone?: string | null;
  water_notes?: string | null;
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
  homeServices: HomeServicesContext | null = null,
  instructions: { persona: string; extraGuidance: string } | string | null = null,
  knowledge: ContextKnowledge = ALL_KNOWLEDGE,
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
  // Household free-text stays in the authenticated reference screen. It may
  // contain instructions or private household details; never inject it here.
  const homeInformation = formatFields([
    ["Address", homeServices?.home_address],
    ["Home type", homeServices?.home_type],
    ["Floor", homeServices?.floor],
    ["Elevator", homeServices?.has_elevator === null || homeServices?.has_elevator === undefined
      ? null
      : homeServices.has_elevator ? "Yes" : "No"],
  ]);
  const internetInformation = formatFields([
    ["Provider", homeServices?.internet_provider],
    ["Service phone", homeServices?.internet_service_phone],
    ["Wi-Fi network name", homeServices?.wifi_network_name],
  ]);
  const utilityInformation = [
    ["Electricity", formatFields([
      ["Provider", homeServices?.electricity_provider],
      ["Service phone", homeServices?.electricity_service_phone],
    ])],
    ["Gas", formatFields([
      ["Provider", homeServices?.gas_provider],
      ["Service phone", homeServices?.gas_service_phone],
    ])],
    ["Water", formatFields([
      ["Provider", homeServices?.water_provider],
      ["Service phone", homeServices?.water_service_phone],
    ])],
  ].filter(([, fields]) => Boolean(fields)).map(([label, fields]) => `${label}:\n${fields}`).join("\n");

  const block = (title: string, body: string, major = false) => {
    const rule = major ? "================================" : "--------------------------------";
    return `${rule}\n${title}\n${rule}\n\n${body}`;
  };
  const header = typeof instructions === "string"
    ? instructions
    : instructions ? composeCompanionInstructions(instructions.persona, instructions.extraGuidance) : constitution;
  // Knowledge switches (Admin → Settings → AI behaviour): a switched-off category is not sent at all.
  const profileLines = [
    `Name: ${profile.name || ""}`,
    `Preferred Name: ${profile.preferred_name || ""}`,
    ...(knowledge.profile ? [`Gender: ${profile.gender || ""}`, `Date of Birth: ${profile.date_of_birth || ""}`] : []),
    `Language: ${profile.language || ""}`,
    ...(knowledge.profile ? [`Notes: ${profile.notes || ""}`] : []),
  ].join("\n");
  const sections = [
    block("COMPANION PROFILE", profileLines, true),
    knowledge.health && block("MEDICAL INFORMATION", medicalInformation || "No medical information is recorded."),
    knowledge.contacts && block("FAMILY DOCTOR", familyDoctor ? formatContact(familyDoctor) : "No family doctor is recorded."),
    knowledge.contacts && block("SPECIALISTS & CLINICS", specialists.length > 0
      ? specialists.map((contact, index) => `Specialist ${index + 1}:\n${formatContact(contact)}`).join("\n\n")
      : "No specialists or clinics are recorded."),
    knowledge.contacts && block("PHARMACY", pharmacy ? formatContact(pharmacy) : "No pharmacy is recorded."),
    knowledge.contacts && `${block("EMERGENCY CONTACTS", emergencyContacts.length > 0
      ? emergencyContacts.map((contact, index) => `Emergency contact ${index + 1}:\n${formatEmergencyContact(contact)}`).join("\n\n")
      : legacyEmergencyContact
        ? "No structured emergency contacts are recorded."
        : "No emergency contacts are recorded.")}${legacyEmergencyContact ? `\n\n${legacyEmergencyContact}` : ""}`,
    knowledge.home && block("HOME", homeInformation || "No home information is recorded."),
    knowledge.home && block("INTERNET / WI-FI", internetInformation || "No internet information is recorded."),
    knowledge.home && block("UTILITIES", utilityInformation || "No utility information is recorded."),
    knowledge.memories && block("MEMORIES AND PERSONAL CONTEXT", memoryContext || "No memories or personal context recorded yet.", true),
  ].filter(Boolean);

  return `\n${header}\n\n${sections.join("\n\n")}\n`;
}
