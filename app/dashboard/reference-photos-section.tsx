"use client";
import { EmptyState, Skeleton } from "@/app/ui/states/state-views";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import LessonPhotosSwitch from "./lesson-photos-switch";
import { prepareReferencePhotoUpload } from "@/lib/companion-image-client";
import { linkPhoto, refreshCopy, removeCopy, setLessonsForGroup, tidyGroup, type PhotoClient, type PhotoCopy, type ShareResult } from "@/lib/reference-photo-sharing";

const BUCKET = "care-companion-reference-photos";
const MAX_PHOTOS = 10;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_SECONDS = 30 * 60;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

type ReferencePhoto = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  location: string | null;
  storage_path: string;
  created_at: string;
  use_in_lessons: boolean;
  share_group: string | null;
  /** The other person's linked copy, when this photo is shared (Migration H). */
  sharedCopy: PhotoCopy | null;
  previewUrl: string | null;
};

type PhotoForm = {
  name: string;
  description: string;
  location: string;
  useInLessons: boolean;
  shareWithOther: boolean;
};

const EMPTY_FORM: PhotoForm = { name: "", description: "", location: "", useInLessons: true, shareWithOther: false };
const PHOTO_SELECT = "id, user_id, name, description, location, storage_path, created_at, use_in_lessons, share_group";

function validateImage(file: File): string | null {
  if (!ACCEPTED_TYPES.has(file.type)) return "Choose a JPEG, PNG, or WebP image.";
  if (file.size > MAX_FILE_BYTES) return "The image must be 5 MB or smaller.";
  return null;
}

function fileExtension(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  return "webp";
}

function newStoragePath(profileId: string, file: File) {
  return `${profileId}/${crypto.randomUUID()}.${fileExtension(file.type)}`;
}

function shareProblem(result: ShareResult, name: string) {
  if (result.ok) return "";
  if (result.reason === "limit") return `${name} already has the maximum of 10 reference photos, so this photo could not be shared.`;
  if (result.reason === "cleanup") return `Sharing with ${name} failed and an unfinished copy may remain. Please refresh and check ${name}'s photos.`;
  return `This photo could not be shared with ${name}. Please try again.`;
}

function optional(value: string) {
  return value.trim() || null;
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
}) {
  const controlClass = "w-full rounded-lg border p-3 text-base font-normal";
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}{required ? "" : <span className="font-normal text-gray-500">(optional)</span>}
      {multiline ? (
        <textarea rows={3} value={value} onChange={(event) => onChange(event.target.value)} className={controlClass} />
      ) : (
        <input required={required} value={value} onChange={(event) => onChange(event.target.value)} className={controlClass} />
      )}
    </label>
  );
}

export default function ReferencePhotosSection({
  caregiverId,
  profileId,
  profileName = "this person",
  otherProfile,
}: {
  caregiverId: string;
  profileId: string;
  profileName?: string;
  /** The caregiver's other person, if any — enables sharing a photo with both. */
  otherProfile?: { id: string; name: string };
}) {
  const supabase = createBrowserSupabaseClient();
  const otherProfileId = otherProfile?.id;
  const [photos, setPhotos] = useState<ReferencePhoto[]>([]);
  const [form, setForm] = useState<PhotoForm>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [busyPhotoId, setBusyPhotoId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<ReferencePhoto | null>(null);

  const verifyOwnership = useCallback(async () => {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== caregiverId) {
      setError("Your caregiver session has expired. Please log in again.");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", profileId)
      .eq("caregiver_id", authData.user.id)
      .maybeSingle();
    if (profileError || !profile) {
      setError("This person could not be verified for your caregiver account.");
      return false;
    }
    return true;
  }, [caregiverId, profileId, supabase]);

  const fetchPhotos = useCallback(async () => {
    const { data, error: listError } = await supabase
      .from("reference_photos")
      .select(PHOTO_SELECT)
      .eq("user_id", profileId)
      .order("created_at", { ascending: true });
    if (listError) return { rows: null, displayWarning: false };

    const rows = (data || []) as Omit<ReferencePhoto, "previewUrl" | "sharedCopy">[];
    const groups = [...new Set(rows.map((photo) => photo.share_group).filter((group): group is string => !!group))];
    let copies: PhotoCopy[] = [];
    if (otherProfileId && groups.length) {
      const { data: found, error: copiesError } = await supabase
        .from("reference_photos")
        .select("id, user_id, storage_path, share_group")
        .eq("user_id", otherProfileId)
        .in("share_group", groups);
      if (copiesError) return { rows: null, displayWarning: false };
      copies = (found || []) as PhotoCopy[];
    }
    let displayWarning = false;
    // One request for all preview links (was one per photo); links last long enough to be reused.
    const paths = rows.map((row) => row.storage_path);
    const { data: signedList, error: signedError } = paths.length
      ? await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS)
      : { data: [], error: null };
    const signedByPath = new Map((signedList ?? []).filter((item) => !item.error && item.signedUrl).map((item) => [item.path, item.signedUrl]));
    const withUrls = rows.map((row): ReferencePhoto => {
      const previewUrl = signedError ? null : signedByPath.get(row.storage_path) ?? null;
      if (!previewUrl) displayWarning = true;
      return { ...row, sharedCopy: copies.find((copy) => !!row.share_group && copy.share_group === row.share_group) ?? null, previewUrl };
    });
    return { rows: withUrls, displayWarning };
  }, [otherProfileId, profileId, supabase]);

  const refreshPhotos = useCallback(async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    setError("");
    if (!(await verifyOwnership())) {
      if (showLoading) setIsLoading(false);
      return false;
    }
    const result = await fetchPhotos();
    if (!result.rows) {
      setError("Could not load reference photos. Please try again.");
      if (showLoading) setIsLoading(false);
      return false;
    }
    setPhotos(result.rows);
    if (result.displayWarning) setError("Some photos could not be displayed. Please refresh and try again.");
    if (showLoading) setIsLoading(false);
    return true;
  }, [fetchPhotos, verifyOwnership]);

  useEffect(() => {
    let active = true;
    const loadPhotos = async () => {
      if (!(await verifyOwnership())) {
        if (active) setIsLoading(false);
        return;
      }
      const result = await fetchPhotos();
      if (!active) return;
      if (!result.rows) {
        setError("Could not load reference photos. Please try again.");
      } else {
        setPhotos(result.rows);
        if (result.displayWarning) setError("Some photos could not be displayed. Please refresh and try again.");
      }
      setIsLoading(false);
    };
    void loadPhotos();
    return () => { active = false; };
  }, [fetchPhotos, profileId, verifyOwnership]);

  const onAddFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    setError(file ? validateImage(file) || "" : "");
    setNotice("");
  };

  const uploadImage = async (path: string, file: File) => supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "60" });

  const addPhoto = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFile || isSaving || photos.length >= MAX_PHOTOS) return;
    const fileError = validateImage(selectedFile);
    if (fileError) { setError(fileError); return; }
    setIsSaving(true);
    // Shrink large phone photos before upload (falls back to the original on any problem).
    const uploadFile = await prepareReferencePhotoUpload(selectedFile);
    setError("");
    setNotice("");

    if (!(await verifyOwnership())) { setIsSaving(false); return; }

    const { count, error: countError } = await supabase
      .from("reference_photos")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profileId);
    if (countError) {
      setError("Could not check the photo limit. Please try again.");
      setIsSaving(false);
      return;
    }
    if ((count ?? 0) >= MAX_PHOTOS) {
      setError("This person already has the maximum of 10 reference photos.");
      setIsSaving(false);
      await refreshPhotos();
      return;
    }

    const path = newStoragePath(profileId, uploadFile);
    const { data: photo, error: insertError } = await supabase
      .from("reference_photos")
      .insert({
        user_id: profileId,
        name: form.name.trim(),
        description: optional(form.description),
        location: optional(form.location),
        storage_path: path,
        use_in_lessons: form.useInLessons,
      })
      .select("id")
      .single();

    if (insertError || !photo) {
      setError(insertError?.message.includes("at most 10")
        ? "This person already has the maximum of 10 reference photos."
        : "Could not add this photo. Please check your access and try again.");
      setIsSaving(false);
      await refreshPhotos();
      return;
    }

    const { error: uploadError } = await uploadImage(path, uploadFile);
    if (uploadError) {
      const { error: objectCleanupError } = await supabase.storage.from(BUCKET).remove([path]);
      if (objectCleanupError) {
        setError("The upload failed and its incomplete file could not be removed. Its photo entry was kept so cleanup can be retried.");
        await refreshPhotos();
      } else {
        const { data: deleted, error: metadataCleanupError } = await supabase
          .from("reference_photos")
          .delete()
          .eq("id", photo.id)
          .eq("user_id", profileId)
          .select("id")
          .maybeSingle();
        if (metadataCleanupError || !deleted) {
          setError("The upload failed and its photo entry could not be removed. Please refresh and retry cleanup.");
          await refreshPhotos();
        } else {
          setError("The image could not be uploaded. The temporary photo entry was removed.");
        }
      }
      setIsSaving(false);
      return;
    }

    let shareMessage = "";
    if (form.shareWithOther && otherProfile) {
      const shared = await linkPhoto(supabase as unknown as PhotoClient, {
        id: photo.id, user_id: profileId, name: form.name.trim(), description: optional(form.description), location: optional(form.location),
        storage_path: path, use_in_lessons: form.useInLessons, share_group: null,
      }, otherProfile.id);
      shareMessage = shared.ok ? ` It is also shown for ${otherProfile.name}.` : "";
      if (!shared.ok) setError(shareProblem(shared, otherProfile.name));
    }
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setIsAdding(false);
    setNotice(`Photo added.${shareMessage}`);
    await refreshPhotos();
    setIsSaving(false);
  };

  const removePhoto = async (photo: ReferencePhoto) => {
    if (busyPhotoId) return;
    if (!window.confirm(photo.sharedCopy && otherProfile
      ? `Remove “${photo.name}” for ${profileName}? ${otherProfile.name} keeps their copy.`
      : `Remove “${photo.name}” and its image?`)) return;
    setBusyPhotoId(photo.id);
    setError("");
    setNotice("");
    if (!(await verifyOwnership())) { setBusyPhotoId(null); return; }

    const { error: storageError } = await supabase.storage.from(BUCKET).remove([photo.storage_path]);
    if (storageError) {
      setError("The image could not be removed from secure storage. Its photo entry was left unchanged.");
      setBusyPhotoId(null);
      return;
    }

    const { data: deleted, error: metadataError } = await supabase
      .from("reference_photos")
      .delete()
      .eq("id", photo.id)
      .eq("user_id", profileId)
      .select("id")
      .maybeSingle();
    if (metadataError || !deleted) {
      setError("The image was removed, but its photo entry could not be removed. Refresh and retry cleanup.");
      setBusyPhotoId(null);
      await refreshPhotos();
      return;
    }

    await tidyGroup(supabase as unknown as PhotoClient, photo.share_group);
    setNotice("Photo removed.");
    await refreshPhotos();
    setBusyPhotoId(null);
  };

  const replacePhoto = async (photo: ReferencePhoto, chosenFile: File) => {
    const fileError = validateImage(chosenFile);
    if (fileError) { setError(fileError); return; }
    const file = await prepareReferencePhotoUpload(chosenFile);
    if (busyPhotoId) return;
    setBusyPhotoId(photo.id);
    setError("");
    setNotice("");
    if (!(await verifyOwnership())) { setBusyPhotoId(null); return; }

    const oldPath = photo.storage_path;
    const replacementPath = newStoragePath(profileId, file);
    const { data: updated, error: updateError } = await supabase
      .from("reference_photos")
      .update({ storage_path: replacementPath })
      .eq("id", photo.id)
      .eq("user_id", profileId)
      .select("id")
      .maybeSingle();
    if (updateError || !updated) {
      // A network error can arrive after Postgres applied the update. Read the
      // row back and restore its old path when necessary before stopping.
      const { data: current } = await supabase
        .from("reference_photos")
        .select("storage_path")
        .eq("id", photo.id)
        .eq("user_id", profileId)
        .maybeSingle();
      let restored = current?.storage_path === oldPath;
      if (current?.storage_path === replacementPath) {
        const { data: rollback } = await supabase
          .from("reference_photos")
          .update({ storage_path: oldPath })
          .eq("id", photo.id)
          .eq("user_id", profileId)
          .select("id")
          .maybeSingle();
        restored = Boolean(rollback);
      }
      setError(restored
        ? "The photo entry could not be prepared for replacement. The existing image was left unchanged."
        : "The replacement failed and the photo entry could not be restored. The original file remains in storage; please retry or contact support.");
      setBusyPhotoId(null);
      return;
    }

    const { error: uploadError } = await uploadImage(replacementPath, file);
    if (uploadError) {
      const { error: objectCleanupError } = await supabase.storage.from(BUCKET).remove([replacementPath]);
      const { data: restored, error: restoreError } = await supabase
        .from("reference_photos")
        .update({ storage_path: oldPath })
        .eq("id", photo.id)
        .eq("user_id", profileId)
        .select("id")
        .maybeSingle();

      if (restoreError || !restored) {
        setError("Replacement failed. The original file remains in storage, but its photo entry could not be restored. Please retry or contact support.");
      } else if (objectCleanupError) {
        setError("Replacement failed and the new incomplete file could not be removed. The original photo was restored; cleanup may be needed.");
      } else {
        setError("The replacement could not be uploaded. The original photo was restored.");
      }
      await refreshPhotos();
      setBusyPhotoId(null);
      return;
    }

    const { error: oldObjectError } = await supabase.storage.from(BUCKET).remove([oldPath]);
    const copyUpdated = !photo.sharedCopy || await refreshCopy(supabase as unknown as PhotoClient, replacementPath, photo.sharedCopy);
    if (oldObjectError) {
      setError("The photo was replaced, but the old image could not be removed from storage. Please retry cleanup.");
    } else if (!copyUpdated) {
      setError(`The photo was replaced for ${profileName}, but ${otherProfile?.name ?? "the other person"}'s copy still shows the old image. Please try again.`);
    } else {
      setNotice(photo.sharedCopy ? `Photo replaced for ${profileName} and ${otherProfile?.name ?? "the other person"}.` : "Photo replaced.");
    }
    await refreshPhotos();
    setBusyPhotoId(null);
  };

  const onReplacementSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    const target = replaceTargetRef.current;
    event.currentTarget.value = "";
    if (file && target) await replacePhoto(target, file);
    replaceTargetRef.current = null;
  };

  const cancelAdd = () => {
    setIsAdding(false);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setError("");
    setNotice("");
  };

  if (isLoading) return <div className="mt-5"><p role="status" className="text-sm text-gray-600">Loading reference photos…</p><Skeleton variant="card" rows={2} decorative /></div>;


  async function toggleLessons(photo: ReferencePhoto) {
    setBusyPhotoId(photo.id);
    setError("");
    setNotice("");
    const next = !photo.use_in_lessons;
    const updated = await setLessonsForGroup(supabase as unknown as PhotoClient, photo, next);
    if (!updated) setError("Could not change this photo. Please try again.");
    else {
      setPhotos((current) => current.map((item) => (item.id === photo.id ? { ...item, use_in_lessons: next } : item)));
      setNotice(next ? "This photo can now appear in lessons." : "This photo will no longer appear in lessons.");
    }
    setBusyPhotoId(null);
  }

  async function toggleShare(photo: ReferencePhoto) {
    if (!otherProfile || busyPhotoId) return;
    setBusyPhotoId(photo.id);
    setError("");
    setNotice("");
    const client = supabase as unknown as PhotoClient;
    if (photo.sharedCopy) {
      const removed = await removeCopy(client, photo.sharedCopy);
      if (removed) await tidyGroup(client, photo.share_group);
      if (removed) setNotice(`This photo is no longer shown for ${otherProfile.name}.`);
      else setError(`Could not stop sharing with ${otherProfile.name}. Please try again.`);
    } else {
      const shared = await linkPhoto(client, photo, otherProfile.id);
      if (shared.ok) setNotice(`This photo is now also shown for ${otherProfile.name}.`);
      else setError(shareProblem(shared, otherProfile.name));
    }
    await refreshPhotos();
    setBusyPhotoId(null);
  }
  return (
    <section className="mt-5 rounded-xl border p-5" aria-labelledby="reference-photos-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="reference-photos-heading" className="text-base font-semibold">Reference Photos</h3>
          <p className="mt-1 text-sm text-gray-600">{photos.length} / {MAX_PHOTOS} photos</p>
        </div>
        {photos.length < MAX_PHOTOS && !isAdding && (
          <button type="button" onClick={() => { setIsAdding(true); setError(""); setNotice(""); }} className="rounded-lg border px-3 py-2 text-sm">
            Add photo
          </button>
        )}
      </div>

      <LessonPhotosSwitch caregiverId={caregiverId} profileId={profileId} name={profileName} />

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 text-sm text-green-800">{notice}</p>}

      {isAdding && photos.length < MAX_PHOTOS && (
        <form onSubmit={(event) => void addPhoto(event)} className="mt-5 rounded-lg bg-gray-50 p-4">
          <h4 className="font-semibold">Add a reference photo</h4>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Photo <span className="font-normal text-gray-500">(JPEG, PNG, or WebP; up to 5 MB)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={onAddFileChange} className="rounded-lg border bg-white p-3 text-sm" />
            </label>
            <Field label="Name" required value={form.name} onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
            <Field label="Location" value={form.location} onChange={(value) => setForm((current) => ({ ...current, location: value }))} />
            <div className="sm:col-span-2">
              <Field label="Description" multiline value={form.description} onChange={(value) => setForm((current) => ({ ...current, description: value }))} />
            </div>
            {otherProfile && (
              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-medium">Show this photo for</legend>
                <label className="mt-2 flex items-center gap-3 text-sm"><input type="radio" name="photo-share" checked={!form.shareWithOther} onChange={() => setForm((current) => ({ ...current, shareWithOther: false }))} className="h-5 w-5" />{profileName} only</label>
                <label className="mt-2 flex items-center gap-3 text-sm"><input type="radio" name="photo-share" checked={form.shareWithOther} onChange={() => setForm((current) => ({ ...current, shareWithOther: true }))} className="h-5 w-5 shrink-0" /><span>Both {profileName} and {otherProfile.name} <span className="text-gray-600">(for things they share, like the home router)</span></span></label>
              </fieldset>
            )}
            <label className="flex items-start gap-3 text-sm sm:col-span-2">
              <input type="checkbox" checked={form.useInLessons} onChange={(event) => setForm((current) => ({ ...current, useInLessons: event.target.checked }))} className="mt-1 h-5 w-5" />
              <span><strong>Use in lessons</strong><br /><span className="text-gray-600">When a lesson step is about this item, show this photo in that step. Use clear names such as &ldquo;Living room router&rdquo; so lessons can find it.</span></span>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={isSaving || !selectedFile} className="rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-60">
              {isSaving ? "Adding…" : "Save photo"}
            </button>
            <button type="button" disabled={isSaving} onClick={cancelAdd} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-60">Cancel</button>
          </div>
        </form>
      )}

      {photos.length === 0 ? (
        error ? null : <div className="mt-5"><EmptyState
          title={`No photos for ${profileName} yet`}
          reason="Photos of things at home — like the Wi-Fi router or the TV remote — let lessons and chat show their own devices instead of generic pictures."
          action={isAdding ? undefined : { label: "Add the first photo", onClick: () => { setIsAdding(true); setError(""); setNotice(""); } }}
        /></div>
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id} className="overflow-hidden rounded-xl border">
              {photo.previewUrl ? (
                // Signed URLs are short-lived and kept only in component state.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.previewUrl} alt={photo.name} loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full bg-gray-100 object-cover" />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-gray-100 text-sm text-gray-600">Image unavailable</div>
              )}
              <div className="p-4">
                <h4 className="font-semibold">{photo.name}</h4>
                {photo.description && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{photo.description}</p>}
                {photo.location && <p className="mt-2 text-sm text-gray-600">Location: {photo.location}</p>}
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={photo.use_in_lessons} disabled={busyPhotoId !== null} onChange={() => void toggleLessons(photo)} className="h-5 w-5" />
                  Use in lessons
                </label>
                {otherProfile && (
                  <label className="mt-2 flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={!!photo.sharedCopy} disabled={busyPhotoId !== null} onChange={() => void toggleShare(photo)} className="h-5 w-5" />
                    Also show for {otherProfile.name}
                  </label>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyPhotoId !== null}
                    onClick={() => {
                      replaceTargetRef.current = photo;
                      if (replaceInputRef.current) {
                        replaceInputRef.current.value = "";
                        replaceInputRef.current.click();
                      }
                    }}
                    className="rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
                  >
                    {busyPhotoId === photo.id ? "Working…" : "Replace photo"}
                  </button>
                  <button type="button" disabled={busyPhotoId !== null} onClick={() => void removePhoto(photo)} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 disabled:opacity-60">
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <input ref={replaceInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void onReplacementSelected(event)} />
    </section>
  );
}
