"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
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
  return multiline
    ? <TextArea label={label} rows={rows} isRequired={required} isOptional={!required} value={value} onChange={onChange} />
    : <TextInput label={label} isRequired={required} isOptional={!required} value={value} onChange={onChange} />;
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
    <ListItem
      key={contact.id}
      label={contact.name}
      description={
        <VStack gap={2}>
          {details.filter(Boolean).map((detail) => <Text key={detail} color="secondary">{detail}</Text>)}
          {notes && <Text>{notes}</Text>}
          <HStack gap={2} wrap="wrap">
            <Button label="Edit" isDisabled={isSavingContact} onClick={() => editContact(contact)} />
            <Button label="Remove" variant="destructive" isDisabled={isSavingContact} onClick={() => setRemoval({ kind: "contact", contact })} />
          </HStack>
        </VStack>
      }
    />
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
      <VStack gap={4} maxWidth={640}>
        <Heading level={4} accessibilityLevel={3}>{title}</Heading>
        <FormLayout>
          <Field label={kind === "pharmacy" ? "Pharmacy name" : kind === "family_doctor" ? "Doctor’s name" : "Name"} value={form.name} required onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
          {kind === "specialist" && <Field label="Specialty" value={form.specialty} onChange={(value) => setForm((current) => ({ ...current, specialty: value }))} />}
          {kind !== "pharmacy" && <Field label={kind === "family_doctor" ? "Practice / clinic" : "Clinic / hospital"} value={form.organization_name} onChange={(value) => setForm((current) => ({ ...current, organization_name: value }))} />}
          <Field label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
          <Field label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
          {kind !== "family_doctor" && <Field label="Notes" value={form.notes} multiline onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />}
        </FormLayout>
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        <HStack gap={2}>
          <Button type="submit" variant="primary" isLoading={isSavingContact} label="Save" />
          {onCancel && <Button label="Cancel" onClick={onCancel} />}
        </HStack>
      </VStack>
    </form>
  );

  const emergencyFormFields = (title: string) => (
    <form noValidate onSubmit={saveEmergencyContact}>
      <VStack gap={4} maxWidth={640}>
        <Heading level={4} accessibilityLevel={3}>{title}</Heading>
        <FormLayout>
          <Field label="Name" value={emergencyForm.name} required onChange={(value) => setEmergencyForm((current) => ({ ...current, name: value }))} />
          <Field label="Relationship" value={emergencyForm.relationship} onChange={(value) => setEmergencyForm((current) => ({ ...current, relationship: value }))} />
          <Field label="Phone" value={emergencyForm.phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, phone: value }))} />
          <Field label="Alternative phone" value={emergencyForm.alternative_phone} onChange={(value) => setEmergencyForm((current) => ({ ...current, alternative_phone: value }))} />
          <Field label="Notes" value={emergencyForm.notes} multiline onChange={(value) => setEmergencyForm((current) => ({ ...current, notes: value }))} />
        </FormLayout>
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        <HStack gap={2}>
          <Button type="submit" variant="primary" isLoading={isSavingEmergency} label="Save" />
          <Button label="Cancel" onClick={() => { setEmergencyEditor(null); setError(""); }} />
        </HStack>
      </VStack>
    </form>
  );

  if (isLoading) {
    return <VStack gap={2}><Text role="status" color="secondary">Loading health and healthcare details…</Text><Skeleton height={160} /></VStack>;
  }

  // Never show empty forms after a failed load: saving them could overwrite real details.
  if (error === "Could not load health and healthcare details. Please try again.") {
    return <Banner role="alert" status="error" title="Could not load health and healthcare details" description="This is a problem on our side. Nothing was changed and saved details are safe. Please try again." endContent={<Button label="Try again" onClick={() => window.location.reload()} />} collapsible={false} />;
  }

  const sectionHeader = (title: string, help: string, action?: React.ReactNode) => (
    <HStack gap={3} vAlign="start" wrap="wrap" justify="between">
      <VStack gap={1}>
        <Heading level={3} accessibilityLevel={2}>{title}</Heading>
        <Text color="secondary">{help}</Text>
      </VStack>
      {action}
    </HStack>
  );

  return (
    <VStack gap={5}>
      {error && !editingDoctor && !editingPharmacy && specialistEditor === null && emergencyEditor === null && <Banner role="alert" status="error" title={error} collapsible={false} />}

      <Card padding={6}>
        <form noValidate onSubmit={saveMedical}>
          <VStack gap={5} maxWidth={640}>
            {sectionHeader("Medical information", "Keep important health details together.")}
            <FormLayout>
              <Field label="Health conditions" value={medical.conditions} multiline onChange={(value) => setMedical((current) => ({ ...current, conditions: value }))} />
              <Field label="Medications" value={medical.medications} multiline onChange={(value) => setMedical((current) => ({ ...current, medications: value }))} />
              <Field label="Allergies" value={medical.allergies} multiline onChange={(value) => setMedical((current) => ({ ...current, allergies: value }))} />
              <Field label="Important medical notes" value={medical.medical_notes} multiline onChange={(value) => setMedical((current) => ({ ...current, medical_notes: value }))} />
            </FormLayout>
            {!hasMedicalRow && <Text color="secondary">No medical information has been saved yet.</Text>}
            {isMedicalSaved && <Banner role="status" status="success" title="Medical information saved." collapsible={false} />}
            <HStack><Button type="submit" variant="primary" isLoading={isSavingMedical} label="Save medical information" /></HStack>
          </VStack>
        </form>
      </Card>

      <Card padding={6}>
        <VStack gap={4}>
          {sectionHeader("Family doctor", "Add one main doctor for this person.", !editingDoctor && !familyDoctor && <Button label="Add family doctor" onClick={() => { setDoctorForm(EMPTY_CONTACT); setEditingDoctor(true); }} />)}
          {familyDoctor && !editingDoctor && <List edge="flush">{contactRow(familyDoctor, [familyDoctor.organization_name, familyDoctor.phone, familyDoctor.address])}</List>}
          {editingDoctor && contactForm(familyDoctor ? "Edit family doctor" : "Add family doctor", doctorForm, setDoctorForm, "family_doctor", familyDoctor?.id, () => { setEditingDoctor(false); setError(""); })}
        </VStack>
      </Card>

      <Card padding={6}>
        <VStack gap={4}>
          {sectionHeader("Specialists & clinics", "Add specialists or clinics involved in their care.", specialistEditor === null && <Button label="Add specialist" onClick={() => { setSpecialistForm(EMPTY_CONTACT); setSpecialistEditor("new"); }} />)}
          {specialists.length > 0 && (
            <List hasDividers edge="flush">
              {specialists.map((contact) => specialistEditor === contact.id
                ? <ListItem key={contact.id} label={contactForm("Edit specialist", specialistForm, setSpecialistForm, "specialist", contact.id, () => { setSpecialistEditor(null); setError(""); })} />
                : contactRow(contact, [contact.specialty, contact.organization_name, contact.phone, contact.address], contact.notes))}
            </List>
          )}
          {specialistEditor === "new" && contactForm("Add specialist", specialistForm, setSpecialistForm, "specialist", undefined, () => { setSpecialistEditor(null); setError(""); })}
          {specialists.length === 0 && specialistEditor !== "new" && <Text color="secondary">No specialists added yet.</Text>}
        </VStack>
      </Card>

      <Card padding={6}>
        <VStack gap={4}>
          {sectionHeader("Pharmacy", "Add one pharmacy for this person.", !editingPharmacy && !pharmacy && <Button label="Add pharmacy" onClick={() => { setPharmacyForm(EMPTY_CONTACT); setEditingPharmacy(true); }} />)}
          {pharmacy && !editingPharmacy && <List edge="flush">{contactRow(pharmacy, [pharmacy.phone, pharmacy.address], pharmacy.notes)}</List>}
          {editingPharmacy && contactForm(pharmacy ? "Edit pharmacy" : "Add pharmacy", pharmacyForm, setPharmacyForm, "pharmacy", pharmacy?.id, () => { setEditingPharmacy(false); setError(""); })}
        </VStack>
      </Card>

      <Card padding={6}>
        <VStack gap={4}>
          {sectionHeader("Emergency contacts", "Add people to contact in an emergency.", emergencyEditor === null && <Button label="Add emergency contact" onClick={() => { setEmergencyForm(EMPTY_EMERGENCY); setEmergencyEditor("new"); }} />)}
          {emergencyContacts.length > 0 && (
            <List hasDividers edge="flush">
              {emergencyContacts.map((contact) => emergencyEditor === contact.id
                ? <ListItem key={contact.id} label={emergencyFormFields("Edit emergency contact")} />
                : (
                  <ListItem
                    key={contact.id}
                    label={contact.name}
                    description={
                      <VStack gap={2}>
                        {[contact.relationship, contact.phone, contact.alternative_phone].filter(Boolean).map((detail) => <Text key={detail} color="secondary">{detail}</Text>)}
                        {contact.notes && <Text>{contact.notes}</Text>}
                        <HStack gap={2} wrap="wrap">
                          <Button label="Edit" onClick={() => { setEmergencyForm(emergencyToForm(contact)); setEmergencyEditor(contact.id); }} />
                          <Button label="Remove" variant="destructive" onClick={() => setRemoval({ kind: "emergency", contact })} />
                        </HStack>
                      </VStack>
                    }
                  />
                ))}
            </List>
          )}
          {emergencyEditor === "new" && emergencyFormFields("Add emergency contact")}
          {emergencyContacts.length === 0 && emergencyEditor !== "new" && <Text color="secondary">No emergency contacts added yet.</Text>}
        </VStack>
      </Card>

      <AlertDialog
        isOpen={removal !== null}
        onOpenChange={(open) => { if (!open) setRemoval(null); }}
        title={removal?.kind === "emergency" ? "Remove this emergency contact?" : "Remove this entry?"}
        description={`${removal?.contact.name ?? ""} will be removed from this person’s details.`}
        actionLabel="Remove"
        onAction={() => {
          const target = removal;
          setRemoval(null);
          if (!target) return;
          if (target.kind === "emergency") void removeEmergencyContact(target.contact);
          else void removeHealthcareContact(target.contact);
        }}
      />
    </VStack>
  );
}
