import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { WardrobeGrid } from "@/components/wardrobe/wardrobe-grid";
import { listItems } from "@/lib/data/items";
import { requireProfileRow } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Wardrobe" };

export default function WardrobePage() {
  return (
    <Page wide>
      <Wardrobe />
    </Page>
  );
}

async function Wardrobe() {
  const [, items] = await Promise.all([requireProfileRow(), listItems()]);
  return (
    <>
      <PageHeader
        eyebrow={`${items.length} ${items.length === 1 ? "piece" : "pieces"}`}
        title="Your wardrobe"
        action={
          items.length ? (
            <div className="hidden md:block">
              <ButtonLink href="/wardrobe/new" transitionTypes={["nav-forward"]}>
                <Plus className="size-4" /> Add piece
              </ButtonLink>
            </div>
          ) : null
        }
      />
      <WardrobeGrid items={items} />
    </>
  );
}
