import "server-only";
import { query, queryOne } from "@/lib/db";
import type { Item } from "@/lib/wardrobe";
import { requireSession } from "./auth";
import { signPhotos } from "./photos";

type ItemRow = Omit<Item, "front_url" | "back_url" | "created_at"> & { created_at: Date };

const COLUMNS =
  "id, name, category, colour, formality, warmth, rain_safe, fit, length, pattern, fabric, status, front_photo_path, back_photo_path, created_at";

function toItem(row: ItemRow, urls: Map<string, string>): Item {
  return {
    ...row,
    created_at: row.created_at.toISOString(),
    front_url: urls.get(row.front_photo_path) ?? null,
    back_url: urls.get(row.back_photo_path) ?? null,
  };
}

export async function listItems(): Promise<Item[]> {
  const { user } = await requireSession();
  const rows = await query<ItemRow>(`select ${COLUMNS} from items where user_id = $1 order by created_at desc`, [
    user.id,
  ]);
  const urls = await signPhotos(rows.flatMap((row) => [row.front_photo_path, row.back_photo_path]));
  return rows.map((row) => toItem(row, urls));
}

export async function getItems(ids: number[]): Promise<Item[]> {
  if (ids.length === 0) return [];
  const { user } = await requireSession();
  const rows = await query<ItemRow>(`select ${COLUMNS} from items where user_id = $1 and id = any($2::bigint[])`, [
    user.id,
    ids,
  ]);
  const urls = await signPhotos(rows.flatMap((row) => [row.front_photo_path, row.back_photo_path]));
  return rows.map((row) => toItem(row, urls));
}

export async function getItem(id: number): Promise<Item | null> {
  const { user } = await requireSession();
  const row = await queryOne<ItemRow>(`select ${COLUMNS} from items where id = $1 and user_id = $2`, [id, user.id]);
  if (!row) return null;
  return toItem(row, await signPhotos([row.front_photo_path, row.back_photo_path]));
}
