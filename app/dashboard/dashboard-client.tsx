"use client";

import CourseLibrarySection from "./course-library-section";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Heart, House, Image as ImageIcon, Key, LayoutDashboard, LogOut, MessageSquare, Pill, Plus, Settings, User, Users } from "lucide-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { DateInput } from "@astryxdesign/core/DateInput";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import HealthHealthcareSection from "./health-healthcare-section";
import HomeServicesSection from "./home-services-section";
import ReferencePhotosSection from "./reference-photos-section";
import MedicationsSection from "./medications-section";
import TimezoneSection from "./timezone-section";
import CompanionAccessSection from "./companion-access-section";
import ChangePassword from "./change-password";
import CompanionLogo from "@/app/companion-logo";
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

export default function DashboardClient({ caregiverId, administrator = false, notice = "", caregiverHelp = false, initialLibrary = false }: { caregiverId: string; administrator?: boolean; notice?: string; caregiverHelp?: boolean; initialLibrary?: boolean }) {
  const router = useRouter();
  const supabase = createBrowserSupabaseClient();
  const [profiles, setProfiles] = useState<EndUserProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(initialLibrary);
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
  const [isAccountOpen, setIsAccountOpen] = useState(false);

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

  const personName = (profile: EndUserProfile) => profile.preferred_name || profile.name;

  const selectPerson = (profile: EndUserProfile) => {
    setSelectedProfileId(profile.id);
    setAboutForm(profileToAboutForm(profile));
    setSaveMessage("");
    setIsCreateFormOpen(false);
    setSection("about");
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
    ["about", "About", User],
    ["help", "Help requests", MessageSquare],
    ["health", "Health & Healthcare", Heart],
    ["medications", "Medications", Pill],
    ["home", "Home & Services", House],
    ["photos", "Reference Photos", ImageIcon],
    ["access", "Companion Access", Key],
  ] as const).filter(([id]) => id !== "help" || caregiverHelp);

  const aboutFields = (form: AboutForm, set: (field: keyof AboutForm, value: string) => void, notesRows: number) => (
    <FormLayout>
      <TextInput label="Full name" isRequired value={form.name} onChange={(value) => set("name", value)} />
      <TextInput label="Preferred name" isOptional value={form.preferred_name} onChange={(value) => set("preferred_name", value)} />
      <DateInput label="Date of birth" isOptional hasClear max={new Date().toISOString().slice(0, 10) as ISODateString} value={(form.date_of_birth || undefined) as ISODateString | undefined} onChange={(value) => set("date_of_birth", value ?? "")} />
      <TextInput label="Gender" isOptional value={form.gender} onChange={(value) => set("gender", value)} />
      <TextInput label="Primary language" isOptional value={form.language} onChange={(value) => set("language", value)} />
      <TextInput label="Other languages" isOptional description="Separate languages with commas." value={form.other_languages} onChange={(value) => set("other_languages", value)} />
      <TextArea label="Additional notes" isOptional rows={notesRows} value={form.notes} onChange={(value) => set("notes", value)} />
    </FormLayout>
  );

  return (
    <AppShell
      height="fill"
      topNav={
        <TopNav
          label="Caregiver navigation"
          heading={<TopNavHeading heading="Care Companion" subheading="Caregiver" logo={<Icon icon={CompanionLogo} size="lg" />} />}
          startContent={<Button href="/" variant="ghost" label="Course Library" />}
          endContent={
            <DropdownMenu
              button={{ label: "Account", variant: "ghost", icon: <Icon icon={User} />, isIconOnly: true }}
              hasChevron={false}
              placement="below"
              alignment="end"
              items={[
                { label: "Account settings", icon: Settings, onClick: () => setIsAccountOpen(true) },
                ...(administrator ? [{ label: "Administration", icon: LayoutDashboard, href: "/admin" }] : []),
                { label: "Log out", icon: LogOut, onClick: () => void logOut() },
              ]}
            />
          }
        />
      }
    >
      <Layout
        contentWidth={960}
        padding={4}
        content={
          <LayoutContent padding={2}>
            {showLibrary ? <VStack gap={5}>
              <HStack><Button variant="ghost" label="Back to People" onClick={() => { if (initialLibrary) router.replace("/dashboard"); else setShowLibrary(false); }} /></HStack>
              <CourseLibrarySection />
            </VStack> : <VStack gap={5}>
              <HStack gap={3} vAlign="center" wrap="wrap" justify="between">
                <Heading level={1}>People</Heading>
                <HStack gap={3} wrap="wrap">
                  {caregiverHelp && <HelpRequestsBadge onOpen={openHelpFor} />}
                  <Button variant="ghost" label="Preview and share lessons" icon={<Icon icon={BookOpen} />} onClick={() => setShowLibrary(true)} />
                </HStack>
              </HStack>

              {logoutError && <Banner role="alert" status="error" title={`Could not log out: ${logoutError}`} collapsible={false} />}
              {notice && <Banner role="status" status="warning" title={notice} collapsible={false} />}

              {isLoading ? (
                <VStack gap={2}>
                  <Text role="status" color="secondary">Loading people…</Text>
                  <Skeleton height={52} />
                </VStack>
              ) : profileLoadFailed ? (
                <Banner role="alert" status="error" title={error} collapsible={false} />
              ) : (
                <VStack gap={2}>
                  <HStack gap={3} vAlign="center" wrap="wrap">
                    {profiles.length > 0 && (
                      <SegmentedControl label="Your people" size="lg" value={isCreateFormOpen ? "" : (selectedProfileId ?? "")} onChange={(id) => { const person = profiles.find((profile) => profile.id === id); if (person) selectPerson(person); }}>
                        {profiles.map((profile) => <SegmentedControlItem key={profile.id} value={profile.id} label={personName(profile)} icon={<Icon icon={User} />} />)}
                      </SegmentedControl>
                    )}
                    {profiles.length < 2 && (
                      <Button label="Add person" size="lg" icon={<Icon icon={Plus} />} onClick={() => { setIsCreateFormOpen(true); setError(""); }} />
                    )}
                  </HStack>
                  {profiles.length >= 2 && <Text type="supporting" color="secondary">You have reached the limit of two people.</Text>}
                </VStack>
              )}

              {isCreateFormOpen ? (
                <Card padding={6}>
                  <form onSubmit={createProfile} noValidate>
                    <VStack gap={5} maxWidth={640}>
                      <VStack gap={1}>
                        <Heading level={2}>Create End User {profiles.length + 1}</Heading>
                        <Text color="secondary">Add basic details. You can update them later.</Text>
                      </VStack>
                      {aboutFields(createForm, updateCreateField, 3)}
                      {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
                      <HStack gap={2}>
                        <Button type="submit" variant="primary" isLoading={isCreatingProfile} label="Create person" />
                        <Button label="Cancel" onClick={() => { setIsCreateFormOpen(false); setError(""); }} />
                      </HStack>
                    </VStack>
                  </form>
                </Card>
              ) : selectedProfile ? (
                <VStack gap={4}>
                  <TabList value={section} onChange={(id) => { setSection(id as DashboardSection); setError(""); setSaveMessage(""); }} hasDivider>
                    {tabs.map(([id, label, glyph]) => <Tab key={id} value={id} label={label} icon={<Icon icon={glyph} />} />)}
                  </TabList>

                  <VStack key={`${selectedProfile.id}:${section}`}>
                  {section === "help" && caregiverHelp ? (
                    <HelpRequestsSection key={selectedProfile.id} profileId={selectedProfile.id} personName={personName(selectedProfile) || "your person"} />
                  ) : section === "medications" ? (
                    <MedicationsSection key={`${selectedProfile.id}:${selectedProfile.timezone}`} profileId={selectedProfile.id} timezone={selectedProfile.timezone} />
                  ) : section === "about" ? (
                    <VStack gap={5}>
                      <Card padding={6}>
                        <form onSubmit={saveAbout} noValidate>
                          <VStack gap={5} maxWidth={640}>
                            <Heading level={3} accessibilityLevel={2}>About</Heading>
                            {aboutFields(aboutForm, (field, value) => setAboutForm((current) => ({ ...current, [field]: value })), 4)}
                            {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
                            {saveMessage && <Banner role="status" status="success" title={saveMessage} collapsible={false} />}
                            <HStack><Button type="submit" variant="primary" isLoading={isSaving} label="Save changes" /></HStack>
                          </VStack>
                        </form>
                      </Card>
                      <TimezoneSection key={selectedProfile.id} profileId={selectedProfile.id} timezone={selectedProfile.timezone} onSaved={timezone => setProfiles(current => current.map(profile => profile.id === selectedProfile.id ? { ...profile, timezone } : profile))} />
                    </VStack>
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
                  </VStack>
                </VStack>
              ) : !isLoading && !profileLoadFailed ? (
                <VStack gap={3}>
                  {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
                  <EmptyState
                    icon={<Icon icon={Users} size="lg" />}
                    title="Set up your first person"
                    description="Create an end-user profile to begin managing their information."
                    actions={<Button variant="primary" label="Create first person" icon={<Icon icon={Plus} />} onClick={() => { setIsCreateFormOpen(true); setError(""); }} />}
                  />
                </VStack>
              ) : null}
            </VStack>}
          </LayoutContent>
        }
      />

      <Dialog isOpen={isAccountOpen} onOpenChange={setIsAccountOpen} width={480} purpose="form">
        <DialogHeader title="Account settings" subtitle="Change your caregiver password" onOpenChange={setIsAccountOpen} />
        <ChangePassword />
      </Dialog>
    </AppShell>
  );
}
