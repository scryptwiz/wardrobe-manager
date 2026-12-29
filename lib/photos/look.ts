import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { query, queryOne } from "@/lib/db";
import type { Category } from "@/lib/wardrobe";
import { cutoutGarmentFromMatte, matteSubject, NoSubjectError } from "./background";
import { decodeGarmentPng, dressFigure } from "./dress";
import { readPhoto } from "@/lib/data/photos";

const CACHE_VERSION = "dress-v6";

type OutfitPiece = { id: number; category: Category; front_photo_path: string };

async function cacheDir() {
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), ".cache", "looks");
  await mkdir(dir, { recursive: true });
  return dir;
}

async function cached(name: string) {
  return readFile(path.join(await cacheDir(), name)).catch(() => null);
}

async function store(name: string, data: Buffer) {
  await writeFile(path.join(await cacheDir(), name), data);
}

function keyFor(parts: string[]) {
  return createHash("sha256").update([CACHE_VERSION, ...parts].join("|")).digest("hex");
}

async function garmentImage(photoPath: string) {
  const cacheName = `${keyFor(["garment", photoPath])}.png`;
  const hit = await cached(cacheName);
  if (hit) return decodeGarmentPng(hit);
  const matte = await matteSubject(await readPhoto(photoPath), "garment");
  const png = await cutoutGarmentFromMatte(matte);
  await store(cacheName, png);
  return decodeGarmentPng(png);
}

async function bodyMatte(photoPath: string) {
  return matteSubject(await readPhoto(photoPath), "person");
}

export async function renderOutfitLook(userId: string, outfitId: number) {
  const outfit = await queryOne<{ id: number }>(
    "select id from outfits where id = $1 and user_id = $2 and active",
    [outfitId, userId],
  );
  if (!outfit) return null;

  const profile = await queryOne<{ body_photo_path: string }>(
    "select body_photo_path from profiles where id = $1",
    [userId],
  );
  if (!profile?.body_photo_path) throw new NoSubjectError("Add a full-body photo to see the look.");

  const pieces = await query<OutfitPiece>(
    `select i.id, i.category, i.front_photo_path
     from outfit_items oi
     join items i on i.id = oi.item_id
     where oi.outfit_id = $1 and i.user_id = $2
     order by oi.position`,
    [outfitId, userId],
  );
  if (!pieces.length) throw new Error("This outfit has no pieces.");

  const lookKey = keyFor([profile.body_photo_path, ...pieces.map((piece) => `${piece.category}:${piece.front_photo_path}`)]);
  const cachedLook = await cached(`${lookKey}.jpg`);
  if (cachedLook) return cachedLook;

  const body = await bodyMatte(profile.body_photo_path);
  const garments = [];
  for (const piece of pieces) {
    garments.push({ category: piece.category, ...(await garmentImage(piece.front_photo_path)) });
  }
  const jpeg = await dressFigure(body, garments);
  await store(`${lookKey}.jpg`, jpeg);
  return jpeg;
}
