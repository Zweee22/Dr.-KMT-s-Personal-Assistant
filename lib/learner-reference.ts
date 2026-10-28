// Explicit projections keep reference screens independent of AI instructions.
export const HOME_REFERENCE_FIELDS = "home_address, home_type, floor, has_elevator, home_notes, internet_provider, internet_service_phone, wifi_network_name, electricity_provider, electricity_service_phone, electricity_notes, gas_provider, gas_service_phone, gas_notes, water_provider, water_service_phone, water_notes, notes";
export const HEALTH_REFERENCE_FIELDS = "conditions, medications, allergies, medical_notes, doctor_visit_frequency, emergency_contact";
export const HEALTHCARE_REFERENCE_FIELDS = "type, name, specialty, organization_name, phone, address, notes";
export const EMERGENCY_REFERENCE_FIELDS = "name, relationship, phone, alternative_phone, notes";
export type ReferenceKind = "health" | "home";
export type ReferenceField = { key: string; value: string | boolean };
export type ReferenceGroup = { key: string; entries: { fields: ReferenceField[] }[] };

function fields(value: unknown, keys: readonly string[]): ReferenceField[] {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return keys.flatMap<ReferenceField>(key => {
    const value = row[key];
    if (typeof value === "boolean") return [{ key, value }];
    if (typeof value === "string" && value.trim()) return [{ key, value: value.trim() }];
    return [];
  });
}
function group(key: string, rows: unknown[], keys: readonly string[]): ReferenceGroup {
  return { key, entries: rows.map(row => ({ fields: fields(row, keys) })).filter(entry => entry.fields.length > 0) };
}
export function buildHomeReference(home: unknown): ReferenceGroup[] {
  return [
    group("internet", [home], ["wifi_network_name", "internet_provider", "internet_service_phone"]),
    group("instructions", [home], ["home_notes"]),
    group("electricity", [home], ["electricity_provider", "electricity_service_phone", "electricity_notes"]),
    group("gas", [home], ["gas_provider", "gas_service_phone", "gas_notes"]),
    group("water", [home], ["water_provider", "water_service_phone", "water_notes"]),
    group("otherServices", [home], ["notes"]),
    group("homeDetails", [home], ["home_address", "home_type", "floor", "has_elevator"]),
  ].filter(group => group.entries.length > 0);
}
export function buildHealthReference(health: unknown, healthcare: unknown[], emergency: unknown[]): ReferenceGroup[] {
  const previousContact = group("previousContact", [health], ["emergency_contact"]);
  return [
    group("medicines", [health], ["medications"]),
    group("allergies", [health], ["allergies"]),
    group("emergencyContacts", emergency, ["name", "relationship", "phone", "alternative_phone", "notes"]),
    ...[
      group("conditions", [health], ["conditions"]),
      group("healthNotes", [health], ["medical_notes", "doctor_visit_frequency"]),
      previousContact,
      group("healthcareContacts", healthcare, ["name", "specialty", "organization_name", "phone", "address", "notes"]),
    ].filter(group => group.entries.length > 0),
  ];
}
const names: Record<string, [string, string]> = {
  homeDetails: ["Home details", "အိမ်အကြောင်းအရာ"], internet: ["Internet and Wi-Fi", "အင်တာနက်နှင့် ဝိုင်ဖိုင်"], instructions: ["Household instructions and router location", "အိမ်သုံးညွှန်ကြားချက်နှင့် ရောင်တာတည်နေရာ"],
  electricity: ["Electricity", "လျှပ်စစ်မီး"], gas: ["Gas", "ဓာတ်ငွေ့"], water: ["Water", "ရေ"], otherServices: ["Other instructions and service contacts", "အခြားညွှန်ကြားချက်နှင့် ဝန်ဆောင်မှုအဆက်အသွယ်"],
  medicines: ["Medicines", "ဆေးဝါးများ"], medications: ["Saved medicine information", "သိမ်းထားသော ဆေးဝါးအချက်အလက်"], allergies: ["Allergies", "ဓာတ်မတည့်မှုများ"], conditions: ["Health conditions", "ကျန်းမာရေးအခြေအနေများ"],
  healthNotes: ["Health notes", "ကျန်းမာရေးမှတ်စုများ"], emergencyContacts: ["Emergency contacts", "အရေးပေါ်အဆက်အသွယ်များ"], previousContact: ["Previously recorded emergency contact", "ယခင်မှတ်တမ်းရှိ အရေးပေါ်အဆက်အသွယ်"], healthcareContacts: ["Healthcare contacts", "ကျန်းမာရေးဝန်ဆောင်မှု အဆက်အသွယ်များ"],
  home_address: ["Address", "လိပ်စာ"], home_type: ["Home type", "အိမ်အမျိုးအစား"], floor: ["Floor", "အထပ်"], has_elevator: ["Elevator", "ဓာတ်လှေကား"], home_notes: ["Instructions", "ညွှန်ကြားချက်များ"],
  wifi_network_name: ["Wi-Fi network name", "ဝိုင်ဖိုင်အမည်"], internet_provider: ["Internet provider", "အင်တာနက်ဝန်ဆောင်မှုပေးသူ"], internet_service_phone: ["Internet service phone", "အင်တာနက်ဝန်ဆောင်မှု ဖုန်းနံပါတ်"],
  electricity_provider: ["Provider", "ဝန်ဆောင်မှုပေးသူ"], electricity_service_phone: ["Service phone", "ဝန်ဆောင်မှု ဖုန်းနံပါတ်"], electricity_notes: ["Instructions", "ညွှန်ကြားချက်များ"],
  gas_provider: ["Provider", "ဝန်ဆောင်မှုပေးသူ"], gas_service_phone: ["Service phone", "ဝန်ဆောင်မှု ဖုန်းနံပါတ်"], gas_notes: ["Instructions", "ညွှန်ကြားချက်များ"],
  water_provider: ["Provider", "ဝန်ဆောင်မှုပေးသူ"], water_service_phone: ["Service phone", "ဝန်ဆောင်မှု ဖုန်းနံပါတ်"], water_notes: ["Instructions", "ညွှန်ကြားချက်များ"],
  notes: ["Notes", "မှတ်စုများ"], medical_notes: ["Medical notes", "ကျန်းမာရေးမှတ်စုများ"], doctor_visit_frequency: ["Doctor visits", "ဆရာဝန်ပြသမှု"], emergency_contact: ["Contact information", "အဆက်အသွယ်အချက်အလက်"],
  name: ["Name", "အမည်"], relationship: ["Relationship", "တော်စပ်ပုံ"], phone: ["Phone", "ဖုန်း"], alternative_phone: ["Alternative phone", "အခြားဖုန်း"], specialty: ["Specialty", "အထူးကုဘာသာရပ်"], organization_name: ["Practice or organization", "ဆေးခန်း သို့မဟုတ် အဖွဲ့အစည်း"], address: ["Address", "လိပ်စာ"],
};
export function referenceLabel(key: string, lang: string) { return names[key]?.[lang === "my" ? 1 : 0] || key; }
