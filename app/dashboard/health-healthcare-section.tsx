"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Confirm, Notice, TextAreaField, TextField } from "@/app/ui/portal/kit";
import { HeartGlyph, PeopleGlyph, PillGlyph, PlusGlyph, UserGlyph } from "@/app/ui/portal/line-art";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type MedicalForm = {
  conditions: string;
  medications: string;
  allergies: string;
  medical_notes: string;
};

type ContactType = "family_doctor" | "specialist" | "pharmacy";

type HealthcareContact = {
  id: string;
  user_id: string;
  type: ContactType;
  name: string;
  specialty: string | null;
  organization_name: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
};

type EmergencyContact = {
  id: string;
  user_id: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  alternative_phone: string | null;
  notes: string | null;
};

type ContactForm = {
  name: string;
  specialty: string;
  organization_name: string;
  phone: string;
  address: string;
  notes: string;
};

type EmergencyForm = {
  name: string;
  relationship: string;
  phone: string;
  alternative_phone: string;
  notes: string;
};

const EMPTY_MEDICAL: MedicalForm = {
  conditions: "",
  medications: "",
  allergies: "",
  medical_notes: "",
};

const EMPTY_CONTACT: ContactForm = {
  name: "",
  specialty: "",
  organization_name: "",
  phone: "",
  address: "",
  notes: "",
};

const EMPTY_EMERGENCY: EmergencyForm = {
  name: "",
  relationship: "",
  phone: "",
  alternative_phone: "",
  notes: "",
};

function optional(value: string) {
  return value.trim() || null;
}

function contactToForm(contact: HealthcareContact): ContactForm {
  return {
    name: contact.name,
    specialty: contact.specialty || "",
    organization_name: contact.organization_name || "",
    phone: contact.phone || "",
    address: contact.address || "",
    notes: contact.notes || "",
  };
}

function emergencyToForm(contact: EmergencyContact): EmergencyForm {
  return {
    name: contact.name,
    relationship: contact.relationship || "",
    phone: contact.phone || "",
    alternative_phone: contact.alternative_phone || "",
    notes: contact.notes || "",
  };
}

function Field({
  id,
  label,
  value,
  onChange,
  multiline = false,
  required = false,
  rows = 3,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
  rows?: number;
}) {
  return multiline
    ? <TextAreaField id={id} label={label} rows={rows} optional={!required} value={value} onChange={onChange} />
    : <TextField id={id} label={label} required={required} optional={!required} value={value} onChange={onChange} />;
}

export default function HealthHealthcareSection({
  caregiverId,
  profileId,
}: {
  caregiverId: string;
  profileId: string;
}) {
  const supabase = createBrowserSupabaseClient();
  const [medical, setMedical] = useState<MedicalForm>(EMPTY_MEDICAL);
  const [hasMedicalRow, setHasMedicalRow] = useState(false);
  const [contacts, setContacts] = useState<HealthcareContact[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingMedical, setIsSavingMedical] = useState(false);
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [isSavingEmergency, setIsSavingEmergency] = useState(false);
  const [isMedicalSaved, setIsMedicalSaved] = useState(false);
  const [error, setError] = useState("");

  const [editingDoctor, setEditingDoctor] = useState(false);
  const [doctorForm, setDoctorForm] = useState<ContactForm>(EMPTY_CONTACT);
  const [editingPharmacy, setEditingPharmacy] = useState(false);
  const [pharmacyForm, setPharmacyForm] = useState<ContactForm>(EMPTY_CONTACT);
  const [specialistEditor, setSpecialistEditor] = useState<"new" | string | null>(null);
  const [specialistForm, setSpecialistForm] = useState<ContactForm>(EMPTY_CONTACT);
  const [emergencyEditor, setEmergencyEditor] = useState<"new" | string | null>(null);
  const [emergencyForm, setEmergencyForm] = useState<EmergencyForm>(EMPTY_EMERGENCY);
  const [removal, setRemoval] = useState<{ kind: "contact"; contact: HealthcareContact } | { kind: "emergency"; contact: EmergencyContact } | null>(null);

  const familyDoctors = contacts.filter((contact) => contact.type === "family_doctor");
  const specialists = contacts.filter((contact) => contact.type === "specialist");
  const pharmacies = contacts.filter((contact) => contact.type === "pharmacy");
  const familyDoctor = familyDoctors[0] || null;
  const pharmacy = pharmacies[0] || null;

  useEffect(() => {
    let active = true;

    const loadHealthAndContacts = async () => {
      setIsLoading(true);
      setError("");
      setMedical(EMPTY_MEDICAL);
      setHasMedicalRow(false);
      setContacts([]);
      setEmergencyContacts([]);
      setEditingDoctor(false);
      setEditingPharmacy(false);
      setSpecialistEditor(null);
      setEmergencyEditor(null);

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user || authData.user.id !== caregiverId) {
        if (active) {
          setError("Your caregiver session has expired. Please log in again.");
          setIsLoading(false);
        }
        return;
      }

      const [medicalResult, contactResult, emergencyResult] = await Promise.all([
        supabase
          .from("health_info")
          .select("user_id, conditions, medications, allergies, medical_notes")
          .eq("user_id", profileId)
          .maybeSingle(),
        supabase
          .from("healthcare_contacts")
          .select("id, user_id, type, name, specialty, organization_name, phone, address, notes")
          .eq("user_id", profileId)
          .order("created_at", { ascending: true }),
        supabase
          .from("emergency_contacts")
          .select("id, user_id, name, relationship, phone, alternative_phone, notes")
          .eq("user_id", profileId)
          .order("created_at", { ascending: true }),
      ]);

      if (!active) return;

      const loadError = medicalResult.error || contactResult.error || emergencyResult.error;
      if (loadError) {
        setError("Could not load health and healthcare details. Please try again.");
      } else {
        const healthRow = medicalResult.data;
        setHasMedicalRow(Boolean(healthRow));
        setMedical({
          conditions: healthRow?.conditions || "",
          medications: healthRow?.medications || "",
          allergies: healthRow?.allergies || "",
          medical_notes: healthRow?.medical_notes || "",
        });
        setContacts((contactResult.data || []) as HealthcareContact[]);
        setEmergencyContacts((emergencyResult.data || []) as EmergencyContact[]);
      }

      setIsLoading(false);
    };

    void loadHealthAndContacts();
    return () => {
      active = false;
    };
  }, [caregiverId, profileId, supabase]);

  const verifyCaregiver = async () => {
    const { data, error: authError } = await supabase.auth.getUser();
    if (authError || !data.user || data.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      return false;
    }
    return true;
  };

  const saveMedical = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingMedical) return;

    setIsSavingMedical(true);
    setError("");
    setIsMedicalSaved(false);

    if (!(await verifyCaregiver())) {
      setIsSavingMedical(false);
      return;
    }

    const values = {
      conditions: optional(medical.conditions),
      medications: optional(medical.medications),
      allergies: optional(medical.allergies),
      medical_notes: optional(medical.medical_notes),
    };

    const result = hasMedicalRow
      ? await supabase
          .from("health_info")
          .update(values)
          .eq("user_id", profileId)
          .select("user_id")
          .maybeSingle()
      : await supabase
          .from("health_info")
          .insert({ user_id: profileId, ...values })
          .select("user_id")
          .maybeSingle();

    if (result.error || !result.data) {
      setError(result.error?.message || "Could not save medical information. Please try again.");
    } else {
      setHasMedicalRow(true);
      setIsMedicalSaved(true);
    }
    setIsSavingMedical(false);
  };

  const saveHealthcareContact = async (
    type: ContactType,
    form: ContactForm,
    id?: string,
  ) => {
    if (isSavingContact) return false;
    if (!form.name.trim()) { setError("Enter a name for this entry."); return false; }
    setIsSavingContact(true);
    setError("");

    if (!(await verifyCaregiver())) {
      setIsSavingContact(false);
      return false;
    }

    const values = {
      user_id: profileId,
      type,
      name: form.name.trim(),
      ...(type === "specialist" ? { specialty: optional(form.specialty) } : {}),
      ...(type !== "pharmacy" ? { organization_name: optional(form.organization_name) } : {}),
      phone: optional(form.phone),
      address: optional(form.address),
      ...(type !== "family_doctor" ? { notes: optional(form.notes) } : {}),
    };

    const result = id
      ? await supabase
          .from("healthcare_contacts")
          .update(values)
          .eq("id", id)
          .eq("user_id", profileId)
          .eq("type", type)
          .select("id, user_id, type, name, specialty, organization_name, phone, address, notes")
          .maybeSingle()
      : await supabase
          .from("healthcare_contacts")
          .insert(values)
          .select("id, user_id, type, name, specialty, organization_name, phone, address, notes")
          .single();

    if (result.error || !result.data) {
      setError(result.error?.message || "Could not save this entry. Please try again.");
      setIsSavingContact(false);
      return false;
    }

    const saved = result.data as HealthcareContact;
    setContacts((current) => id
      ? current.map((contact) => contact.id === saved.id ? saved : contact)
      : [...current, saved]);
    setIsSavingContact(false);
    return true;
  };

  const removeHealthcareContact = async (contact: HealthcareContact) => {
    if (isSavingContact) return;
    setIsSavingContact(true);
    setError("");

    if (!(await verifyCaregiver())) {
      setIsSavingContact(false);
      return;
    }

    const { data, error: deleteError } = await supabase
      .from("healthcare_contacts")
      .delete()
      .eq("id", contact.id)
      .eq("user_id", profileId)
      .eq("type", contact.type)
      .select("id")
      .maybeSingle();

    if (deleteError || !data) {
      setError(deleteError?.message || "Could not remove this entry. Please try again.");
    } else {
      setContacts((current) => current.filter((item) => item.id !== contact.id));
      if (contact.type === "family_doctor") setEditingDoctor(false);
      if (contact.type === "pharmacy") setEditingPharmacy(false);
    }
    setIsSavingContact(false);
  };

  const saveEmergencyContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingEmergency) return;
    if (!emergencyForm.name.trim()) { setError("Enter a name for this emergency contact."); return; }

    setIsSavingEmergency(true);
    setError("");

    if (!(await verifyCaregiver())) {
      setIsSavingEmergency(false);
      return;
    }

    const values = {
      user_id: profileId,
      name: emergencyForm.name.trim(),
      relationship: optional(emergencyForm.relationship),
      phone: optional(emergencyForm.phone),
      alternative_phone: optional(emergencyForm.alternative_phone),
      notes: optional(emergencyForm.notes),
    };

    const result = emergencyEditor && emergencyEditor !== "new"
      ? await supabase
          .from("emergency_contacts")
          .update(values)
          .eq("id", emergencyEditor)
          .eq("user_id", profileId)
          .select("id, user_id, name, relationship, phone, alternative_phone, notes")
          .maybeSingle()
      : await supabase
          .from("emergency_contacts")
          .insert(values)
          .select("id, user_id, name, relationship, phone, alternative_phone, notes")
          .single();

    if (result.error || !result.data) {
      setError(result.error?.message || "Could not save this emergency contact. Please try again.");
    } else {
      const saved = result.data as EmergencyContact;
      setEmergencyContacts((current) => emergencyEditor && emergencyEditor !== "new"
        ? current.map((contact) => contact.id === saved.id ? saved : contact)
        : [...current, saved]);
      setEmergencyEditor(null);
      setEmergencyForm(EMPTY_EMERGENCY);
    }
    setIsSavingEmergency(false);
  };

  const removeEmergencyContact = async (contact: EmergencyContact) => {
    setError("");

    if (!(await verifyCaregiver())) return;

    const { data, error: deleteError } = await supabase
      .from("emergency_contacts")
      .delete()
      .eq("id", contact.id)
      .eq("user_id", profileId)
      .select("id")
      .maybeSingle();

    if (deleteError || !data) {
      setError(deleteError?.message || "Could not remove this emergency contact. Please try again.");
    } else {
      setEmergencyContacts((current) => current.filter((item) => item.id !== contact.id));
      if (emergencyEditor === contact.id) {
        setEmergencyEditor(null);
        setEmergencyForm(EMPTY_EMERGENCY);
      }
    }
  };

  const editContact = (contact: HealthcareContact) => {
    const form = contactToForm(contact);
    if (contact.type === "family_doctor") {
      setDoctorForm(form);
      setEditingDoctor(true);
    } else if (contact.type === "pharmacy") {
      setPharmacyForm(form);
      setEditingPharmacy(true);
    } else {
      setSpecialistForm(form);
      setSpecialistEditor(contact.id);
    }
  };

  const contactRow = (contact: HealthcareContact, details: (string | null)[], notes?: string | null) => (
    <li key={contact.id} className="pt-contact">
      <span className="pt-avatar is-large"><UserGlyph /></span>
      <div className="pt-stack is-tight">
        <h4 className="pt-h3">{contact.name}</h4>
        {details.filter(Boolean).map((detail) => <p key={detail} className="pt-meta">{detail}</p>)}
        {notes && <p className="pt-text">{notes}</p>}
        <div className="pt-row is-tight">
          <button type="button" className="pt-btn is-soft" disabled={isSavingContact} onClick={() => editContact(contact)}>Edit</button>
          <button type="button" className="pt-btn is-quiet-danger" disabled={isSavingContact} onClick={() => setRemoval({ kind: "contact", contact })}>Remove</button>
        </div>
      </div>
    </li>
  );

  const contactForm = (
    title: string,
    form: ContactForm,
    setForm: (next: ContactForm | ((current: ContactForm) => ContactForm)) => void,
    kind: ContactType,
    id?: string,
    onCancel?: () => void,
  ) => (
    <form
      noValidate
      className="pt-panel is-tint pt-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const saved = await saveHealthcareContact(kind, form, id);
        if (saved) {
          if (kind === "family_doctor") setEditingDoctor(false);
          if (kind === "pharmacy") setEditingPharmacy(false);
          if (kind === "specialist") setSpecialistEditor(null);
        }
      }}
    >
      <h4 className="pt-h3">{title}</h4>
      <div className="pt-form-row">
        <Field id={`${kind}-name`} label={kind === "pharmacy" ? "Pharmacy name" : kind === "family_doctor" ? "Doctor’s name" : "Name"} value={form.name} required onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
        {kind === "specialist" && <Field id={`${kind}-specialty`} label="Specialty" value={form.specialty} onChange={(value) => setForm((current) => ({ ...current, specialty: value }))} />}
        {kind !== "pharmacy" && <Field id={`${kind}-org`} label={kind === "family_doctor" ? "Practice / clinic" : "Clinic / hospital"} value={form.organization_name} onChange={(value) => setForm((current) => ({ ...current, organization_name: value }))} />}
        <Field id={`${kind}-phone`} label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
      </div>
      <Field id={`${kind}-address`} label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
      {kind !== "family_doctor" && <Field id={`${kind}-notes`} label="Notes" value={form.notes} multiline onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />}
      {error && <Notice tone="error" title={error} />}
      <div className="pt-row">
        <button type="submit" className="pt-btn is-primary" disabled={isSavingContact}>{isSavingContact ? "Saving…" : "Save"}</button>
        {onCancel && <button type="button" className="pt-btn is-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );

  const emergencyFormFields = (title: string) => (
    <form noValidate onSubmit={saveEmergencyContact} className="pt-panel is-tint pt-form">
      <h4 className="pt-h3">{title}</h4>
      <div className="pt-form-row">
        <Field id="emergency-name" label="Name" value={emergencyForm.name} required onChange={(value) => setEmergencyForm((current) => ({ ...current, name: value }))} />
        <Field id="emergency-relationship" label="Relationship" value={emergencyForm.relationship} onChange={(value) => setEmergencyForm((current) => ({ ...current, relationship: value }))} />
        <Field id="emergency-phone" label="Phone" value={emergencyForm.phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, phone: value }))} />
        <Field id="emergency-alt" label="Alternative phone" value={emergencyForm.alternative_phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, alternative_phone: value }))} />
      </div>
      <Field id="emergency-notes" label="Notes" value={emergencyForm.notes} multiline onChange={(value) => setEmergencyForm((current) => ({ ...current, notes: value }))} />
      {error && <Notice tone="error" title={error} />}
      <div className="pt-row">
        <button type="submit" className="pt-btn is-primary" disabled={isSavingEmergency}>{isSavingEmergency ? "Saving…" : "Save"}</button>
        <button type="button" className="pt-btn is-ghost" onClick={() => { setEmergencyEditor(null); setError(""); }}>Cancel</button>
      </div>
    </form>
  );

  if (isLoading) {
    return <div className="pt-stack" aria-busy="true"><p className="pt-sr" role="status">Loading health and healthcare details…</p><div className="pt-skel is-row" /><div className="pt-skel is-row" /></div>;
  }

  // Never show empty forms after a failed load: saving them could overwrite real details.
  if (error === "Could not load health and healthcare details. Please try again.") {
    return <div className="pt-stack">
      <Notice tone="error" title="Could not load health and healthcare details">This is a problem on our side. Nothing was changed and saved details are safe. Please try again.</Notice>
      <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => window.location.reload()}>Try again</button></div>
    </div>;
  }

  const sectionHeader = (id: string, Glyph: typeof HeartGlyph, title: string, help: string, action?: React.ReactNode) => (
    <div className="pt-between">
      <div className="pt-person-head">
        <span className="pt-avatar"><Glyph /></span>
        <div className="pt-stack is-tight">
          <h3 className="pt-h2" id={id}>{title}</h3>
          <p className="pt-meta">{help}</p>
        </div>
      </div>
      {action}
    </div>
  );
  const addButton = (label: string, onClick: () => void) => <button type="button" className="pt-btn is-soft" onClick={onClick}><PlusGlyph />{label}</button>;
  const empty = (text: string) => <p className="pt-meta pt-empty-line">{text}</p>;

  return (
    <div className="pt-stack is-loose">
      {error && !editingDoctor && !editingPharmacy && specialistEditor === null && emergencyEditor === null && <Notice tone="error" title={error} />}

      <form noValidate onSubmit={saveMedical} className="pt-panel pt-form" aria-labelledby="medical-title">
        {sectionHeader("medical-title", HeartGlyph, "Medical information", "Keep important health details together.")}
        <div className="pt-form-row is-two">
          <Field id="medical-conditions" label="Health conditions" value={medical.conditions} multiline onChange={(value) => setMedical((current) => ({ ...current, conditions: value }))} />
          <Field id="medical-medications" label="Medications" value={medical.medications} multiline onChange={(value) => setMedical((current) => ({ ...current, medications: value }))} />
          <Field id="medical-allergies" label="Allergies" value={medical.allergies} multiline onChange={(value) => setMedical((current) => ({ ...current, allergies: value }))} />
          <Field id="medical-notes" label="Important medical notes" value={medical.medical_notes} multiline onChange={(value) => setMedical((current) => ({ ...current, medical_notes: value }))} />
        </div>
        {!hasMedicalRow && <p className="pt-hint">No medical information has been saved yet.</p>}
        {isMedicalSaved && <Notice tone="ok" title="Medical information saved." />}
        <div className="pt-row"><button type="submit" className="pt-btn is-primary" disabled={isSavingMedical}>{isSavingMedical ? "Saving…" : "Save medical information"}</button></div>
      </form>

      <section className="pt-panel pt-stack" aria-labelledby="doctor-title">
        {sectionHeader("doctor-title", UserGlyph, "Family doctor", "Add one main doctor for this person.", !editingDoctor && !familyDoctor && addButton("Add family doctor", () => { setDoctorForm(EMPTY_CONTACT); setEditingDoctor(true); }))}
        {familyDoctor && !editingDoctor && <ul className="pt-contacts">{contactRow(familyDoctor, [familyDoctor.organization_name, familyDoctor.phone, familyDoctor.address])}</ul>}
        {editingDoctor && contactForm(familyDoctor ? "Edit family doctor" : "Add family doctor", doctorForm, setDoctorForm, "family_doctor", familyDoctor?.id, () => { setEditingDoctor(false); setError(""); })}
        {!familyDoctor && !editingDoctor && empty("No family doctor added yet.")}
      </section>

      <section className="pt-panel pt-stack" aria-labelledby="specialists-title">
        {sectionHeader("specialists-title", HeartGlyph, "Specialists & clinics", "Add specialists or clinics involved in their care.", specialistEditor === null && addButton("Add specialist", () => { setSpecialistForm(EMPTY_CONTACT); setSpecialistEditor("new"); }))}
        {specialists.length > 0 && <ul className="pt-contacts">
          {specialists.map((contact) => specialistEditor === contact.id
            ? <li key={contact.id}>{contactForm("Edit specialist", specialistForm, setSpecialistForm, "specialist", contact.id, () => { setSpecialistEditor(null); setError(""); })}</li>
            : contactRow(contact, [contact.specialty, contact.organization_name, contact.phone, contact.address], contact.notes))}
        </ul>}
        {specialistEditor === "new" && contactForm("Add specialist", specialistForm, setSpecialistForm, "specialist", undefined, () => { setSpecialistEditor(null); setError(""); })}
        {specialists.length === 0 && specialistEditor !== "new" && empty("No specialists added yet.")}
      </section>

      <section className="pt-panel pt-stack" aria-labelledby="pharmacy-title">
        {sectionHeader("pharmacy-title", PillGlyph, "Pharmacy", "Add one pharmacy for this person.", !editingPharmacy && !pharmacy && addButton("Add pharmacy", () => { setPharmacyForm(EMPTY_CONTACT); setEditingPharmacy(true); }))}
        {pharmacy && !editingPharmacy && <ul className="pt-contacts">{contactRow(pharmacy, [pharmacy.phone, pharmacy.address], pharmacy.notes)}</ul>}
        {editingPharmacy && contactForm(pharmacy ? "Edit pharmacy" : "Add pharmacy", pharmacyForm, setPharmacyForm, "pharmacy", pharmacy?.id, () => { setEditingPharmacy(false); setError(""); })}
        {!pharmacy && !editingPharmacy && empty("No pharmacy added yet.")}
      </section>

      <section className="pt-panel pt-stack" aria-labelledby="emergency-title">
        {sectionHeader("emergency-title", PeopleGlyph, "Emergency contacts", "Add people to contact in an emergency.", emergencyEditor === null && addButton("Add emergency contact", () => { setEmergencyForm(EMPTY_EMERGENCY); setEmergencyEditor("new"); }))}
        {emergencyContacts.length > 0 && <ul className="pt-contacts">
          {emergencyContacts.map((contact) => emergencyEditor === contact.id
            ? <li key={contact.id}>{emergencyFormFields("Edit emergency contact")}</li>
            : <li key={contact.id} className="pt-contact">
              <span className="pt-avatar is-large"><UserGlyph /></span>
              <div className="pt-stack is-tight">
                <h4 className="pt-h3">{contact.name}</h4>
                {[contact.relationship, contact.phone, contact.alternative_phone].filter(Boolean).map((detail) => <p key={detail} className="pt-meta">{detail}</p>)}
                {contact.notes && <p className="pt-text">{contact.notes}</p>}
                <div className="pt-row is-tight">
                  <button type="button" className="pt-btn is-soft" onClick={() => { setEmergencyForm(emergencyToForm(contact)); setEmergencyEditor(contact.id); }}>Edit</button>
                  <button type="button" className="pt-btn is-quiet-danger" onClick={() => setRemoval({ kind: "emergency", contact })}>Remove</button>
                </div>
              </div>
            </li>)}
        </ul>}
        {emergencyEditor === "new" && emergencyFormFields("Add emergency contact")}
        {emergencyContacts.length === 0 && emergencyEditor !== "new" && empty("No emergency contacts added yet.")}
      </section>

      <Confirm
        open={removal !== null}
        danger
        title={removal?.kind === "emergency" ? "Remove this emergency contact?" : "Remove this entry?"}
        description={`${removal?.contact.name ?? ""} will be removed from this person’s details.`}
        actionLabel="Remove"
        onCancel={() => setRemoval(null)}
        onConfirm={() => {
          const target = removal;
          setRemoval(null);
          if (!target) return;
          if (target.kind === "emergency") void removeEmergencyContact(target.contact);
          else void removeHealthcareContact(target.contact);
        }}
      />
    </div>
  );
}
