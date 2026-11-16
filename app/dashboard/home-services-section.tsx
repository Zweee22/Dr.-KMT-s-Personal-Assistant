"use client";
import { Skeleton } from "@/app/ui/states/state-views";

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

  const input = (field: keyof HomeServicesForm, type = "text") => (
    <label key={field} className="flex flex-col gap-1 text-sm font-medium">
      {LABELS[field]} <span className="font-normal text-gray-500">(optional)</span>
      <input
        type={type}
        value={form[field]}
        onChange={(event) => setField(field, event.target.value)}
        className="w-full rounded-lg border p-3 text-base font-normal"
      />
    </label>
  );

  const textarea = (field: keyof HomeServicesForm) => (
    <label key={field} className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
      {LABELS[field]} <span className="font-normal text-gray-500">(optional)</span>
      <textarea
        rows={3}
        value={form[field]}
        onChange={(event) => setField(field, event.target.value)}
        className="w-full rounded-lg border p-3 text-base font-normal"
      />
    </label>
  );

  const saveButton = (section: Section, label: string) => (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="submit" disabled={savingSection !== null} className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">
        {savingSection === section ? "Saving…" : `Save ${label}`}
      </button>
      {savedSection === section && <p role="status" className="text-sm text-green-800">Changes saved.</p>}
    </div>
  );

  if (isLoading) return <div className="mt-5"><p role="status" className="text-sm text-gray-600">Loading home and services…</p><Skeleton variant="form" rows={4} decorative /></div>;

  return (
    <div className="mt-5 space-y-5">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {loadingFailed ? null : (
        <>
          <form onSubmit={(event) => void saveSection("home", event)} className="rounded-xl border p-5">
            <h3 className="text-base font-semibold">Home Information</h3>
            <p className="mt-2 text-sm text-gray-600">These details appear in the learner’s Home Information. Use household instructions for router location and everyday tasks; use Other household instructions and useful service contacts below for additional contacts.</p>
            <p className="mt-2 text-sm text-gray-600">Household and utility notes are not automatically sent to the AI. Provider names, service numbers, address and Wi-Fi network name can still support chat. Keep passwords and access codes outside Care Companion.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {input("home_address")}
              {input("home_type")}
              {input("floor")}
              <label className="flex flex-col gap-1 text-sm font-medium">
                Elevator <span className="font-normal text-gray-500">(optional)</span>
                <select value={form.has_elevator} onChange={(event) => setField("has_elevator", event.target.value as HomeServicesForm["has_elevator"])} className="w-full rounded-lg border p-3 text-base font-normal">
                  <option value="">Not specified</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
              {textarea("home_notes")}
            </div>
            {saveButton("home", "home details")}
          </form>

          <form onSubmit={(event) => void saveSection("internet", event)} className="rounded-xl border p-5">
            <h3 className="text-base font-semibold">Internet / Wi-Fi</h3>
            <p className="mt-2 text-sm text-gray-600">Keep passwords outside Care Companion. Do not enter actual passwords in notes or photos. You can write instructions such as “The Wi-Fi password is written on a card near the router” in Home notes.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {input("internet_provider")}
              {input("internet_service_phone", "tel")}
              {input("wifi_network_name")}
            </div>
            {saveButton("internet", "internet details")}
          </form>

          <form onSubmit={(event) => void saveSection("utilities", event)} className="rounded-xl border p-5">
            <h3 className="text-base font-semibold">Utilities</h3>
            <div className="mt-4 space-y-5">
              {(["Electricity", "Gas", "Water"] as const).map((utility) => {
                const prefix = utility.toLowerCase() as "electricity" | "gas" | "water";
                return (
                  <fieldset key={utility} className="rounded-lg border p-4">
                    <legend className="px-1 text-sm font-semibold">{utility}</legend>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {input(`${prefix}_provider`)}
                      {input(`${prefix}_service_phone`, "tel")}
                      {textarea(`${prefix}_notes`)}
                    </div>
                  </fieldset>
                );
              })}
              <div className="grid gap-4 sm:grid-cols-2">{textarea("notes")}</div>
            </div>
            {saveButton("utilities", "utilities")}
          </form>
        </>
      )}
    </div>
  );
}
