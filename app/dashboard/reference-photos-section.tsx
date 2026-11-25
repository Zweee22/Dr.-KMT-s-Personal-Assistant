"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FileInput } from "@astryxdesign/core/FileInput";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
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
  return multiline
    ? <TextArea label={label} rows={3} isOptional value={value} onChange={onChange} />
    : <TextInput label={label} isRequired={required} isOptional={!required} value={value} onChange={onChange} />;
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
  const [removing, setRemoving] = useState<ReferencePhoto | null>(null);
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

  const onAddFileChange = (picked: File | File[] | null) => {
    const file = (Array.isArray(picked) ? picked[0] : picked) || null;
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
    if (!form.name.trim()) { setError("Enter a name for this photo."); return; }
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

  if (isLoading) return <VStack gap={2}><Text role="status" color="secondary">Loading reference photos…</Text><Skeleton height={160} /></VStack>;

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
  const startAdding = () => { setIsAdding(true); setError(""); setNotice(""); };

  return (
    <Card padding={6}>
      <VStack gap={5}>
        <HStack gap={3} vAlign="start" wrap="wrap" justify="between">
          <VStack gap={1}>
            <Heading level={3} accessibilityLevel={2}>Reference Photos</Heading>
            <Text color="secondary">{photos.length} / {MAX_PHOTOS} photos</Text>
          </VStack>
          {photos.length < MAX_PHOTOS && !isAdding && <Button label="Add photo" onClick={startAdding} />}
        </HStack>

        <LessonPhotosSwitch caregiverId={caregiverId} profileId={profileId} name={profileName} />

        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        {notice && <Banner role="status" status="success" title={notice} collapsible={false} />}

        {isAdding && photos.length < MAX_PHOTOS && (
          <form noValidate onSubmit={(event) => void addPhoto(event)}>
            <VStack gap={5} maxWidth={640}>
              <Heading level={4} accessibilityLevel={3}>Add a reference photo</Heading>
              <FormLayout>
                <FileInput label="Photo" isRequired description="JPEG, PNG, or WebP; up to 5 MB." accept="image/jpeg,image/png,image/webp" value={selectedFile} onChange={onAddFileChange} />
                <Field label="Name" required value={form.name} onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
                <Field label="Location" value={form.location} onChange={(value) => setForm((current) => ({ ...current, location: value }))} />
                <Field label="Description" multiline value={form.description} onChange={(value) => setForm((current) => ({ ...current, description: value }))} />
                {otherProfile && (
                  <RadioList label="Show this photo for" value={form.shareWithOther ? "both" : "one"} onChange={(value) => setForm((current) => ({ ...current, shareWithOther: value === "both" }))}>
                    <RadioListItem value="one" label={`${profileName} only`} />
                    <RadioListItem value="both" label={`Both ${profileName} and ${otherProfile.name}`} description="For things they share, like the home router." />
                  </RadioList>
                )}
                <CheckboxInput label="Use in lessons" description="When a lesson step is about this item, show this photo in that step. Use clear names such as “Living room router” so lessons can find it." value={form.useInLessons} onChange={(checked) => setForm((current) => ({ ...current, useInLessons: checked }))} />
              </FormLayout>
              <HStack gap={2} wrap="wrap">
                <Button type="submit" variant="primary" isLoading={isSaving} isDisabled={!selectedFile} label="Save photo" />
                <Button isDisabled={isSaving} onClick={cancelAdd} label="Cancel" />
              </HStack>
            </VStack>
          </form>
        )}

        {photos.length === 0 ? (
          error ? null : (
            <EmptyState
              title={`No photos for ${profileName} yet`}
              description="Photos of things at home — like the Wi-Fi router or the TV remote — let lessons and chat show their own devices instead of generic pictures."
              actions={isAdding ? undefined : <Button variant="primary" label="Add the first photo" onClick={startAdding} />}
            />
          )
        ) : (
          <Grid columns={{ minWidth: 260 }} gap={4}>
            {photos.map((photo) => (
              <Card key={photo.id} padding={0}>
                {photo.previewUrl ? (
                  <AspectRatio ratio={4 / 3} fit="cover">
                    {/* Signed URLs are short-lived and kept only in component state. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.previewUrl} alt={photo.name} loading="lazy" referrerPolicy="no-referrer" />
                  </AspectRatio>
                ) : (
                  <AspectRatio ratio={4 / 3}><Text color="secondary">Image unavailable</Text></AspectRatio>
                )}
                <VStack gap={3} padding={4}>
                  <VStack gap={1}>
                    <Heading level={4} accessibilityLevel={3}>{photo.name}</Heading>
                    {photo.description && <Text color="secondary">{photo.description}</Text>}
                    {photo.location && <Text type="supporting" color="secondary">Location: {photo.location}</Text>}
                  </VStack>
                  <CheckboxInput label="Use in lessons" value={photo.use_in_lessons} isDisabled={busyPhotoId !== null} onChange={() => void toggleLessons(photo)} />
                  {otherProfile && <CheckboxInput label={`Also show for ${otherProfile.name}`} value={!!photo.sharedCopy} isDisabled={busyPhotoId !== null} onChange={() => void toggleShare(photo)} />}
                  <HStack gap={2} wrap="wrap">
                    <Button
                      isDisabled={busyPhotoId !== null}
                      isLoading={busyPhotoId === photo.id}
                      onClick={() => {
                        replaceTargetRef.current = photo;
                        if (replaceInputRef.current) {
                          replaceInputRef.current.value = "";
                          replaceInputRef.current.click();
                        }
                      }}
                      label="Replace photo"
                    />
                    <Button variant="destructive" isDisabled={busyPhotoId !== null} onClick={() => setRemoving(photo)} label="Remove" />
                  </HStack>
                </VStack>
              </Card>
            ))}
          </Grid>
        )}
      </VStack>

      {/* Opened by the Replace photo buttons, which pass the chosen photo through replaceTargetRef. */}
      <input ref={replaceInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void onReplacementSelected(event)} />

      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(open) => { if (!open) setRemoving(null); }}
        title="Remove this photo?"
        description={removing?.sharedCopy && otherProfile ? `Remove “${removing.name}” for ${profileName}? ${otherProfile.name} keeps their copy.` : `Remove “${removing?.name ?? ""}” and its image?`}
        actionLabel="Remove"
        onAction={() => { const target = removing; setRemoving(null); if (target) void removePhoto(target); }}
      />
    </Card>
  );
}
