import "server-only";

/**
 * Fictional sample learner for the admin "Try it" panel. Never real parent data.
 * Shapes match what lib/buildContext.ts expects.
 */
export const SAMPLE_PROFILE = {
  timezone: "Asia/Yangon", name: "Daw Sample", preferred_name: "Daw Sample", date_of_birth: "1952-03-14",
  gender: "Female", language: "English", notes: "Sample learner for previews. Likes gardening and video calls with family.",
};
export const SAMPLE_HEALTH = {
  conditions: "Mild high blood pressure (sample)", medications: "Sample medicine once a day", allergies: "None recorded (sample)",
  medical_notes: "Sample note: wears reading glasses.", doctor_visit_frequency: "Every 3 months", emergency_contact: null,
};
export const SAMPLE_MEMORIES = [{ type: "Family", content: "Has a granddaughter who lives abroad (sample)." }];
export const SAMPLE_HEALTHCARE_CONTACTS = [{ type: "family_doctor", name: "Dr. Sample Clinic", phone: "000-000-000", specialty: null, address: "Sample Road", notes: null }];
export const SAMPLE_EMERGENCY_CONTACTS = [{ name: "Sample Caregiver", relationship: "Daughter", phone: "000-000-001", alternative_phone: null, notes: null }];
export const SAMPLE_HOME = {
  home_address: "Sample Street 1", home_type: "Apartment", floor: "3", has_elevator: true,
  internet_provider: "SampleNet", internet_service_phone: "000-000-002", wifi_network_name: "SampleHome-5G",
  electricity_provider: null, electricity_service_phone: null, gas_provider: null, gas_service_phone: null, water_provider: null, water_service_phone: null,
};
/** A built-in Google Maps lesson step for previewing Explore AI Help. */
export const SAMPLE_HELP_TASK = "Find directions to a destination using Google Maps";
