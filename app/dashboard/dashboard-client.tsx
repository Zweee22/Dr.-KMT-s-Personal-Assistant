"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type EndUserProfile = {
  id: string;
  caregiver_id: string;
  name: string;
  preferred_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  language: string | null;
  notes: string | null;
};

export default function DashboardClient({ caregiverId }: { caregiverId: string }) {
  const router = useRouter();
  const supabase = createBrowserSupabaseClient();
  const [profiles, setProfiles] = useState<EndUserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [language, setLanguage] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let active = true;

    const loadProfiles = async () => {
      setIsLoading(true);
      setError("");

      const { data, error: loadError } = await supabase
        .from("profiles")
        .select("id, caregiver_id, name, preferred_name, date_of_birth, gender, language, notes")
        .eq("caregiver_id", caregiverId)
        .order("created_at", { ascending: true });

      if (!active) return;

      if (loadError) {
        setProfileLoadFailed(true);
        setError("Could not load your end-user profile. Please refresh and try again.");
      } else {
        setProfileLoadFailed(false);
        setProfiles((data || []) as EndUserProfile[]);
      }

      setIsLoading(false);
    };

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [caregiverId, supabase]);

  const createProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profiles.length > 0 || isSaving) return;

    setIsSaving(true);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      setIsSaving(false);
      return;
    }

    const profileId = crypto.randomUUID();
    const newProfile = {
      id: profileId,
      caregiver_id: authData.user.id,
      name: name.trim(),
      preferred_name: preferredName.trim() || null,
      date_of_birth: dateOfBirth || null,
      gender: gender.trim() || null,
      language: language.trim() || null,
      notes: notes.trim() || null,
    };

    const { data, error: insertError } = await supabase
      .from("profiles")
      .insert(newProfile)
      .select("id, caregiver_id, name, preferred_name, date_of_birth, gender, language, notes")
      .single();

    if (insertError) {
      setError(insertError.message);
      setIsSaving(false);
      return;
    }

    const createdProfile = data as EndUserProfile;
    if (createdProfile.caregiver_id !== authData.user.id) {
      setError("The saved profile owner did not match the signed-in caregiver.");
      setIsSaving(false);
      return;
    }

    setProfiles([createdProfile]);
    setName("");
    setPreferredName("");
    setDateOfBirth("");
    setGender("");
    setLanguage("");
    setNotes("");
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

  return (
    <div
      data-caregiver-id={caregiverId}
      style={{ padding: 30, maxWidth: 700, margin: "0 auto" }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <h1>Caregiver Dashboard</h1>
        <button onClick={logOut} type="button">Log out</button>
      </header>
      {logoutError && <p role="alert">Could not log out: {logoutError}</p>}

      <section style={{ marginTop: 30 }}>
        <h2>👤 End-user profile</h2>

        {isLoading ? (
          <p role="status" style={{ marginTop: 10 }}>Loading profile…</p>
        ) : profileLoadFailed ? (
          <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
        ) : profiles.length > 0 ? (
          <div className="mt-4 flex flex-col gap-3">
            {profiles.map((profile) => (
              <article
                key={profile.id}
                data-profile-id={profile.id}
                data-profile-caregiver-id={profile.caregiver_id}
                className="rounded-xl border p-4"
              >
                <h3 className="text-lg font-semibold">
                  {profile.preferred_name || profile.name}
                </h3>
                {profile.preferred_name && (
                  <p className="mt-1 text-sm text-gray-600">{profile.name}</p>
                )}
                {profile.date_of_birth && (
                  <p className="mt-2 text-sm text-gray-600">
                    Date of birth: {profile.date_of_birth}
                  </p>
                )}
                {profile.gender && (
                  <p className="mt-1 text-sm text-gray-600">Gender: {profile.gender}</p>
                )}
                {profile.language && (
                  <p className="mt-1 text-sm text-gray-600">
                    Language: {profile.language}
                  </p>
                )}
                {profile.notes && <p className="mt-3">{profile.notes}</p>}
                <Link
                  href={`/assistant?profileId=${encodeURIComponent(profile.id)}`}
                  className="mt-4 inline-block rounded-lg bg-black px-4 py-2 text-white"
                >
                  Open Companion
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <form onSubmit={createProfile} className="mt-4 flex flex-col gap-3">
            <p className="text-gray-600">
              Add a few basic details to create this person&apos;s Companion. You can add
              health and personal context later.
            </p>

            <label className="flex flex-col gap-1">
              Name <span className="sr-only">(required)</span>
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="rounded-lg border p-3"
              />
            </label>

            <label className="flex flex-col gap-1">
              Preferred name <span className="text-sm text-gray-500">(optional)</span>
              <input
                value={preferredName}
                onChange={(event) => setPreferredName(event.target.value)}
                className="rounded-lg border p-3"
              />
            </label>

            <label className="flex flex-col gap-1">
              Date of birth <span className="text-sm text-gray-500">(optional)</span>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
                className="rounded-lg border p-3"
              />
            </label>

            <label className="flex flex-col gap-1">
              Gender <span className="text-sm text-gray-500">(optional)</span>
              <input
                value={gender}
                onChange={(event) => setGender(event.target.value)}
                className="rounded-lg border p-3"
              />
            </label>

            <label className="flex flex-col gap-1">
              Language <span className="text-sm text-gray-500">(optional)</span>
              <input
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                placeholder="For example, English"
                className="rounded-lg border p-3"
              />
            </label>

            <label className="flex flex-col gap-1">
              Notes <span className="text-sm text-gray-500">(optional)</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className="rounded-lg border p-3"
                rows={3}
              />
            </label>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={isSaving}
              className="mt-2 rounded-lg bg-black p-3 text-white disabled:opacity-60"
            >
              {isSaving ? "Creating profile…" : "Create Companion profile"}
            </button>
          </form>
        )}

        {error && profiles.length > 0 && (
          <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
        )}
      </section>
    </div>
  );
}
