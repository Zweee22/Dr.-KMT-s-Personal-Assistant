"use client";

import CourseLibrarySection from "./course-library-section";
import SharedLessonsSection from "./shared-lessons-section";
import type { PrivateSharedLesson } from "./private-shares";
import CaregiverHeader from "@/app/ui/caregiver-header";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Notice, PortalPage, TextAreaField, TextField } from "@/app/ui/portal/kit";
import { ArrowLeft, BookGlyph, HeartGlyph, HouseGlyph, ImageGlyph, KeyGlyph, MessageGlyph, PillGlyph, PlusGlyph, TogetherArt, UserGlyph } from "@/app/ui/portal/line-art";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import HealthHealthcareSection from "./health-healthcare-section";
import HomeServicesSection from "./home-services-section";
import ReferencePhotosSection from "./reference-photos-section";
import MedicationsSection from "./medications-section";
import TimezoneSection from "./timezone-section";
import CompanionAccessSection from "./companion-access-section";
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

type DashboardSection = "about" | "help" | "health" | "home" | "photos" | "access" | "medications" | "shared";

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

export default function DashboardClient({ caregiverId, administrator = false, notice = "", caregiverHelp = false, initialLibrary = false, sharedOverview = false, initialProfileId, privateShares = null, voiceEnabled = false }: {
  caregiverId: string; administrator?: boolean; notice?: string; caregiverHelp?: boolean; voiceEnabled?: boolean;
  initialLibrary?: boolean; sharedOverview?: boolean; initialProfileId?: string; privateShares?: PrivateSharedLesson[] | null;
}) {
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

  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) || null;

  useEffect(() => {
    if (initialLibrary || sharedOverview) return;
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
        const initialProfile = ownedProfiles.find(person => person.id === initialProfileId) ?? ownedProfiles[0] ?? null;
        setSelectedProfileId(initialProfile?.id || null);
        setAboutForm(initialProfile ? profileToAboutForm(initialProfile) : EMPTY_ABOUT_FORM);
      }

      setIsLoading(false);
    };

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [caregiverId, supabase, initialProfileId, initialLibrary, sharedOverview]);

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

  const personName = (profile: EndUserProfile) => profile.preferred_name || profile.name;

  const selectPerson = (profile: EndUserProfile) => {
    setSelectedProfileId(profile.id);
    setAboutForm(profileToAboutForm(profile));
    setSaveMessage("");
    setIsCreateFormOpen(false);
    setSection(current => current === "shared" ? current : "about");
    setError("");
  };

  const openHelpFor = (id: string) => {
    const person = profiles.find((profile) => profile.id === id);
    if (!person) return;
    setSelectedProfileId(id);
    setAboutForm(profileToAboutForm(person));
    setIsCreateFormOpen(false);
    setError("");
    setSaveMessage("");
    setSection("help");
  };

  const tabs = ([
    ["about", "About", UserGlyph],
    ["help", "Help requests", MessageGlyph],
    ["health", "Health & Healthcare", HeartGlyph],
    ["medications", "Medications", PillGlyph],
    ["home", "Home & Services", HouseGlyph],
    ["photos", "Reference Photos", ImageGlyph],
    ["access", "Companion Access", KeyGlyph],
    ["shared", "Shared lessons", BookGlyph],
  ] as const).filter(([id]) => id !== "help" || caregiverHelp);

  const aboutFields = (form: AboutForm, set: (field: keyof AboutForm, value: string) => void, notesRows: number, prefix: string) => (
    <div className="pt-form">
      <div className="pt-form-row">
        <TextField id={`${prefix}-name`} label="Full name" required value={form.name} onChange={(value) => set("name", value)} />
        <TextField id={`${prefix}-preferred`} label="Preferred name" optional value={form.preferred_name} onChange={(value) => set("preferred_name", value)} />
      </div>
      <div className="pt-form-row">
        <TextField id={`${prefix}-dob`} label="Date of birth" optional type="date" max={new Date().toISOString().slice(0, 10)} value={form.date_of_birth} onChange={(value) => set("date_of_birth", value)} />
        <TextField id={`${prefix}-gender`} label="Gender" optional value={form.gender} onChange={(value) => set("gender", value)} />
      </div>
      <div className="pt-form-row">
        <TextField id={`${prefix}-language`} label="Primary language" optional value={form.language} onChange={(value) => set("language", value)} />
        <TextField id={`${prefix}-languages`} label="Other languages" optional hint="Separate languages with commas." value={form.other_languages} onChange={(value) => set("other_languages", value)} />
      </div>
      <TextAreaField id={`${prefix}-notes`} label="Additional notes" optional rows={notesRows} value={form.notes} onChange={(value) => set("notes", value)} />
    </div>
  );

  const openCreate = () => { setIsCreateFormOpen(true); setError(""); };
  const sectionBody = selectedProfile && (
    section === "help" && caregiverHelp ? (
      <HelpRequestsSection key={selectedProfile.id} profileId={selectedProfile.id} personName={personName(selectedProfile) || "your person"} />
    ) : section === "shared" ? (
      <SharedLessonsSection profileId={selectedProfile.id} privateShares={privateShares} voiceEnabled={voiceEnabled} />
    ) : section === "medications" ? (
      <MedicationsSection key={`${selectedProfile.id}:${selectedProfile.timezone}`} profileId={selectedProfile.id} timezone={selectedProfile.timezone} />
    ) : section === "about" ? (
      <div className="pt-stack is-loose">
        <form onSubmit={saveAbout} noValidate className="pt-panel pt-form" aria-labelledby="about-title">
          <h2 className="pt-h2" id="about-title">About {personName(selectedProfile)}</h2>
          {aboutFields(aboutForm, (field, value) => setAboutForm((current) => ({ ...current, [field]: value })), 4, "about")}
          {error && <Notice tone="error" title={error} />}
          {saveMessage && <Notice tone="ok" title={saveMessage} />}
          <div className="pt-row"><button type="submit" className="pt-btn is-primary" disabled={isSaving}>{isSaving ? "Saving…" : "Save changes"}</button></div>
        </form>
        <TimezoneSection key={selectedProfile.id} profileId={selectedProfile.id} timezone={selectedProfile.timezone} onSaved={timezone => setProfiles(current => current.map(profile => profile.id === selectedProfile.id ? { ...profile, timezone } : profile))} />
      </div>
    ) : section === "health" ? (
      <HealthHealthcareSection caregiverId={caregiverId} profileId={selectedProfile.id} />
    ) : section === "home" ? (
      <HomeServicesSection caregiverId={caregiverId} profileId={selectedProfile.id} />
    ) : section === "photos" ? (
      <ReferencePhotosSection
        key={selectedProfile.id}
        caregiverId={caregiverId}
        profileId={selectedProfile.id}
        profileName={selectedProfile.preferred_name || selectedProfile.name}
        otherProfile={(() => { const other = profiles.find((profile) => profile.id !== selectedProfile.id); return other ? { id: other.id, name: other.preferred_name || other.name } : undefined; })()}
      />
    ) : (
      <CompanionAccessSection key={selectedProfile.id} profileId={selectedProfile.id} />
    )
  );

  const header = <CaregiverHeader active={initialLibrary ? "explore" : "people"} administrator={administrator} />;
  if (initialLibrary) return <PortalPage header={header}>
    <div className="pt-stack">
      <Link href="/" className="pt-back"><ArrowLeft />Back to Explore</Link>
      <CourseLibrarySection title="Caregiver lesson catalogue" voiceEnabled={voiceEnabled} />
    </div>
  </PortalPage>;
  if (sharedOverview) return <PortalPage header={header}>
    <div className="pt-stack">
      <Link href="/dashboard" className="pt-back"><ArrowLeft />Back to My people</Link>
      <h1 className="pt-h1">Shared courses</h1>
      <SharedLessonsSection privateShares={privateShares} voiceEnabled={voiceEnabled} />
    </div>
  </PortalPage>;

  return <PortalPage header={header}>
    <div className="pt-stack">
      <div className="pt-stack is-tight">
        <h1 className="pt-h1">My people</h1>
        <p className="pt-lede">The people you care for, their information, and how they use Care Companion.</p>
      </div>
      <div className="pt-row">
        {caregiverHelp && <HelpRequestsBadge onOpen={openHelpFor} />}
        <Link href="/dashboard?view=shared" className="pt-btn is-ghost"><BookGlyph />Shared courses</Link>
      </div>
    </div>
    {notice && <Notice title={notice} />}

    {isLoading ? <div className="pt-people" aria-busy="true">
      <p className="pt-sr" role="status">Loading people…</p>
      <div className="pt-skel is-person" /><div className="pt-skel is-person" />
    </div> : profileLoadFailed ? <Notice tone="error" title={error} />
      : profiles.length > 0 && <section className="pt-stack is-tight" aria-label="Your people">
        <div className="pt-people">
          {profiles.map((profile) => <button key={profile.id} type="button" className="pt-person"
            aria-pressed={!isCreateFormOpen && profile.id === selectedProfileId} onClick={() => selectPerson(profile)}>
            <span className="pt-avatar"><UserGlyph /></span>
            <span className="pt-stack is-tight"><span className="pt-h3">{personName(profile)}</span>
              <span className="pt-meta">{[profile.language, profile.preferred_name && profile.name !== profile.preferred_name ? profile.name : ""].filter(Boolean).join(" · ") || "Person you care for"}</span></span>
          </button>)}
          {profiles.length < 2 && <button type="button" className="pt-person is-add" aria-pressed={isCreateFormOpen} onClick={openCreate}>
            <span className="pt-avatar"><PlusGlyph /></span>Add person
          </button>}
        </div>
        {profiles.length >= 2 && <p className="pt-meta">You have reached the limit of two people.</p>}
      </section>}

    {isCreateFormOpen ? (
      <form onSubmit={createProfile} noValidate className="pt-panel pt-form" aria-labelledby="create-title">
        <div className="pt-make">
          <TogetherArt />
          <div className="pt-stack is-tight">
            <h2 className="pt-h2" id="create-title">Add person {profiles.length + 1}</h2>
            <p className="pt-text">Add basic details. You can update them later.</p>
          </div>
        </div>
        {aboutFields(createForm, updateCreateField, 3, "create")}
        {error && <Notice tone="error" title={error} />}
        <div className="pt-row">
          <button type="submit" className="pt-btn is-primary" disabled={isCreatingProfile}>{isCreatingProfile ? "Creating…" : "Create person"}</button>
          <button type="button" className="pt-btn is-ghost" onClick={() => { setIsCreateFormOpen(false); setError(""); }}>Cancel</button>
        </div>
      </form>
    ) : selectedProfile ? (
      <div className="pt-dash">
        <nav className="pt-sections" aria-label={`Sections for ${personName(selectedProfile)}`}>
          {tabs.map(([id, label, Glyph]) => <button key={id} type="button" aria-current={section === id ? "true" : undefined}
            onClick={() => { setSection(id as DashboardSection); setError(""); setSaveMessage(""); }}><Glyph />{label}</button>)}
        </nav>
        <div key={`${selectedProfile.id}:${section}`} className="pt-stack is-loose pt-section-body">{sectionBody}</div>
      </div>
    ) : !isLoading && !profileLoadFailed ? (
      <div className="pt-stack">
        {error && <Notice tone="error" title={error} />}
        <div className="pt-empty">
          <TogetherArt />
          <h2 className="pt-h2">Set up your first person</h2>
          <p className="pt-lede">Add the person you care for to manage their information and connect their Care Companion.</p>
          <div className="pt-row"><button type="button" className="pt-btn is-primary" onClick={openCreate}><PlusGlyph />Create first person</button></div>
        </div>
      </div>
    ) : null}
  </PortalPage>;
}
