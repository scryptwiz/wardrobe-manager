export const PHOTO_BUCKET = "wardrobe";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPE = "image/jpeg";

export type PhotoFolder = "profile" | "items";

const PHOTO_NAME = /^[0-9a-f-]{36}\.jpg$/;

export function isPhotoFolder(value: unknown): value is PhotoFolder {
  return value === "profile" || value === "items";
}

export function isOwnedPhotoPath(path: unknown, userId: string, folder: PhotoFolder): path is string {
  if (typeof path !== "string") return false;
  const [owner, dir, file, ...rest] = path.split("/");
  return rest.length === 0 && owner === userId && dir === folder && PHOTO_NAME.test(file ?? "");
}
