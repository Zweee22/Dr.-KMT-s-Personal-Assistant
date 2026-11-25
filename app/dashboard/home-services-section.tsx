"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type HomeServices = {
  home_address: string | null;
  home_type: string | null;
  floor: string | null;
  has_elevator: boolean | null;
  home_notes: string | null;
  internet_provider: string | null;
  internet_service_phone: string | null;
  wifi_network_name: string | null;
  electricity_provider: string | null;
  electricity_service_phone: string | null;
  electricity_notes: string | null;
  gas_provider: string | null;
  gas_service_phone: string | null;
  gas_notes: string | null;
  water_provider: string | null;
  water_service_phone: string | null;
  water_notes: string | null;
  notes: string | null;
};

type HomeServicesForm = {
  home_address: string;
  home_type: string;
  floor: string;
  has_elevator: "" | "yes" | "no";
  home_notes: string;
  internet_provider: string;
  internet_service_phone: string;
  wifi_network_name: string;
  electricity_provider: string;
  electricity_service_phone: string;
  electricity_notes: string;
  gas_provider: string;
  gas_service_phone: string;
  gas_notes: string;
  water_provider: string;
  water_service_phone: string;
  water_notes: string;
  notes: string;
};

type Section = "home" | "internet" | "utilities";

const EMPTY_FORM: HomeServicesForm = {
  home_address: "",
  home_type: "",
  floor: "",
  has_elevator: "",
  home_notes: "",
  internet_provider: "",
  internet_service_phone: "",
  wifi_network_name: "",
  electricity_provider: "",
  electricity_service_phone: "",
  electricity_notes: "",
  gas_provider: "",
  gas_service_phone: "",
  gas_notes: "",
  water_provider: "",
  water_service_phone: "",
  water_notes: "",
  notes: "",
};

const HOME_FIELDS = ["home_address", "home_type", "floor", "home_notes"] as const;
const INTERNET_FIELDS = [
  "internet_provider", "internet_service_phone", "wifi_network_name",
] as const;
const UTILITIES_FIELDS = [
  "electricity_provider", "electricity_service_phone", "electricity_notes",
  "gas_provider", "gas_service_phone", "gas_notes",
  "water_provider", "water_service_phone", "water_notes", "notes",
] as const;
const SELECT_FIELDS = "home_address, home_type, floor, has_elevator, home_notes, internet_provider, internet_service_phone, wifi_network_name, electricity_provider, electricity_service_phone, electricity_notes, gas_provider, gas_service_phone, gas_notes, water_provider, water_service_phone, water_notes, notes";

const LABELS: Record<keyof HomeServicesForm, string> = {
  home_address: "Home address",
  home_type: "Home type",
  floor: "Floor",
  has_elevator: "Elevator",
  home_notes: "Household instructions and router location",
  internet_provider: "Internet provider",
  internet_service_phone: "Service phone",
  wifi_network_name: "Wi-Fi network name",
  electricity_provider: "Provider",
  electricity_service_phone: "Service phone",
  electricity_notes: "Notes",
  gas_provider: "Provider",
  gas_service_phone: "Service phone",
  gas_notes: "Notes",
  water_provider: "Provider",
  water_service_phone: "Service phone",
  water_notes: "Notes",
  notes: "Other household instructions and useful service contacts",
};

function toForm(row: HomeServices | null): HomeServicesForm {
  if (!row) return EMPTY_FORM;
  return {
    home_address: row.home_address || "",
    home_type: row.home_type || "",
    floor: row.floor || "",
    has_elevator: row.has_elevator === null ? "" : row.has_elevator ? "yes" : "no",
    home_notes: row.home_notes || "",
    internet_provider: row.internet_provider || "",
    internet_service_phone: row.internet_service_phone || "",
    wifi_network_name: row.wifi_network_name || "",
    electricity_provider: row.electricity_provider || "",
    electricity_service_phone: row.electricity_service_phone || "",
    electricity_notes: row.electricity_notes || "",
    gas_provider: row.gas_provider || "",
    gas_service_phone: row.gas_service_phone || "",
    gas_notes: row.gas_notes || "",
    water_provider: row.water_provider || "",
    water_service_phone: row.water_service_phone || "",
    water_notes: row.water_notes || "",
    notes: row.notes || "",
  };
}

function optional(value: string) {
  return value.trim() || null;
}

export default function HomeServicesSection({
  caregiverId,
  profileId,
}: {
  caregiverId: string;
  profileId: string;
}) {
  const supabase = createBrowserSupabaseClient();
  const [form, setForm] = useState<HomeServicesForm>(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingFailed, setLoadingFailed] = useState(false);
  const [savingSection, setSavingSection] = useState<Section | null>(null);
  const [savedSection, setSavedSection] = useState<Section | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadHomeServices = async () => {
      setIsLoading(true);
      setLoadingFailed(false);
      setError("");
      setSavedSection(null);
      setForm(EMPTY_FORM);

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user || authData.user.id !== caregiverId) {
        if (active) {
          setError("Your caregiver session has expired. Please log in again.");
          setLoadingFailed(true);
          setIsLoading(false);
        }
        return;
      }

      const { data, error: loadError } = await supabase
        .from("home_services")
        .select(SELECT_FIELDS)
        .eq("user_id", profileId)
        .maybeSingle();

      if (!active) return;
      if (loadError) {
        setError("Could not load home and services details. Please try again.");
        setLoadingFailed(true);
      } else {
        setForm(toForm(data as HomeServices | null));
      }
      setIsLoading(false);
    };

    void loadHomeServices();
    return () => { active = false; };
  }, [caregiverId, profileId, supabase]);

  const setField = (field: keyof HomeServicesForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSavedSection(null);
  };

  const saveSection = async (section: Section, event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingSection) return;
    setSavingSection(section);
    setSavedSection(null);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      setSavingSection(null);
      return;
    }

    const fields = section === "home"
      ? HOME_FIELDS
      : section === "internet"
        ? INTERNET_FIELDS
        : UTILITIES_FIELDS;
    const values: Record<string, string | boolean | null> = { user_id: profileId };
    for (const field of fields) values[field] = optional(form[field]);
    if (section === "home") {
      values.has_elevator = form.has_elevator === "" ? null : form.has_elevator === "yes";
    }

    const { error: saveError } = await supabase
      .from("home_services")
      .upsert(values, { onConflict: "user_id" });

    if (saveError) {
      setError("Could not save this section. Please try again.");
    } else {
      setSavedSection(section);
    }
    setSavingSection(null);
  };

  const input = (field: keyof HomeServicesForm, type: "text" | "tel" = "text") => (
    <TextInput key={field} label={LABELS[field]} type={type} isOptional value={form[field]} onChange={(value) => setField(field, value)} />
  );

  const textarea = (field: keyof HomeServicesForm) => (
    <TextArea key={field} label={LABELS[field]} rows={3} isOptional value={form[field]} onChange={(value) => setField(field, value)} />
  );

  const saveButton = (section: Section, label: string) => (
    <VStack gap={2} hAlign="start">
      <Button type="submit" variant="primary" isLoading={savingSection === section} isDisabled={savingSection !== null} label={`Save ${label}`} />
      {savedSection === section && <Banner role="status" status="success" title="Changes saved." collapsible={false} />}
    </VStack>
  );

  if (isLoading) return <VStack gap={2}><Text role="status" color="secondary">Loading home and services…</Text><Skeleton height={160} /></VStack>;

  return (
    <VStack gap={5}>
      {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
      {loadingFailed ? null : (
        <>
          <Card padding={6}>
            <form noValidate onSubmit={(event) => void saveSection("home", event)}>
              <VStack gap={5} maxWidth={640}>
                <VStack gap={2}>
                  <Heading level={3} accessibilityLevel={2}>Home Information</Heading>
                  <Text color="secondary">These details appear in the learner’s Home Information. Use household instructions for router location and everyday tasks; use Other household instructions and useful service contacts below for additional contacts.</Text>
                  <Text color="secondary">Household and utility notes are not automatically sent to the AI. Provider names, service numbers, address and Wi-Fi network name can still support chat. Keep passwords and access codes outside Care Companion.</Text>
                </VStack>
                <FormLayout>
                  {input("home_address")}
                  {input("home_type")}
                  {input("floor")}
                  <Selector
                    label="Elevator"
                    isOptional
                    options={[{ value: "unset", label: "Not specified" }, { value: "yes", label: "Yes" }, { value: "no", label: "No" }]}
                    value={form.has_elevator === "" ? "unset" : form.has_elevator}
                    onChange={(value) => setField("has_elevator", (value === "yes" || value === "no" ? value : "") as HomeServicesForm["has_elevator"])}
                  />
                  {textarea("home_notes")}
                </FormLayout>
                {saveButton("home", "home details")}
              </VStack>
            </form>
          </Card>

          <Card padding={6}>
            <form noValidate onSubmit={(event) => void saveSection("internet", event)}>
              <VStack gap={5} maxWidth={640}>
                <VStack gap={2}>
                  <Heading level={3} accessibilityLevel={2}>Internet / Wi-Fi</Heading>
                  <Text color="secondary">Keep passwords outside Care Companion. Do not enter actual passwords in notes or photos. You can write instructions such as “The Wi-Fi password is written on a card near the router” in Home notes.</Text>
                </VStack>
                <FormLayout>
                  {input("internet_provider")}
                  {input("internet_service_phone", "tel")}
                  {input("wifi_network_name")}
                </FormLayout>
                {saveButton("internet", "internet details")}
              </VStack>
            </form>
          </Card>

          <Card padding={6}>
            <form noValidate onSubmit={(event) => void saveSection("utilities", event)}>
              <VStack gap={5} maxWidth={640}>
                <Heading level={3} accessibilityLevel={2}>Utilities</Heading>
                {(["Electricity", "Gas", "Water"] as const).map((utility) => {
                  const prefix = utility.toLowerCase() as "electricity" | "gas" | "water";
                  return (
                    <VStack key={utility} gap={3}>
                      <Heading level={4} accessibilityLevel={3}>{utility}</Heading>
                      <FormLayout>
                        {input(`${prefix}_provider`)}
                        {input(`${prefix}_service_phone`, "tel")}
                        {textarea(`${prefix}_notes`)}
                      </FormLayout>
                    </VStack>
                  );
                })}
                <FormLayout>{textarea("notes")}</FormLayout>
                {saveButton("utilities", "utilities")}
              </VStack>
            </form>
          </Card>
        </>
      )}
    </VStack>
  );
}
