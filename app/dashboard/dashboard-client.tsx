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
import CompanionLogo from "@/app/companion-logo";
import Icon from "@/app/ui/icons";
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
    <label className="cc-label" key={field}>
      <span>{label}{options.required ? "" : <span className="cc-optional"> (optional)</span>}</span>
      <input
        required={options.required}
        type={options.type || "text"}
        value={aboutForm[field]}
        placeholder={options.placeholder}
        onChange={(event) => setAboutForm((current) => ({ ...current, [field]: event.target.value }))}
        className="cc-field"
      />
    </label>
  );

  const createField = (field: keyof AboutForm, label: string, options: { required?: boolean; type?: string; wide?: boolean; hint?: string } = {}) => (
    <label className={`cc-label${options.wide ? " sm:col-span-2" : ""}`}>
      <span>{label}{options.required ? "" : <span className="cc-optional"> ({options.hint ? `optional, ${options.hint}` : "optional"})</span>}</span>
      <input required={options.required} type={options.type || "text"} value={createForm[field]} onChange={(event) => updateCreateField(field, event.target.value)} className="cc-field" />
    </label>
  );

  const initial = (profile: EndUserProfile) => (profile.preferred_name || profile.name || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <main data-caregiver-id={caregiverId} className="cc-dash">
      <header className="cc-appbar">
        <div className="cc-appbar-inner">
          <p className="cc-brand"><CompanionLogo /> <span>Care Companion <span className="cc-appbar-role">Caregiver</span></span></p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {caregiverHelp && <HelpRequestsBadge onOpen={id => { const person = profiles.find(profile => profile.id === id); if (!person) return; setSelectedProfileId(id); setAboutForm(profileToAboutForm(person)); setIsCreateFormOpen(false); setError(""); setSaveMessage(""); setSection("help"); }} />}
            {administrator && <Link href="/admin" className="cc-btn"><Icon name="dashboard" size={20} />Administration</Link>}
            <button onClick={logOut} type="button" className="cc-btn cc-btn-ghost">
              <Icon name="logOut" size={20} />Log out
            </button>
          </div>
        </div>
      </header>

      <div className="cc-dash-body cc-page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="cc-eyebrow">Caregiver dashboard</p>
            <h1 className="cc-title mt-1 text-3xl">People</h1>
          </div>
        </div>

        {logoutError && <p role="alert" className="cc-alert cc-alert-danger mt-4">Could not log out: {logoutError}</p>}
        {notice && <p role="status" data-admin-notice className="cc-alert cc-alert-warn mt-4">{notice}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6">
            <section aria-labelledby="people-heading" className="cc-card">
              <div className="flex items-center justify-between gap-2">
                <h2 id="people-heading" className="cc-subtitle">Your people</h2>
                {!isLoading && !profileLoadFailed && <span className="cc-pill">{profiles.length} of 2</span>}
              </div>

              {isLoading ? (
                <div className="mt-4"><p role="status" className="cc-help">Loading people…</p><Skeleton variant="list" rows={2} decorative /></div>
              ) : profileLoadFailed ? (
                <p role="alert" className="cc-alert cc-alert-danger mt-4">{error}</p>
              ) : (
                <div className="cc-stagger mt-4 flex flex-col gap-3">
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
                      className="cc-person"
                    >
                      <span className="cc-avatar" aria-hidden="true">{initial(profile)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-muted">End User {index + 1}</span>
                        <span className="block truncate text-lg font-bold">{profile.preferred_name || profile.name}</span>
                        {profile.preferred_name && <span className="block truncate text-sm text-muted">{profile.name}</span>}
                      </span>
                      <Icon name="chevronRight" size={20} className="cc-person-chevron" />
                    </button>
                  ))}
                  {profiles.length === 0 && <p className="cc-help">No end users yet.</p>}
                  {profiles.length < 2 && (
                    <button
                      type="button"
                      onClick={() => { setIsCreateFormOpen(true); setError(""); }}
                      className="cc-person cc-person-add"
                    >
                      <span className="cc-avatar" aria-hidden="true"><Icon name="plus" size={20} /></span>
                      <span className="flex-1 font-bold">Add person</span>
                    </button>
                  )}
                </div>
              )}

              {profiles.length >= 2 && (
                <p className="cc-help mt-3">You have reached the limit of two people.</p>
              )}
            </section>

            <details className="cc-card cc-disclosure-card">
              <summary><Icon name="key" size={20} />Account settings</summary>
              <ChangePassword />
            </details>
          </div>

          <section aria-labelledby="manage-heading" className="min-w-0">
            <h2 id="manage-heading" className="ui-sr-only">Manage selected person</h2>

            {isCreateFormOpen ? (
              <form onSubmit={createProfile} className="cc-card cc-page">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="cc-eyebrow">New profile</p>
                    <h3 className="cc-title mt-1">Create End User {profiles.length + 1}</h3>
                    <p className="cc-help mt-1">Add basic details. You can update them later.</p>
                  </div>
                  <button type="button" onClick={() => { setIsCreateFormOpen(false); setError(""); }} className="cc-btn cc-btn-ghost">
                    Cancel
                  </button>
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {createField("name", "Full name", { required: true, wide: true })}
                  {createField("preferred_name", "Preferred name")}
                  {createField("date_of_birth", "Date of birth", { type: "date" })}
                  {createField("gender", "Gender")}
                  {createField("language", "Primary language")}
                  {createField("other_languages", "Other languages", { wide: true, hint: "separate with commas" })}
                  <label className="cc-label sm:col-span-2">
                    <span>Additional notes <span className="cc-optional">(optional)</span></span>
                    <textarea rows={3} value={createForm.notes} onChange={(event) => updateCreateField("notes", event.target.value)} className="cc-field" />
                  </label>
                </div>

                {error && <p role="alert" className="cc-alert cc-alert-danger mt-5">{error}</p>}
                <button type="submit" disabled={isCreatingProfile} className="cc-btn cc-btn-primary mt-6">
                  {isCreatingProfile ? "Creating…" : "Create person"}
                </button>
              </form>
            ) : selectedProfile ? (
              <>
                <div className="cc-card cc-person-hero">
                  <span className="cc-avatar cc-avatar-lg" aria-hidden="true">{initial(selectedProfile)}</span>
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <p className="cc-eyebrow">Selected person</p>
                    <h3 className="cc-title mt-1 truncate">{selectedProfile.preferred_name || selectedProfile.name}</h3>
                  </div>
                  <Link
                    href={`/assistant?profileId=${encodeURIComponent(selectedProfile.id)}`}
                    className="cc-btn cc-btn-primary w-full sm:w-auto"
                  >
                    <Icon name="message" size={20} />Open Companion
                  </Link>
                </div>

                <nav aria-label="Manage selected person" className="cc-tabs mt-5">
                  {([
                    ["about", "About", "user"],
                    ["help", "Help requests", "message"],
                    ["health", "Health & Healthcare", "heart"],
                    ["medications", "Medications", "pill"],
                    ["home", "Home & Services", "home"],
                    ["photos", "Reference Photos", "image"],
                    ["access", "Companion Access", "key"],
                  ] as const).filter(([id]) => id !== "help" || caregiverHelp).map(([id, label, icon]) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => { setSection(id); setError(""); setSaveMessage(""); }}
                      aria-current={section === id ? "page" : undefined}
                    >
                      <Icon name={icon} size={20} />{label}
                    </button>
                  ))}
                </nav>

                <div key={`${selectedProfile.id}:${section}`} className="cc-section">
                {section === "help" && caregiverHelp ? (
                  <HelpRequestsSection key={selectedProfile.id} profileId={selectedProfile.id} personName={selectedProfile.preferred_name || selectedProfile.name || "your person"} />
                ) : section === "medications" ? (
                  <MedicationsSection key={`${selectedProfile.id}:${selectedProfile.timezone}`} profileId={selectedProfile.id} timezone={selectedProfile.timezone} />
                ) : section === "about" ? (
                  <>
                  <form onSubmit={saveAbout} className="mt-5 cc-card">
                    <h3 className="cc-subtitle">About</h3>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      {renderAboutField("name", "Full name", { required: true })}
                      {renderAboutField("preferred_name", "Preferred name")}
                      {renderAboutField("date_of_birth", "Date of birth", { type: "date" })}
                      {renderAboutField("gender", "Gender")}
                      {renderAboutField("language", "Primary language")}
                      {renderAboutField("other_languages", "Other languages", { placeholder: "Separate languages with commas" })}
                      <label className="cc-label sm:col-span-2">
                        <span>Additional notes <span className="cc-optional">(optional)</span></span>
                        <textarea
                          rows={4}
                          value={aboutForm.notes}
                          onChange={(event) => setAboutForm((current) => ({ ...current, notes: event.target.value }))}
                          className="cc-field"
                        />
                      </label>
                    </div>
                    {error && <p role="alert" className="cc-alert cc-alert-danger mt-5">{error}</p>}
                    {saveMessage && <p role="status" className="cc-alert cc-alert-ok mt-5">{saveMessage}</p>}
                    <button type="submit" disabled={isSaving} className="cc-btn cc-btn-primary mt-6">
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
                </div>
              </>
            ) : (
              <div className="cc-card flex flex-col items-center py-10 text-center">
                <span className="cc-avatar cc-avatar-lg" aria-hidden="true"><Icon name="users" /></span>
                <h3 className="cc-title mt-4">Set up your first person</h3>
                <p className="cc-help mt-2 max-w-sm">Create an end-user profile to begin managing their information.</p>
                {error && <p role="alert" className="cc-alert cc-alert-danger mt-4">{error}</p>}
                <button
                  type="button"
                  onClick={() => { setIsCreateFormOpen(true); setError(""); }}
                  className="cc-btn cc-btn-primary mt-6"
                >
                  <Icon name="plus" size={20} />Create first person
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
