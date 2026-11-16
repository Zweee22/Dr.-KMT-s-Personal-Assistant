"use client";
import { Skeleton } from "@/app/ui/states/state-views";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import HealthHealthcareSection from "./health-healthcare-section";
import HomeServicesSection from "./home-services-section";
import ReferencePhotosSection from "./reference-photos-section";
import MedicationsSection from "./medications-section";
import TimezoneSection from "./timezone-section";
import CompanionAccessSection from "./companion-access-section";
import ChangePassword from "./change-password";
import HelpRequestsSection, { HelpRequestsBadge } from "./help-requests-section";

type EndUserProfile = {
  id: string;
  caregiver_id: string;
  name: string;
  preferred_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  language: string | null;
  other_languages: string[] | null;
  notes: string | null;
  timezone: string;
};

type AboutForm = {
  name: string;
  preferred_name: string;
  date_of_birth: string;
  gender: string;
  language: string;
  other_languages: string;
  notes: string;
};

type DashboardSection = "about" | "help" | "health" | "home" | "photos" | "access" | "medications";

const EMPTY_ABOUT_FORM: AboutForm = {
  name: "",
  preferred_name: "",
  date_of_birth: "",
  gender: "",
  language: "",
  other_languages: "",
  notes: "",
};

const PROFILE_SELECT =
  "id, caregiver_id, name, preferred_name, date_of_birth, gender, language, other_languages, notes, timezone";

function profileToAboutForm(profile: EndUserProfile): AboutForm {
  return {
    name: profile.name || "",
    preferred_name: profile.preferred_name || "",
    date_of_birth: profile.date_of_birth || "",
    gender: profile.gender || "",
    language: profile.language || "",
    other_languages: profile.other_languages?.join(", ") || "",
    notes: profile.notes || "",
  };
}

export default function DashboardClient({ caregiverId, administrator = false, notice = "", caregiverHelp = false }: { caregiverId: string; administrator?: boolean; notice?: string; caregiverHelp?: boolean }) {
  const router = useRouter();
  const supabase = createBrowserSupabaseClient();
  const [profiles, setProfiles] = useState<EndUserProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [section, setSection] = useState<DashboardSection>("about");
  const [aboutForm, setAboutForm] = useState<AboutForm>(EMPTY_ABOUT_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [createForm, setCreateForm] = useState<AboutForm>(EMPTY_ABOUT_FORM);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [logoutError, setLogoutError] = useState("");

  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) || null;

  useEffect(() => {
    let active = true;

    const loadProfiles = async () => {
      setIsLoading(true);
      setError("");

      const { data, error: loadError } = await supabase
        .from("profiles")
        .select(PROFILE_SELECT)
        .eq("caregiver_id", caregiverId)
        .order("created_at", { ascending: true })
        .limit(2);

      if (!active) return;

      if (loadError) {
        setProfileLoadFailed(true);
        setError("Could not load your end-user profiles. Please refresh and try again.");
      } else {
        const ownedProfiles = (data || []) as EndUserProfile[];
        setProfileLoadFailed(false);
        setProfiles(ownedProfiles);
        const initialProfile = ownedProfiles[0] || null;
        setSelectedProfileId(initialProfile?.id || null);
        setAboutForm(initialProfile ? profileToAboutForm(initialProfile) : EMPTY_ABOUT_FORM);
      }

      setIsLoading(false);
    };

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [caregiverId, supabase]);

  const updateCreateField = (field: keyof AboutForm, value: string) => {
    setCreateForm((current) => ({ ...current, [field]: value }));
  };

  const createProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profiles.length >= 2 || isCreatingProfile) return;

    setIsCreatingProfile(true);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      setIsCreatingProfile(false);
      return;
    }

    // Recheck the current owned count before inserting, including rows added
    // elsewhere since the dashboard was loaded.
    const { data: currentProfiles, error: countError } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("caregiver_id", authData.user.id)
      .limit(2);

    if (countError) {
      setError("Could not check your existing profiles. Please try again.");
      setIsCreatingProfile(false);
      return;
    }
    if ((currentProfiles || []).length >= 2) {
      setError("You can create up to two end-user profiles.");
      setProfiles((current) => current.length >= 2 ? current : currentProfiles as EndUserProfile[]);
      setIsCreatingProfile(false);
      return;
    }

    const profileId = crypto.randomUUID();
    const newProfile = {
      id: profileId,
      caregiver_id: authData.user.id,
      name: createForm.name.trim(),
      preferred_name: createForm.preferred_name.trim() || null,
      date_of_birth: createForm.date_of_birth || null,
      gender: createForm.gender.trim() || null,
      language: createForm.language.trim() || null,
      other_languages: createForm.other_languages
        .split(",")
        .map((language) => language.trim())
        .filter(Boolean),
      notes: createForm.notes.trim() || null,
    };

    const { data, error: insertError } = await supabase
      .from("profiles")
      .insert(newProfile)
      .select(PROFILE_SELECT)
      .single();

    if (insertError) {
      setError(insertError.message);
      setIsCreatingProfile(false);
      return;
    }

    const createdProfile = data as EndUserProfile;
    if (createdProfile.caregiver_id !== authData.user.id) {
      setError("The saved profile owner did not match the signed-in caregiver.");
      setIsCreatingProfile(false);
      return;
    }

    setProfiles((current) => [...current, createdProfile].slice(0, 2));
    setSelectedProfileId(createdProfile.id);
    setAboutForm(profileToAboutForm(createdProfile));
    setSaveMessage("");
    setSection("about");
    setCreateForm(EMPTY_ABOUT_FORM);
    setIsCreateFormOpen(false);
    setIsCreatingProfile(false);
  };

  const saveAbout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProfile || isSaving) return;

    setIsSaving(true);
    setError("");
    setSaveMessage("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      setIsSaving(false);
      return;
    }

    const updates = {
      name: aboutForm.name.trim(),
      preferred_name: aboutForm.preferred_name.trim() || null,
      date_of_birth: aboutForm.date_of_birth || null,
      gender: aboutForm.gender.trim() || null,
      language: aboutForm.language.trim() || null,
      other_languages: aboutForm.other_languages
        .split(",")
        .map((language) => language.trim())
        .filter(Boolean),
      notes: aboutForm.notes.trim() || null,
    };

    const { data, error: updateError } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", selectedProfile.id)
      .eq("caregiver_id", authData.user.id)
      .select(PROFILE_SELECT)
      .maybeSingle();

    if (updateError || !data) {
      setError(updateError?.message || "Could not save this profile. Check your access and try again.");
      setIsSaving(false);
      return;
    }

    const savedProfile = data as EndUserProfile;
    setProfiles((current) => current.map((profile) =>
      profile.id === savedProfile.id ? savedProfile : profile,
    ));
    setSaveMessage("Changes saved.");
    setIsSaving(false);
  };

  const logOut = async () => {
    setLogoutError("");
    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setLogoutError(signOutError.message);
      return;
    }

    router.replace("/");
    router.refresh();
  };

  const renderAboutField = (
    field: keyof AboutForm,
    label: string,
    options: { required?: boolean; type?: string; placeholder?: string } = {},
  ) => (
    <label className="flex flex-col gap-1 text-sm font-medium" key={field}>
      {label}{options.required ? "" : <span className="font-normal text-gray-500">(optional)</span>}
      <input
        required={options.required}
        type={options.type || "text"}
        value={aboutForm[field]}
        placeholder={options.placeholder}
        onChange={(event) => setAboutForm((current) => ({ ...current, [field]: event.target.value }))}
        className="rounded-lg border p-3 text-base font-normal"
      />
    </label>
  );

  return (
    <main data-caregiver-id={caregiverId} className="mx-auto w-full max-w-6xl p-6 md:p-8">
      <header className="flex items-center justify-between gap-4 border-b pb-5">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-gray-500">Care Companion</p>
          <h1 className="mt-1 text-2xl font-semibold">People</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">{caregiverHelp && <HelpRequestsBadge onOpen={id => { const person = profiles.find(profile => profile.id === id); if (!person) return; setSelectedProfileId(id); setAboutForm(profileToAboutForm(person)); setIsCreateFormOpen(false); setError(""); setSaveMessage(""); setSection("help"); }} />}{administrator && <Link href="/admin" className="rounded-lg border px-4 py-3 font-semibold">Administration</Link>}
        <button onClick={logOut} type="button" className="rounded-lg border px-4 py-2 text-sm">
          Log out
        </button></div>
      </header>

      {logoutError && <p role="alert" className="mt-4 text-sm text-red-700">Could not log out: {logoutError}</p>}
      {notice && <p role="status" data-admin-notice className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">{notice}</p>}

      <details className="mt-4 rounded-lg border p-4">
        <summary className="cursor-pointer font-semibold">Account settings</summary>
        <ChangePassword />
      </details>

      <div className="mt-6 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section aria-labelledby="people-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="people-heading" className="text-lg font-semibold">People</h2>
            {!isLoading && profiles.length < 2 && !profileLoadFailed && (
              <button
                type="button"
                onClick={() => { setIsCreateFormOpen(true); setError(""); }}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                Add person
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="mt-4"><p role="status" className="text-sm text-gray-600">Loading people…</p><Skeleton variant="list" rows={2} decorative /></div>
          ) : profileLoadFailed ? (
            <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {profiles.map((profile, index) => (
                <button
                  type="button"
                  key={profile.id}
                  onClick={() => {
                    setSelectedProfileId(profile.id);
                    setAboutForm(profileToAboutForm(profile));
                    setSaveMessage("");
                    setIsCreateFormOpen(false);
                    setSection("about");
                    setError("");
                  }}
                  aria-pressed={selectedProfileId === profile.id}
                  className={`w-full rounded-xl border p-4 text-left ${selectedProfileId === profile.id ? "border-black bg-gray-50" : "hover:bg-gray-50"}`}
                >
                  <span className="block text-xs font-medium uppercase tracking-wide text-gray-500">
                    End User {index + 1}
                  </span>
                  <span className="mt-1 block font-semibold">{profile.preferred_name || profile.name}</span>
                  {profile.preferred_name && <span className="mt-1 block text-sm text-gray-600">{profile.name}</span>}
                </button>
              ))}
              {profiles.length === 0 && <p className="text-sm text-gray-600">No end users yet.</p>}
            </div>
          )}

          {profiles.length >= 2 && (
            <p className="mt-3 text-sm text-gray-600">You have reached the limit of two people.</p>
          )}
        </section>

        <section aria-labelledby="manage-heading" className="min-w-0">
          <h2 id="manage-heading" className="text-lg font-semibold">Manage selected person</h2>

          {isCreateFormOpen ? (
            <form onSubmit={createProfile} className="mt-4 rounded-xl border p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold">Create End User {profiles.length + 1}</h3>
                  <p className="mt-1 text-sm text-gray-600">Add basic details. You can update them later.</p>
                </div>
                <button type="button" onClick={() => { setIsCreateFormOpen(false); setError(""); }} className="text-sm text-gray-600">
                  Cancel
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                  Full name
                  <input required value={createForm.name} onChange={(event) => updateCreateField("name", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Preferred name <span className="font-normal text-gray-500">(optional)</span>
                  <input value={createForm.preferred_name} onChange={(event) => updateCreateField("preferred_name", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Date of birth <span className="font-normal text-gray-500">(optional)</span>
                  <input type="date" value={createForm.date_of_birth} onChange={(event) => updateCreateField("date_of_birth", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Gender <span className="font-normal text-gray-500">(optional)</span>
                  <input value={createForm.gender} onChange={(event) => updateCreateField("gender", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Primary language <span className="font-normal text-gray-500">(optional)</span>
                  <input value={createForm.language} onChange={(event) => updateCreateField("language", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                  Other languages <span className="font-normal text-gray-500">(optional, separate with commas)</span>
                  <input value={createForm.other_languages} onChange={(event) => updateCreateField("other_languages", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                  Additional notes <span className="font-normal text-gray-500">(optional)</span>
                  <textarea rows={3} value={createForm.notes} onChange={(event) => updateCreateField("notes", event.target.value)} className="rounded-lg border p-3 text-base font-normal" />
                </label>
              </div>

              {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={isCreatingProfile} className="mt-5 rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">
                {isCreatingProfile ? "Creating…" : "Create person"}
              </button>
            </form>
          ) : selectedProfile ? (
            <>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                <div>
                  <p className="text-sm text-gray-600">Selected person</p>
                  <h3 className="text-xl font-semibold">{selectedProfile.preferred_name || selectedProfile.name}</h3>
                </div>
                <Link
                  href={`/assistant?profileId=${encodeURIComponent(selectedProfile.id)}`}
                  className="rounded-lg bg-black px-4 py-2 text-sm text-white"
                >
                  Open Companion
                </Link>
              </div>

              <nav aria-label="Manage selected person" className="mt-5 flex flex-wrap gap-2 border-b">
                {([
                  ["about", "About"],
                  ["help", "Help requests"],
                  ["health", "Health & Healthcare"],
                  ["medications", "Medications"],
                  ["home", "Home & Services"],
                  ["photos", "Reference Photos"],
                  ["access", "Companion Access"],
                ] as const).filter(([id]) => id !== "help" || caregiverHelp).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => { setSection(id); setError(""); setSaveMessage(""); }}
                    aria-current={section === id ? "page" : undefined}
                    className={`border-b-2 px-3 py-3 text-sm ${section === id ? "border-black font-semibold" : "border-transparent text-gray-600"}`}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              {section === "help" && caregiverHelp ? (
                <HelpRequestsSection key={selectedProfile.id} profileId={selectedProfile.id} personName={selectedProfile.preferred_name || selectedProfile.name || "your person"} />
              ) : section === "medications" ? (
                <MedicationsSection key={`${selectedProfile.id}:${selectedProfile.timezone}`} profileId={selectedProfile.id} timezone={selectedProfile.timezone} />
              ) : section === "about" ? (
                <>
                <form onSubmit={saveAbout} className="mt-5 rounded-xl border p-5">
                  <h3 className="text-base font-semibold">About</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {renderAboutField("name", "Full name", { required: true })}
                    {renderAboutField("preferred_name", "Preferred name")}
                    {renderAboutField("date_of_birth", "Date of birth", { type: "date" })}
                    {renderAboutField("gender", "Gender")}
                    {renderAboutField("language", "Primary language")}
                    {renderAboutField("other_languages", "Other languages", { placeholder: "Separate languages with commas" })}
                    <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                      Additional notes <span className="font-normal text-gray-500">(optional)</span>
                      <textarea
                        rows={4}
                        value={aboutForm.notes}
                        onChange={(event) => setAboutForm((current) => ({ ...current, notes: event.target.value }))}
                        className="rounded-lg border p-3 text-base font-normal"
                      />
                    </label>
                  </div>
                  {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
                  {saveMessage && <p role="status" className="mt-4 text-sm text-green-800">{saveMessage}</p>}
                  <button type="submit" disabled={isSaving} className="mt-5 rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">
                    {isSaving ? "Saving…" : "Save changes"}
                  </button>
                </form>
                <TimezoneSection key={selectedProfile.id} profileId={selectedProfile.id} timezone={selectedProfile.timezone} onSaved={timezone => setProfiles(current => current.map(profile => profile.id === selectedProfile.id ? { ...profile, timezone } : profile))} />
                </>
              ) : section === "health" ? (
                <HealthHealthcareSection
                  caregiverId={caregiverId}
                  profileId={selectedProfile.id}
                />
              ) : section === "home" ? (
                <HomeServicesSection
                  caregiverId={caregiverId}
                  profileId={selectedProfile.id}
                />
              ) : section === "photos" ? (
                <ReferencePhotosSection
                  key={selectedProfile.id}
                  caregiverId={caregiverId}
                  profileId={selectedProfile.id}
                  profileName={selectedProfile.preferred_name || selectedProfile.name}
                  otherProfile={(() => { const other = profiles.find((profile) => profile.id !== selectedProfile.id); return other ? { id: other.id, name: other.preferred_name || other.name } : undefined; })()}
                />
              ) : (
                <CompanionAccessSection
                  key={selectedProfile.id}
                  profileId={selectedProfile.id}
                />
              )}
            </>
          ) : (
            <div className="mt-3 rounded-xl border p-5">
              <h3 className="font-semibold">Set up your first person</h3>
              <p className="mt-2 text-sm text-gray-600">Create an end-user profile to begin managing their information.</p>
              {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
              <button
                type="button"
                onClick={() => { setIsCreateFormOpen(true); setError(""); }}
                className="mt-4 rounded-lg bg-black px-4 py-3 text-white"
              >
                Create first person
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
