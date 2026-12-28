import type { NextRequest } from "next/server";
import { getSession } from "@/lib/data/auth";
import { ensurePreview } from "@/lib/data/previews";
import type { OutfitPreview } from "@/lib/events";

export const maxDuration = 180;

function fail(error: string, status: number) {
  return Response.json({ status: "failed", error } satisfies OutfitPreview, { status });
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/outfits/[id]/preview">) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("This request isn't allowed.", 403);

  const session = await getSession();
  if (!session) return fail("Your session has ended. Sign in again.", 401);

  const { id } = await ctx.params;
  const outfitId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(outfitId) || outfitId < 1) return fail("This outfit no longer exists.", 404);

  const body = (await request.json().catch(() => null)) as { retry?: unknown } | null;
  try {
    const preview = await ensurePreview(session.user.id, outfitId, body?.retry === true);
    if (!preview) return fail("This outfit no longer exists.", 404);
    return Response.json(preview);
  } catch (error) {
    console.error("Could not load outfit preview", error);
    return fail("Could not create this preview. Try again.", 500);
  }
}
