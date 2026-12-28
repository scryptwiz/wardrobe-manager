import { saveProfile } from "@/lib/actions/profile";
import { discardPhotos, uploadPhoto, type CapturedPhoto } from "@/lib/photos/client";
import { firstIssue, profileSchema, type ActionResult } from "@/lib/wardrobe";
import { fromDraft, type ProfileDraft } from "./profile-fields";

type Slot = { photo: CapturedPhoto | null; existing?: string; cutout?: boolean };

function isCutout(slot: Slot) {
  return slot.photo ? Boolean(slot.photo.original || slot.photo.fromSaved) : Boolean(slot.cutout);
}

export async function submitProfile(draft: ProfileDraft, face: Slot, body: Slot): Promise<ActionResult> {
  const values = fromDraft(draft);
  const check = profileSchema.safeParse({ ...values, face_photo_path: "pending", body_photo_path: "pending" });
  if (!check.success) return firstIssue(check.error);

  const uploaded: string[] = [];
  const resolve = async (slot: Slot) => {
    if (!slot.photo) return slot.existing ?? "";
    const path = await uploadPhoto("profile", slot.photo);
    uploaded.push(path);
    return path;
  };

  try {
    const [face_photo_path, body_photo_path] = await Promise.allSettled([resolve(face), resolve(body)]).then((results) =>
      results.map((result) => {
        if (result.status === "rejected") throw result.reason;
        return result.value;
      }),
    );
    const result = await saveProfile(
      { ...check.data, face_photo_path, body_photo_path },
      { face_cutout: isCutout(face), body_cutout: isCutout(body) },
    );
    if (!result.ok) await discardPhotos(uploaded);
    return result;
  } catch (err) {
    await discardPhotos(uploaded);
    return { ok: false, error: err instanceof Error ? err.message : "Could not save your profile." };
  }
}
