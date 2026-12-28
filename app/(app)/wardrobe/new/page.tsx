import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/ui/page";
import { AddItemFlow } from "@/components/wardrobe/add-item-flow";
import { requireProfileRow } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Add a piece" };

export default function NewItemPage() {
  return (
    <Page>
      <NewItem />
    </Page>
  );
}

async function NewItem() {
  const profile = await requireProfileRow();
  return (
    <>
      <PageHeader eyebrow="New piece" title="Add to your wardrobe" />
      <AddItemFlow key={profile.id} />
    </>
  );
}
