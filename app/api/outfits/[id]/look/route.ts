import type { NextRequest } from "next/server";
import { getSession } from "@/lib/data/auth";
import { NoSubjectError } from "@/lib/photos/background";
import { renderOutfitLook } from "@/lib/photos/look";

export const maxDuration = 120;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return fail("Your session has ended. Sign in again.", 401);

  const { id } = await params;
  const outfitId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(outfitId) || outfitId < 1) return fail("This outfit no longer exists.", 404);

  try {
    const look = await renderOutfitLook(session.user.id, outfitId);
    if (!look) return fail("This outfit no longer exists.", 404);
    return new Response(new Uint8Array(look), {
      headers: { "content-type": "image/jpeg", "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof NoSubjectError) return fail(error.message || "Couldn't find a person in this photo.", 422);
    console.error("Could not dress this outfit", error);
    return fail("Couldn't put this look together.", 500);
  }
}
