import type { NextRequest } from "next/server";
import { getSession } from "@/lib/data/auth";
import { getItem } from "@/lib/data/items";
import { readPhoto } from "@/lib/data/photos";
import { cutoutGarment, NoSubjectError } from "@/lib/photos/background";

export const maxDuration = 120;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail("Your session has ended. Sign in again.", 401);

  const { id } = await params;
  const itemId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(itemId) || itemId < 1) return fail("This piece no longer exists.", 404);

  try {
    const item = await getItem(itemId);
    if (!item) return fail("This piece no longer exists.", 404);
    const photo = await readPhoto(item.front_photo_path);
    const result = await cutoutGarment(photo);
    return new Response(new Uint8Array(result), {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
    });
  } catch (error) {
    if (error instanceof NoSubjectError) return fail("Couldn't find the clothing in this photo.", 422);
    console.error("Could not cut out garment", error);
    return fail("Couldn't prepare this piece.", 500);
  }
}
