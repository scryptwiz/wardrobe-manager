import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Page } from "@/components/ui/page";
import { ItemDetail } from "@/components/wardrobe/item-detail";
import { getItem } from "@/lib/data/items";
import { requireProfileRow } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Piece" };

export default function ItemPage({ params }: PageProps<"/wardrobe/[id]">) {
  return (
    <Page wide>
      <ItemContent params={params} />
    </Page>
  );
}

async function ItemContent({ params }: { params: PageProps<"/wardrobe/[id]">["params"] }) {
  const { id } = await params;
  await requireProfileRow();
  const numericId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(numericId) || numericId < 1) notFound();
  const item = await getItem(numericId);
  if (!item) notFound();

  return (
    <>
      <Link
        href="/wardrobe"
        transitionTypes={["nav-back"]}
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-cream"
      >
        <ArrowLeft className="size-4" /> Wardrobe
      </Link>
      <ItemDetail key={item.id} item={item} />
    </>
  );
}
