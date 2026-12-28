import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { queryOne } from "@/lib/db";
import type { Profile } from "@/lib/wardrobe";
import { requireSession } from "./auth";
import { signPhotos } from "./photos";

export type ProfileRow = Omit<Profile, "face_url" | "body_url"> & { id: string };

export const getProfileRow = cache(async () => {
  const { user } = await requireSession();
  return queryOne<ProfileRow>(
    `select id, display_name, gender, face_photo_path, body_photo_path, height_cm, chest_cm, waist_cm, hip_cm,
       skin_tone, undertone, style, face_cutout, body_cutout
     from profiles where id = $1`,
    [user.id],
  );
});

export async function requireProfileRow() {
  const profile = await getProfileRow();
  if (!profile) redirect("/onboarding");
  return profile;
}

export async function getProfile(): Promise<Profile> {
  const row = await requireProfileRow();
  const urls = await signPhotos([row.face_photo_path, row.body_photo_path]);
  return {
    display_name: row.display_name,
    gender: row.gender,
    face_photo_path: row.face_photo_path,
    body_photo_path: row.body_photo_path,
    height_cm: row.height_cm,
    chest_cm: row.chest_cm,
    waist_cm: row.waist_cm,
    hip_cm: row.hip_cm,
    skin_tone: row.skin_tone,
    undertone: row.undertone,
    style: row.style,
    face_cutout: row.face_cutout,
    body_cutout: row.body_cutout,
    face_url: urls.get(row.face_photo_path) ?? null,
    body_url: urls.get(row.body_photo_path) ?? null,
  };
}
