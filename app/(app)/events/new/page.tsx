import type { Metadata } from "next";
import { EventForm } from "@/components/events/event-form";
import { Page, PageHeader } from "@/components/ui/page";
import { lastLocation, nextHour } from "@/lib/data/events";
import { requireProfileRow } from "@/lib/data/profile";
import { DEFAULT_LOCATION } from "@/lib/events";

export const metadata: Metadata = { title: "Plan an event" };

export default function NewEventPage() {
  return (
    <Page>
      <NewEvent />
    </Page>
  );
}

async function NewEvent() {
  const [profile, location, start] = await Promise.all([requireProfileRow(), lastLocation(), nextHour()]);
  return (
    <>
      <PageHeader eyebrow="New event" title="Plan an event" />
      <EventForm key={profile.id} defaultLocation={location ?? DEFAULT_LOCATION} defaultStart={start} />
    </>
  );
}
