import type { NextRequest } from "next/server";
import { getSession } from "@/lib/data/auth";
import { readPhoto } from "@/lib/data/photos";
import { getProfileRow } from "@/lib/data/profile";
import { NoSubjectError, removeBackground } from "@/lib/photos/background";
import { MAX_PHOTO_BYTES, PHOTO_TYPE } from "@/lib/storage";

export const maxDuration = 120;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("This request isn't allowed.", 403);

  const session = await getSession();
  if (!session) return fail("Your session has ended. Sign in again.", 401);

  const saved = request.nextUrl.searchParams.get("saved");
  try {
    let photo: Buffer;
    if (saved === "face" || saved === "body") {
      const profile = await getProfileRow();
      if (!profile) return fail("There's no saved photo yet.", 404);
      photo = await readPhoto(saved === "face" ? profile.face_photo_path : profile.body_photo_path);
    } else {
      if (request.headers.get("content-type") !== PHOTO_TYPE) return fail("This photo can't be read.", 415);
      if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES) return fail("This photo is too large.", 413);
      photo = Buffer.from(await request.arrayBuffer());
      if (photo.length === 0 || photo.length > MAX_PHOTO_BYTES) return fail("This photo can't be read.", 400);
    }
    const result = await removeBackground(photo);
    return new Response(new Uint8Array(result), {
      headers: { "content-type": PHOTO_TYPE, "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof NoSubjectError) return fail("Couldn't find a person in this photo.", 422);
    console.error("Could not remove background", error);
    return fail("Couldn't remove the background.", 500);
  }
}
