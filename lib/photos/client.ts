import { discardPhotoUploads, requestPhotoUpload } from "@/lib/actions/photos";
import { PHOTO_TYPE, type PhotoFolder } from "@/lib/storage";

export type CapturedPhoto = {
  blob: Blob;
  previewUrl: string;
  /** The untouched photo, kept so a removed background can be restored before saving. */
  original?: CapturedPhoto;
  cutout?: CapturedPhoto;
  fromSaved?: boolean;
};

const MAX_EDGE = 1600;

function toJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not process this photo."))), "image/jpeg", 0.85),
  );
}

export async function compressSource(
  source: CanvasImageSource,
  width: number,
  height: number,
  aspect?: number,
): Promise<CapturedPhoto> {
  let sx = 0;
  let sy = 0;
  let sw = width;
  let sh = height;
  if (aspect) {
    if (width / height > aspect) {
      sw = height * aspect;
      sx = (width - sw) / 2;
    } else {
      sh = width / aspect;
      sy = (height - sh) / 2;
    }
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not process this photo.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const blob = await toJpeg(canvas);
  return { blob, previewUrl: URL.createObjectURL(blob) };
}

export async function compressFile(file: File): Promise<CapturedPhoto> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("Choose an image file.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format isn't supported. Try a JPEG or PNG.");
  }
  try {
    return await compressSource(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

export async function removeBackground(
  source: CapturedPhoto | "face" | "body",
  kind: "person" | "garment" = "person",
): Promise<CapturedPhoto> {
  const saved = typeof source === "string";
  const endpoint = saved ? `/api/profile/cutout?saved=${source}` : kind === "garment" ? "/api/items/cutout" : "/api/profile/cutout";
  const response = await fetch(endpoint, {
    method: "POST",
    ...(saved ? {} : { headers: { "content-type": PHOTO_TYPE }, body: source.blob }),
  }).catch(() => null);
  if (!response?.ok) {
    const body = (await response?.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Couldn't remove the background.");
  }
  const blob = await response.blob();
  return { blob, previewUrl: URL.createObjectURL(blob) };
}

export function releasePhoto(photo: CapturedPhoto) {
  for (const p of new Set([photo, photo.original, photo.cutout])) if (p) URL.revokeObjectURL(p.previewUrl);
}

export function samePhoto(a: CapturedPhoto, b: CapturedPhoto) {
  return a === b || a.original === b || a.cutout === b || b.original === a || b.cutout === a;
}

export async function uploadPhoto(folder: PhotoFolder, photo: CapturedPhoto) {
  const failed = "Could not upload the photo. Check your connection and try again.";
  const ticket = await requestPhotoUpload(folder, photo.blob.size);
  if (!ticket.ok) throw new Error(ticket.error);
  const response = await fetch(ticket.data.url, {
    method: "PUT",
    headers: { "content-type": PHOTO_TYPE },
    body: photo.blob,
  }).catch(() => null);
  if (!response?.ok) throw new Error(failed);
  return ticket.data.path;
}

export async function discardPhotos(paths: string[]) {
  if (paths.length) await discardPhotoUploads(paths).catch(() => undefined);
}
