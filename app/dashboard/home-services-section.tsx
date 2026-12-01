"use client";

import { useEffect, useState, type FormEvent } from "react";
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

  // Plain elements with portal classes: the home-services test reads this tree directly.
  const input = (field: keyof HomeServicesForm, type: "text" | "tel" = "text") => (
    <div key={field} className="pt-field">
      <label className="pt-label" htmlFor={`home-${field}`}>{LABELS[field]} <span className="pt-optional">(optional)</span></label>
      <input id={`home-${field}`} className="pt-input" type={type} value={form[field]} onChange={(event) => setField(field, event.target.value)} />
    </div>
  );

  const textarea = (field: keyof HomeServicesForm) => (
    <div key={field} className="pt-field">
      <label className="pt-label" htmlFor={`home-${field}`}>{LABELS[field]} <span className="pt-optional">(optional)</span></label>
      <textarea id={`home-${field}`} className="pt-textarea" rows={3} value={form[field]} onChange={(event) => setField(field, event.target.value)} />
    </div>
  );

  const saveButton = (section: Section, label: string) => (
    <div className="pt-row">
      <button type="submit" className="pt-btn is-primary" disabled={savingSection !== null}>{savingSection === section ? "Saving…" : `Save ${label}`}</button>
      {savedSection === section && <p className="pt-notice is-ok" role="status">Changes saved.</p>}
    </div>
  );

  if (isLoading) return <div className="pt-stack" aria-busy="true"><p className="pt-sr" role="status">Loading home and services…</p><div className="pt-skel is-row" /><div className="pt-skel is-row" /></div>;

  return (
    <div className="pt-stack is-loose">
      {error && <p className="pt-notice is-error" role="alert">{error}</p>}
      {loadingFailed ? null : (
        <>
          <form noValidate className="pt-panel pt-form" aria-labelledby="home-title" onSubmit={(event) => void saveSection("home", event)}>
            <div className="pt-stack is-tight">
              <h2 className="pt-h2" id="home-title">Home Information</h2>
              <p className="pt-text">These details appear in the learner’s Home Information.</p>
              <details className="pt-about"><summary>What goes where, and what the AI sees</summary>
                <p className="pt-text">Use household instructions for router location and everyday tasks; use Other household instructions and useful service contacts below for additional contacts.</p>
                <p className="pt-hint">Household and utility notes are not automatically sent to the AI. Provider names, service numbers, address and Wi-Fi network name can still support chat.</p>
              </details>
              <p className="pt-hint">Keep passwords and access codes outside Care Companion.</p>
            </div>
            {input("home_address")}
            <div className="pt-form-row">
              {input("home_type")}
              {input("floor")}
              <div className="pt-field">
                <label className="pt-label" htmlFor="home-elevator">Elevator <span className="pt-optional">(optional)</span></label>
                <select id="home-elevator" className="pt-select" value={form.has_elevator === "" ? "unset" : form.has_elevator}
                  onChange={(event) => { const value = event.target.value; setField("has_elevator", (value === "yes" || value === "no" ? value : "") as HomeServicesForm["has_elevator"]); }}>
                  <option value="unset">Not specified</option><option value="yes">Yes</option><option value="no">No</option>
                </select>
              </div>
            </div>
            {textarea("home_notes")}
            {saveButton("home", "home details")}
          </form>

          <form noValidate className="pt-panel pt-form" aria-labelledby="internet-title" onSubmit={(event) => void saveSection("internet", event)}>
            <div className="pt-stack is-tight">
              <h2 className="pt-h2" id="internet-title">Internet / Wi-Fi</h2>
              <p className="pt-notice">Keep passwords outside Care Companion. Do not enter actual passwords in notes or photos. You can write instructions such as “The Wi-Fi password is written on a card near the router” in Home notes.</p>
            </div>
            <div className="pt-form-row">
              {input("internet_provider")}
              {input("internet_service_phone", "tel")}
              {input("wifi_network_name")}
            </div>
            {saveButton("internet", "internet details")}
          </form>

          <form noValidate className="pt-panel pt-form" aria-labelledby="utilities-title" onSubmit={(event) => void saveSection("utilities", event)}>
            <h2 className="pt-h2" id="utilities-title">Utilities</h2>
            <div className="pt-utilities">
              {(["Electricity", "Gas", "Water"] as const).map((utility) => {
                const prefix = utility.toLowerCase() as "electricity" | "gas" | "water";
                return (
                  <fieldset key={utility} className="pt-fieldset pt-stack pt-utility">
                    <legend className="pt-h3">{utility}</legend>
                    {input(`${prefix}_provider`)}
                    {input(`${prefix}_service_phone`, "tel")}
                    {textarea(`${prefix}_notes`)}
                  </fieldset>
                );
              })}
            </div>
            {textarea("notes")}
            {saveButton("utilities", "utilities")}
          </form>
        </>
      )}
    </div>
  );
}
