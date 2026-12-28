"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/data/auth";
import { photosExist, removePhotos } from "@/lib/data/photos";
import { removePreviewsUsing } from "@/lib/data/previews";
import { query, queryOne } from "@/lib/db";
import { isOwnedPhotoPath } from "@/lib/storage";
import { firstIssue, profileSchema, type ActionResult, type ProfileCutouts, type ProfileInput } from "@/lib/wardrobe";

export async function saveProfile(input: ProfileInput, cutouts?: ProfileCutouts): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Your session has ended. Sign in again." };
  const { user } = session;

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const p = parsed.data;
  const paths = [p.face_photo_path, p.body_photo_path];
  if (!paths.every((path) => isOwnedPhotoPath(path, user.id, "profile"))) {
    return { ok: false, error: "One of the photos is invalid. Take it again." };
  }

  let previous: string[] = [];
  try {
    const existing = await queryOne<Pick<ProfileInput, "face_photo_path" | "body_photo_path">>(
      "select face_photo_path, body_photo_path from profiles where id = $1",
      [user.id],
    );
    previous = existing ? [existing.face_photo_path, existing.body_photo_path] : [];
    const added = paths.filter((path) => !previous.includes(path));
    if (added.length && !(await photosExist(added))) {
      return { ok: false, error: "A photo did not finish uploading. Try again." };
    }

    await query(
      `insert into profiles (id, display_name, face_photo_path, body_photo_path, height_cm, chest_cm, waist_cm, hip_cm, gender,
         skin_tone, undertone, style, face_cutout, body_cutout)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       on conflict (id) do update set
         display_name = excluded.display_name,
         gender = excluded.gender,
         face_photo_path = excluded.face_photo_path,
         body_photo_path = excluded.body_photo_path,
         height_cm = excluded.height_cm,
         chest_cm = excluded.chest_cm,
         waist_cm = excluded.waist_cm,
         hip_cm = excluded.hip_cm,
         skin_tone = excluded.skin_tone,
         undertone = excluded.undertone,
         style = excluded.style,
         face_cutout = excluded.face_cutout,
         body_cutout = excluded.body_cutout`,
      [
        user.id,
        p.display_name,
        p.face_photo_path,
        p.body_photo_path,
        p.height_cm,
        p.chest_cm,
        p.waist_cm,
        p.hip_cm,
        p.gender,
        p.skin_tone,
        p.undertone,
        p.style,
        cutouts?.face_cutout === true,
        cutouts?.body_cutout === true,
      ],
    );
  } catch (error) {
    console.error("Could not save profile", error);
    return { ok: false, error: "Could not save your profile. Try again." };
  }

  const replaced = previous.filter((path) => !paths.includes(path));
  await removePhotos(replaced);
  await removePreviewsUsing(user.id, replaced);

  revalidatePath("/profile");
  revalidatePath("/wardrobe");
  revalidatePath("/onboarding");
  revalidatePath("/events");
  revalidatePath("/(app)/events/[id]", "page");
  return { ok: true, data: undefined };
}
