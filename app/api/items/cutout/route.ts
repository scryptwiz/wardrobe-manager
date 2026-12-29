import type { NextRequest } from "next/server";
import { getSession } from "@/lib/data/auth";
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

  try {
    if (request.headers.get("content-type") !== PHOTO_TYPE) return fail("This photo can't be read.", 415);
    if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES) return fail("This photo is too large.", 413);
    const photo = Buffer.from(await request.arrayBuffer());
    if (photo.length === 0 || photo.length > MAX_PHOTO_BYTES) return fail("This photo can't be read.", 400);
    const result = await removeBackground(photo, "garment");
    return new Response(new Uint8Array(result), {
      headers: { "content-type": PHOTO_TYPE, "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof NoSubjectError) return fail("Couldn't find the clothing in this photo.", 422);
    console.error("Could not remove garment background", error);
    return fail("Couldn't remove the background.", 500);
  }
}
