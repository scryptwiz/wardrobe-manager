"use server";

import { getSession } from "@/lib/data/auth";
import { createUploadUrl, removePhotos } from "@/lib/data/photos";
import { query } from "@/lib/db";
import { isOwnedPhotoPath, isPhotoFolder, MAX_PHOTO_BYTES, type PhotoFolder } from "@/lib/storage";
import type { ActionResult } from "@/lib/wardrobe";

export async function requestPhotoUpload(
  folder: PhotoFolder,
  size: number,
): Promise<ActionResult<{ path: string; url: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Your session has ended. Sign in again." };
  if (!isPhotoFolder(folder) || !Number.isInteger(size) || size <= 0 || size > MAX_PHOTO_BYTES) {
    return { ok: false, error: "This photo can't be uploaded. Try a smaller one." };
  }
  const path = `${session.user.id}/${folder}/${crypto.randomUUID()}.jpg`;
  return { ok: true, data: { path, url: await createUploadUrl(path, size) } };
}

/** Removes uploads that never got attached to a profile or piece. */
export async function discardPhotoUploads(paths: string[]) {
  const session = await getSession();
  if (!session || !Array.isArray(paths)) return;
  const userId = session.user.id;
  const owned = paths
    .slice(0, 4)
    .filter((path) => isOwnedPhotoPath(path, userId, "profile") || isOwnedPhotoPath(path, userId, "items"));
  if (owned.length === 0) return;

  const used = await query<{ path: string }>(
    `select face_photo_path as path from profiles where id = $1
     union all select body_photo_path from profiles where id = $1
     union all select front_photo_path from items where user_id = $1 and front_photo_path = any($2)
     union all select back_photo_path from items where user_id = $1 and back_photo_path = any($2)`,
    [userId, owned],
  );
  const inUse = new Set(used.map((row) => row.path));
  await removePhotos(owned.filter((path) => !inUse.has(path)));
}
