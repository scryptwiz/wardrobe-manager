import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventDetail } from "@/components/events/event-detail";
import { Page } from "@/components/ui/page";
import { getEvent } from "@/lib/data/events";
import { getPreviews } from "@/lib/data/previews";
import { requireProfileRow } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Outfit suggestions" };

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <Page wide>
      <EventContent params={params} />
    </Page>
  );
}

async function EventContent({ params }: { params: PageProps<"/events/[id]">["params"] }) {
  const { id } = await params;
  const profile = await requireProfileRow();
  const numericId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(numericId) || numericId < 1) notFound();
  const data = await getEvent(numericId);
  if (!data) notFound();
  const previews = await getPreviews(profile, data.outfits);

  return (
    <>
      <Link
        href="/events"
        transitionTypes={["nav-back"]}
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-cream"
      >
        <ArrowLeft className="size-4" /> Events
      </Link>
      <EventDetail
        key={data.event.id}
        event={data.event}
        outfits={data.outfits}
        previews={previews}
        needsStyling={!profile.skin_tone && !profile.undertone && !profile.style}
      />
    </>
  );
}
