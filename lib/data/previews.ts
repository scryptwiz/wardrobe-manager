import "server-only";
import { createHash } from "node:crypto";
import { query, queryOne } from "@/lib/db";
import type { Outfit, OutfitPreview } from "@/lib/events";
import { generateTryOn, isTryOnConfigured, TryOnError } from "@/lib/tryon/openai";
import { itemLabel, type Category } from "@/lib/wardrobe";
import { readPhoto, removePhotos, signPhotos, writePhoto } from "./photos";
import type { ProfileRow } from "./profile";

type PreviewRow = {
  cache_key: string;
  status: "pending" | "ready" | "failed";
  photo_path: string | null;
  error: string | null;
  stale: boolean;
};

type Piece = { name: string | null; category: Category; colour: string | null; front_photo_path: string };

const STALE = "interval '4 minutes'";
const COLUMNS = `cache_key, status, photo_path, error, updated_at < now() - ${STALE} as stale`;
const FALLBACK_ERROR = "Could not create this preview. Try again.";
const INCOMPLETE: OutfitPreview = {
  status: "unavailable",
  error: "A piece from this outfit was removed. Show other outfits to get a new one.",
};

function isComplete(pieces: Piece[]) {
  const has = (category: Category) => pieces.some((p) => p.category === category);
  return has("one_piece") || (has("top") && has("bottom"));
}

function sources(profile: Pick<ProfileRow, "body_photo_path" | "face_photo_path">, pieces: Piece[]) {
  const paths = [profile.body_photo_path, profile.face_photo_path, ...pieces.map((p) => p.front_photo_path)];
  const key = createHash("sha256")
    .update(JSON.stringify([paths, pieces.map((p) => p.category)]))
    .digest("hex");
  return { paths, key };
}

function toPreview(row: PreviewRow | undefined, urls: Map<string, string>): OutfitPreview {
  if (!row) return { status: "idle" };
  if (row.status === "ready") {
    const url = row.photo_path ? urls.get(row.photo_path) : undefined;
    return url ? { status: "ready", url } : { status: "failed", error: FALLBACK_ERROR };
  }
  if (row.status === "failed") return { status: "failed", error: row.error ?? FALLBACK_ERROR };
  return row.stale ? { status: "idle" } : { status: "pending" };
}

export async function getPreviews(profile: ProfileRow, outfits: Outfit[]) {
  const keys = new Map(outfits.map((o) => [o.id, sources(profile, o.items).key]));
  const rows = outfits.length
    ? await query<PreviewRow>(`select ${COLUMNS} from outfit_previews where user_id = $1 and cache_key = any($2)`, [
        profile.id,
        [...keys.values()],
      ])
    : [];
  const byKey = new Map(rows.map((row) => [row.cache_key, row]));
  const urls = await signPhotos([profile.body_photo_path, ...rows.flatMap((r) => (r.photo_path ? [r.photo_path] : []))]);
  return {
    enabled: isTryOnConfigured(),
    bodyUrl: urls.get(profile.body_photo_path) ?? null,
    version: `${profile.body_photo_path}|${profile.face_photo_path}`,
    byOutfit: Object.fromEntries(
      outfits.map((o) => [o.id, isComplete(o.items) ? toPreview(byKey.get(keys.get(o.id)!), urls) : INCOMPLETE]),
    ) as Record<
      number,
      OutfitPreview
    >,
  };
}

async function current(userId: string, key: string): Promise<OutfitPreview> {
  const row = await queryOne<PreviewRow>(`select ${COLUMNS} from outfit_previews where user_id = $1 and cache_key = $2`, [
    userId,
    key,
  ]);
  const urls = await signPhotos(row?.photo_path ? [row.photo_path] : []);
  return toPreview(row ?? undefined, urls);
}

/** Generates the on-body preview for an outfit unless one is already saved or in progress. */
export async function ensurePreview(userId: string, outfitId: number, retry: boolean): Promise<OutfitPreview | null> {
  const profile = await queryOne<Pick<ProfileRow, "body_photo_path" | "face_photo_path">>(
    "select body_photo_path, face_photo_path from profiles where id = $1",
    [userId],
  );
  const pieces = await query<Piece>(
    `select i.name, i.category, i.colour, i.front_photo_path
     from outfits o
     join outfit_items oi on oi.outfit_id = o.id
     join items i on i.id = oi.item_id and i.user_id = o.user_id
     where o.id = $1 and o.user_id = $2 and o.active
     order by oi.position`,
    [outfitId, userId],
  );
  if (!profile || pieces.length === 0) return null;
  if (!isComplete(pieces)) return INCOMPLETE;

  const { paths, key } = sources(profile, pieces);
  if (!isTryOnConfigured()) {
    const saved = await current(userId, key);
    return saved.status === "ready" ? saved : { status: "failed", error: "Add OPENAI_API_KEY to see outfits on you." };
  }

  const claim = await queryOne<{ id: number; attempt: string }>(
    `insert into outfit_previews (user_id, cache_key, source_paths) values ($1, $2, $3)
     on conflict (user_id, cache_key) do update
       set status = 'pending', error = null, attempt = gen_random_uuid()
       where (outfit_previews.status = 'failed' and $4)
          or (outfit_previews.status = 'pending' and outfit_previews.updated_at < now() - ${STALE})
     returning id, attempt`,
    [userId, key, paths, retry],
  );
  if (!claim) return current(userId, key);

  let photoPath: string | null = null;
  try {
    const [body, face, ...images] = await Promise.all(paths.map(readPhoto));
    const image = await generateTryOn({
      body,
      face,
      garments: pieces.map((piece, i) => ({
        category: piece.category,
        label: itemLabel(piece),
        colour: piece.colour,
        image: images[i],
      })),
    });
    photoPath = `${userId}/previews/${crypto.randomUUID()}.jpg`;
    await writePhoto(photoPath, image);
    const saved = await queryOne(
      "update outfit_previews set status = 'ready', photo_path = $3 where id = $1 and attempt = $2 returning id",
      [claim.id, claim.attempt, photoPath],
    );
    if (!saved) await removePhotos([photoPath]);
  } catch (error) {
    if (photoPath) await removePhotos([photoPath]);
    if (!(error instanceof TryOnError)) console.error("Could not create outfit preview", error);
    const message = error instanceof TryOnError ? error.message : FALLBACK_ERROR;
    await query("update outfit_previews set status = 'failed', error = $3 where id = $1 and attempt = $2", [
      claim.id,
      claim.attempt,
      message,
    ]);
  }
  return current(userId, key);
}

/** Drops previews that were made from photos that no longer exist. */
export async function removePreviewsUsing(userId: string, paths: string[]) {
  if (paths.length === 0) return;
  try {
    const rows = await query<{ photo_path: string | null }>(
      "delete from outfit_previews where user_id = $1 and source_paths && $2::text[] returning photo_path",
      [userId, paths],
    );
    await removePhotos(rows.flatMap((row) => (row.photo_path ? [row.photo_path] : [])));
  } catch (error) {
    console.error("Could not remove outfit previews", error);
  }
}
