/**
 * Sharing a caregiver's reference photo with their other person (Migration H).
 * A shared photo is a set of LINKED COPIES: one row per person, each image in that person's own
 * Storage folder, tied together by `share_group`. Every existing security rule applies to each
 * copy unchanged. All calls use the caregiver's own session; RLS limits every row and object.
 * Each step that can fail is undone so no half-made copy is left behind.
 */
export const PHOTO_BUCKET = "care-companion-reference-photos";

export type SharedPhoto = {
  id: string; user_id: string; name: string; description: string | null; location: string | null;
  storage_path: string; use_in_lessons: boolean; share_group: string | null;
};
export type PhotoCopy = Pick<SharedPhoto, "id" | "user_id" | "storage_path" | "share_group">;
export type ShareResult = { ok: true; group: string | null } | { ok: false; reason: "limit" | "failed" | "cleanup" };

type Result<T = unknown> = PromiseLike<{ data: T | null; error: { message?: string } | null }>;
type Query = {
  select(columns?: string): Query; insert(values: object): Query; update(values: object): Query; delete(): Query;
  eq(column: string, value: unknown): Query; neq(column: string, value: unknown): Query; in(column: string, values: unknown[]): Query;
  single(): Result<{ id: string }>; maybeSingle(): Result<{ id: string }>;
} & Result<PhotoCopy[]>;
export type PhotoClient = {
  from(table: "reference_photos"): Query;
  storage: { from(bucket: string): { copy(from: string, to: string): Result; remove(paths: string[]): Result } };
};

const extension = (path: string) => path.split(".").pop()?.replace(/[^a-z]/g, "") || "jpg";
export const copyPath = (profileId: string, sourcePath: string, id: string = crypto.randomUUID()) => `${profileId}/${id}.${extension(sourcePath)}`;

async function setGroup(client: PhotoClient, photo: Pick<SharedPhoto, "id" | "user_id">, group: string | null) {
  const { data, error } = await client.from("reference_photos").update({ share_group: group }).eq("id", photo.id).eq("user_id", photo.user_id).select("id").maybeSingle();
  return !error && !!data;
}

/** Copy `photo` to `targetProfileId` and link both copies. */
export async function linkPhoto(client: PhotoClient, photo: SharedPhoto, targetProfileId: string, newId: () => string = () => crypto.randomUUID()): Promise<ShareResult> {
  if (targetProfileId === photo.user_id) return { ok: false, reason: "failed" };
  const createdGroup = !photo.share_group;
  const group = photo.share_group ?? newId();
  if (createdGroup && !(await setGroup(client, photo, group))) return { ok: false, reason: "failed" };
  const undoGroup = async () => (createdGroup ? setGroup(client, photo, null) : true);

  const path = copyPath(targetProfileId, photo.storage_path, newId());
  const inserted = await client.from("reference_photos").insert({
    user_id: targetProfileId, name: photo.name, description: photo.description, location: photo.location,
    storage_path: path, use_in_lessons: photo.use_in_lessons, share_group: group,
  }).select("id").single();
  if (inserted.error || !inserted.data) {
    await undoGroup();
    return { ok: false, reason: inserted.error?.message?.includes("at most 10") ? "limit" : "failed" };
  }
  // Row first, then the object: the Storage insert policy requires the row to exist.
  const copied = await client.storage.from(PHOTO_BUCKET).copy(photo.storage_path, path);
  if (copied.error) {
    const removed = await client.from("reference_photos").delete().eq("id", inserted.data.id).eq("user_id", targetProfileId).select("id").maybeSingle();
    const groupUndone = await undoGroup();
    return { ok: false, reason: removed.error || !removed.data || !groupUndone ? "cleanup" : "failed" };
  }
  return { ok: true, group };
}

/** Remove one copy (image, then row) — the other person keeps theirs. */
export async function removeCopy(client: PhotoClient, copy: PhotoCopy): Promise<boolean> {
  const removed = await client.storage.from(PHOTO_BUCKET).remove([copy.storage_path]);
  if (removed.error) return false;
  const { data, error } = await client.from("reference_photos").delete().eq("id", copy.id).eq("user_id", copy.user_id).select("id").maybeSingle();
  return !error && !!data;
}

/** After a copy is removed, a group with one remaining photo is no longer shared. */
export async function tidyGroup(client: PhotoClient, group: string | null): Promise<void> {
  if (!group) return;
  const { data, error } = await client.from("reference_photos").select("id, user_id, storage_path, share_group").eq("share_group", group);
  if (!error && data && data.length === 1) await setGroup(client, data[0], null);
}

/** "Use in lessons" for every copy of the photo. */
export async function setLessonsForGroup(client: PhotoClient, photo: Pick<SharedPhoto, "id" | "user_id" | "share_group">, value: boolean): Promise<boolean> {
  const base = client.from("reference_photos").update({ use_in_lessons: value });
  const { data, error } = await (photo.share_group ? base.eq("share_group", photo.share_group) : base.eq("id", photo.id).eq("user_id", photo.user_id)).select("id");
  return !error && Array.isArray(data) && data.length > 0;
}

/** After the image of one copy was replaced, give the other copy the same new image. */
export async function refreshCopy(client: PhotoClient, sourcePath: string, copy: PhotoCopy, newId: () => string = () => crypto.randomUUID()): Promise<boolean> {
  const oldPath = copy.storage_path, path = copyPath(copy.user_id, sourcePath, newId());
  const moved = await client.from("reference_photos").update({ storage_path: path }).eq("id", copy.id).eq("user_id", copy.user_id).select("id").maybeSingle();
  if (moved.error || !moved.data) return false;
  const copied = await client.storage.from(PHOTO_BUCKET).copy(sourcePath, path);
  if (copied.error) {
    await client.from("reference_photos").update({ storage_path: oldPath }).eq("id", copy.id).eq("user_id", copy.user_id).select("id").maybeSingle();
    return false;
  }
  await client.storage.from(PHOTO_BUCKET).remove([oldPath]);
  return true;
}
