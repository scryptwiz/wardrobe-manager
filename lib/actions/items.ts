"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/auth";
import { photosExist, removePhotos } from "@/lib/data/photos";
import { removePreviewsUsing } from "@/lib/data/previews";
import { isUniqueViolation, queryOne } from "@/lib/db";
import { isOwnedPhotoPath } from "@/lib/storage";
import { firstIssue, itemDetailsSchema, type ActionResult, type ItemDetails, type ItemStatus } from "@/lib/wardrobe";

const SESSION_ENDED = { ok: false, error: "Your session has ended. Sign in again." } as const;
const MISSING = { ok: false, error: "This piece no longer exists." } as const;
const idSchema = z.number().int().positive();

function writeError(error: unknown): ActionResult<never> {
  if (isUniqueViolation(error)) {
    return { ok: false, field: "name", error: "You already have a piece with this name." };
  }
  console.error("Could not save item", error);
  return { ok: false, error: "Could not save this piece. Try again." };
}

function details(d: ItemDetails) {
  return [d.name, d.category, d.colour, d.formality, d.warmth, d.rain_safe, d.fit, d.length, d.pattern, d.fabric];
}

function revalidateItem(id: number) {
  revalidatePath("/wardrobe");
  revalidatePath(`/wardrobe/${id}`);
  revalidatePath("/(app)/events/[id]", "page");
}

export async function createItem(
  input: ItemDetails & { front_photo_path: string; back_photo_path: string },
): Promise<ActionResult<{ id: number }>> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  const { user } = session;

  const parsed = itemDetailsSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);

  const { front_photo_path, back_photo_path } = input;
  const paths = [front_photo_path, back_photo_path];
  if (front_photo_path === back_photo_path || !paths.every((path) => isOwnedPhotoPath(path, user.id, "items"))) {
    return { ok: false, error: "One of the photos is invalid. Take it again." };
  }
  if (!(await photosExist(paths))) {
    return { ok: false, error: "A photo did not finish uploading. Try again." };
  }

  try {
    const row = await queryOne<{ id: number }>(
      `insert into items (user_id, front_photo_path, back_photo_path, name, category, colour, formality, warmth, rain_safe, fit, length, pattern, fabric)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) returning id`,
      [user.id, front_photo_path, back_photo_path, ...details(parsed.data)],
    );
    revalidatePath("/wardrobe");
    return { ok: true, data: { id: row!.id } };
  } catch (error) {
    return writeError(error);
  }
}

export async function updateItem(id: number, input: ItemDetails): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  if (!idSchema.safeParse(id).success) return MISSING;

  const parsed = itemDetailsSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const row = await queryOne(
      `update items set name = $3, category = $4, colour = $5, formality = $6, warmth = $7, rain_safe = $8,
         fit = $9, length = $10, pattern = $11, fabric = $12
       where id = $1 and user_id = $2 returning id`,
      [id, session.user.id, ...details(parsed.data)],
    );
    if (!row) return MISSING;
  } catch (error) {
    return writeError(error);
  }

  revalidateItem(id);
  return { ok: true, data: undefined };
}

export async function setItemStatus(id: number, status: ItemStatus): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  const failed = { ok: false, error: "Could not update this piece." } as const;
  if (!idSchema.safeParse(id).success || !["clean", "laundry"].includes(status)) return failed;

  try {
    const row = await queryOne("update items set status = $3 where id = $1 and user_id = $2 returning id", [
      id,
      session.user.id,
      status,
    ]);
    if (!row) return failed;
  } catch (error) {
    console.error("Could not update item status", error);
    return failed;
  }

  revalidateItem(id);
  return { ok: true, data: undefined };
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  if (!idSchema.safeParse(id).success) return MISSING;

  try {
    const row = await queryOne<{ front_photo_path: string; back_photo_path: string }>(
      "delete from items where id = $1 and user_id = $2 returning front_photo_path, back_photo_path",
      [id, session.user.id],
    );
    if (!row) return MISSING;
    await removePhotos([row.front_photo_path, row.back_photo_path]);
    await removePreviewsUsing(session.user.id, [row.front_photo_path]);
  } catch (error) {
    console.error("Could not delete item", error);
    return { ok: false, error: "Could not delete this piece. Try again." };
  }

  revalidatePath("/wardrobe");
  revalidatePath("/(app)/events/[id]", "page");
  return { ok: true, data: undefined };
}
