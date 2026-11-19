"use client";
import { ErrorState, Skeleton } from "@/app/ui/states/state-views";

import { useEffect, useState, type FormEvent } from "react";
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
  label,
  value,
  onChange,
  multiline = false,
  required = false,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
  rows?: number;
}) {
  const className = "w-full rounded-lg border p-3 text-base font-normal";

  return (
    <label className="cc-label">
      {label}{!required && <span className="cc-optional">(optional)</span>}
      {multiline ? (
        <textarea
          rows={rows}
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      ) : (
        <input
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      )}
    </label>
  );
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

  const removeContactButton = (contact: HealthcareContact) => (
    <button
      type="button"
      onClick={() => void removeHealthcareContact(contact)}
      disabled={isSavingContact}
      className="cc-btn cc-btn-danger"
    >
      Remove
    </button>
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
      onSubmit={async (event) => {
        event.preventDefault();
        const saved = await saveHealthcareContact(kind, form, id);
        if (saved) {
          if (kind === "family_doctor") setEditingDoctor(false);
          if (kind === "pharmacy") setEditingPharmacy(false);
          if (kind === "specialist") setSpecialistEditor(null);
        }
      }}
      className="mt-4 cc-panel"
    >
      <h4 className="font-medium">{title}</h4>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={kind === "pharmacy" ? "Pharmacy name" : kind === "family_doctor" ? "Doctor’s name" : "Name"} value={form.name} required onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
        {kind === "specialist" && <Field label="Specialty" value={form.specialty} onChange={(value) => setForm((current) => ({ ...current, specialty: value }))} />}
        {kind !== "pharmacy" && <Field label={kind === "family_doctor" ? "Practice / clinic" : "Clinic / hospital"} value={form.organization_name} onChange={(value) => setForm((current) => ({ ...current, organization_name: value }))} />}
        <Field label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
        <Field label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
        {kind !== "family_doctor" && <Field label="Notes" value={form.notes} multiline onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />}
      </div>
      {error && <p role="alert" className="mt-3 cc-alert cc-alert-danger">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button type="submit" disabled={isSavingContact} className="cc-btn cc-btn-primary">
          {isSavingContact ? "Saving…" : "Save"}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="cc-btn">Cancel</button>}
      </div>
    </form>
  );

  if (isLoading) {
    return <div className="mt-5"><p role="status" className="cc-help">Loading health and healthcare details…</p><Skeleton variant="form" rows={4} decorative /></div>;
  }

  // Never show empty forms after a failed load: saving them could overwrite real details.
  if (error === "Could not load health and healthcare details. Please try again.") {
    return <div className="mt-5"><ErrorState cause="ours" title="Could not load health and healthcare details" fix="Nothing was changed and saved details are safe. Please try again." onRetry={() => window.location.reload()} /></div>;
  }

  return (
    <div className="mt-5 space-y-5">
      {error && <p role="alert" className="cc-alert cc-alert-danger">{error}</p>}

      <form onSubmit={saveMedical} className="cc-card">
        <div>
          <h3 className="font-semibold">Medical information</h3>
          <p className="mt-1 cc-help">Keep important health details together.</p>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Health conditions" value={medical.conditions} multiline onChange={(value) => setMedical((current) => ({ ...current, conditions: value }))} />
          <Field label="Medications" value={medical.medications} multiline onChange={(value) => setMedical((current) => ({ ...current, medications: value }))} />
          <Field label="Allergies" value={medical.allergies} multiline onChange={(value) => setMedical((current) => ({ ...current, allergies: value }))} />
          <Field label="Important medical notes" value={medical.medical_notes} multiline onChange={(value) => setMedical((current) => ({ ...current, medical_notes: value }))} />
        </div>
        {!hasMedicalRow && <p className="mt-3 cc-help">No medical information has been saved yet.</p>}
        {isMedicalSaved && <p role="status" className="mt-3 cc-alert cc-alert-ok">Medical information saved.</p>}
        <button type="submit" disabled={isSavingMedical} className="mt-4 cc-btn cc-btn-primary">
          {isSavingMedical ? "Saving…" : "Save medical information"}
        </button>
      </form>

      <section className="cc-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Family doctor</h3>
            <p className="mt-1 cc-help">Add one main doctor for this person.</p>
          </div>
          {!editingDoctor && !familyDoctor && (
            <button type="button" onClick={() => { setDoctorForm(EMPTY_CONTACT); setEditingDoctor(true); }} className="cc-btn">Add family doctor</button>
          )}
        </div>
        {familyDoctor && !editingDoctor && (
          <div className="mt-4 cc-panel">
            <h4 className="font-medium">{familyDoctor.name}</h4>
            {familyDoctor.organization_name && <p className="mt-1 cc-help">{familyDoctor.organization_name}</p>}
            {familyDoctor.phone && <p className="mt-1 cc-help">{familyDoctor.phone}</p>}
            {familyDoctor.address && <p className="mt-1 whitespace-pre-line cc-help">{familyDoctor.address}</p>}
            <div className="mt-3 flex gap-4">
              <button type="button" onClick={() => editContact(familyDoctor)} className="cc-link cc-link-target">Edit</button>
              {removeContactButton(familyDoctor)}
            </div>
          </div>
        )}
        {editingDoctor && contactForm(familyDoctor ? "Edit family doctor" : "Add family doctor", doctorForm, setDoctorForm, "family_doctor", familyDoctor?.id, () => setEditingDoctor(false))}
      </section>

      <section className="cc-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Specialists & clinics</h3>
            <p className="mt-1 cc-help">Add specialists or clinics involved in their care.</p>
          </div>
          {specialistEditor === null && <button type="button" onClick={() => { setSpecialistForm(EMPTY_CONTACT); setSpecialistEditor("new"); }} className="cc-btn">Add specialist</button>}
        </div>
        <div className="mt-4 space-y-3">
          {specialists.map((contact) => (
            <article key={contact.id} className="cc-panel">
              {specialistEditor === contact.id ? (
                contactForm("Edit specialist", specialistForm, setSpecialistForm, "specialist", contact.id, () => setSpecialistEditor(null))
              ) : (
                <>
                  <h4 className="font-medium">{contact.name}</h4>
                  {contact.specialty && <p className="mt-1 cc-help">{contact.specialty}</p>}
                  {contact.organization_name && <p className="mt-1 cc-help">{contact.organization_name}</p>}
                  {contact.phone && <p className="mt-1 cc-help">{contact.phone}</p>}
                  {contact.address && <p className="mt-1 whitespace-pre-line cc-help">{contact.address}</p>}
                  {contact.notes && <p className="mt-2 whitespace-pre-line text-sm">{contact.notes}</p>}
                  <div className="mt-3 flex gap-4">
                    <button type="button" onClick={() => editContact(contact)} className="cc-link cc-link-target">Edit</button>
                    {removeContactButton(contact)}
                  </div>
                </>
              )}
            </article>
          ))}
          {specialistEditor === "new" && contactForm("Add specialist", specialistForm, setSpecialistForm, "specialist", undefined, () => setSpecialistEditor(null))}
          {specialists.length === 0 && specialistEditor !== "new" && <p className="cc-help">No specialists added yet.</p>}
        </div>
      </section>

      <section className="cc-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Pharmacy</h3>
            <p className="mt-1 cc-help">Add one pharmacy for this person.</p>
          </div>
          {!editingPharmacy && !pharmacy && <button type="button" onClick={() => { setPharmacyForm(EMPTY_CONTACT); setEditingPharmacy(true); }} className="cc-btn">Add pharmacy</button>}
        </div>
        {pharmacy && !editingPharmacy && (
          <div className="mt-4 cc-panel">
            <h4 className="font-medium">{pharmacy.name}</h4>
            {pharmacy.phone && <p className="mt-1 cc-help">{pharmacy.phone}</p>}
            {pharmacy.address && <p className="mt-1 whitespace-pre-line cc-help">{pharmacy.address}</p>}
            {pharmacy.notes && <p className="mt-2 whitespace-pre-line text-sm">{pharmacy.notes}</p>}
            <div className="mt-3 flex gap-4">
              <button type="button" onClick={() => editContact(pharmacy)} className="cc-link cc-link-target">Edit</button>
              {removeContactButton(pharmacy)}
            </div>
          </div>
        )}
        {editingPharmacy && contactForm(pharmacy ? "Edit pharmacy" : "Add pharmacy", pharmacyForm, setPharmacyForm, "pharmacy", pharmacy?.id, () => setEditingPharmacy(false))}
      </section>

      <section className="cc-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Emergency contacts</h3>
            <p className="mt-1 cc-help">Add people to contact in an emergency.</p>
          </div>
          {emergencyEditor === null && <button type="button" onClick={() => { setEmergencyForm(EMPTY_EMERGENCY); setEmergencyEditor("new"); }} className="cc-btn">Add emergency contact</button>}
        </div>
        <div className="mt-4 space-y-3">
          {emergencyContacts.map((contact) => (
            <article key={contact.id} className="cc-panel">
              {emergencyEditor === contact.id ? (
                <form onSubmit={saveEmergencyContact} className="space-y-3">
                  <h4 className="font-medium">Edit emergency contact</h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Name" value={emergencyForm.name} required onChange={(value) => setEmergencyForm((current) => ({ ...current, name: value }))} />
                    <Field label="Relationship" value={emergencyForm.relationship} onChange={(value) => setEmergencyForm((current) => ({ ...current, relationship: value }))} />
                    <Field label="Phone" value={emergencyForm.phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, phone: value }))} />
                    <Field label="Alternative phone" value={emergencyForm.alternative_phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, alternative_phone: value }))} />
                    <Field label="Notes" value={emergencyForm.notes} multiline onChange={(value) => setEmergencyForm((current) => ({ ...current, notes: value }))} />
                  </div>
                  <EmergencyFormActions isSaving={isSavingEmergency} onCancel={() => setEmergencyEditor(null)} />
                </form>
              ) : (
                <EmergencyContactCard contact={contact} onEdit={() => { setEmergencyForm(emergencyToForm(contact)); setEmergencyEditor(contact.id); }} onRemove={() => void removeEmergencyContact(contact)} />
              )}
            </article>
          ))}
          {emergencyEditor === "new" && (
            <form onSubmit={saveEmergencyContact} className="cc-panel">
              <h4 className="font-medium">Add emergency contact</h4>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Name" value={emergencyForm.name} required onChange={(value) => setEmergencyForm((current) => ({ ...current, name: value }))} />
                <Field label="Relationship" value={emergencyForm.relationship} onChange={(value) => setEmergencyForm((current) => ({ ...current, relationship: value }))} />
                <Field label="Phone" value={emergencyForm.phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, phone: value }))} />
                <Field label="Alternative phone" value={emergencyForm.alternative_phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, alternative_phone: value }))} />
                <Field label="Notes" value={emergencyForm.notes} multiline onChange={(value) => setEmergencyForm((current) => ({ ...current, notes: value }))} />
              </div>
              <EmergencyFormActions isSaving={isSavingEmergency} onCancel={() => setEmergencyEditor(null)} />
            </form>
          )}
          {emergencyContacts.length === 0 && emergencyEditor !== "new" && <p className="cc-help">No emergency contacts added yet.</p>}
        </div>
      </section>
    </div>
  );
}

function EmergencyFormActions({ isSaving, onCancel }: { isSaving: boolean; onCancel: () => void }) {
  return (
    <div className="mt-4 flex gap-3">
      <button type="submit" disabled={isSaving} className="cc-btn cc-btn-primary">{isSaving ? "Saving…" : "Save"}</button>
      <button type="button" onClick={onCancel} className="cc-btn">Cancel</button>
    </div>
  );
}

function EmergencyContactCard({
  contact,
  onEdit,
  onRemove,
}: {
  contact: EmergencyContact;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const details = [contact.relationship, contact.phone, contact.alternative_phone].filter(Boolean);
  return (
    <>
      <h4 className="font-medium">{contact.name}</h4>
      {details.map((detail) => <p key={detail} className="mt-1 cc-help">{detail}</p>)}
      {contact.notes && <p className="mt-2 whitespace-pre-line text-sm">{contact.notes}</p>}
      <div className="mt-3 flex gap-4">
        <button type="button" onClick={onEdit} className="cc-link cc-link-target">Edit</button>
        <button type="button" onClick={onRemove} className="cc-btn cc-btn-danger">Remove</button>
      </div>
    </>
  );
}
