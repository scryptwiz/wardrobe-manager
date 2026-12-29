import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, MapPin, Thermometer } from "lucide-react";
import { EventTime } from "@/components/events/event-time";
import SpotlightCard from "@/components/react-bits/SpotlightCard/SpotlightCard";
import { ButtonLink } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { listEvents } from "@/lib/data/events";
import { requireProfileRow } from "@/lib/data/profile";
import { eventTypeLabel, type WardrobeEvent } from "@/lib/events";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <Page wide>
      <Events />
    </Page>
  );
}

function EventList({ title, events }: { title: string; events: WardrobeEvent[] }) {
  if (!events.length) return null;
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-sm font-medium text-muted">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <li key={event.id}>
            <SpotlightCard className="h-full p-5" intensity={0.16} spotlightColor="#ededed" grain={0} borderGlow={0.42}>
              <Link href={`/events/${event.id}`} transitionTypes={["nav-forward"]} className="block h-full">
                <p className="text-sm text-muted">{eventTypeLabel(event.type)}</p>
                <h3 className="mt-2 truncate text-lg font-medium">{event.name}</h3>
                <p className="mt-1 text-sm text-muted">
                  <EventTime iso={event.starts_at} />
                </p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  {event.location ? (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-4" strokeWidth={1.5} /> {event.location}
                    </span>
                  ) : null}
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <Thermometer className="size-4" strokeWidth={1.5} /> {Math.round(event.temperature_c)}°C
                  </span>
                </div>
              </Link>
            </SpotlightCard>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Events() {
  const [, { upcoming, past }] = await Promise.all([requireProfileRow(), listEvents()]);
  const hasEvents = upcoming.length + past.length > 0;

  return (
    <>
      <PageHeader
        eyebrow="Outfits for upcoming plans"
        title="Your events"
        action={
          hasEvents ? (
            <ButtonLink href="/events/new" transitionTypes={["nav-forward"]}>
              <CalendarPlus className="size-4" /> Plan an event
            </ButtonLink>
          ) : null
        }
      />
      {hasEvents ? (
        <>
          <EventList title="Upcoming" events={upcoming} />
          <EventList title="Past" events={past} />
        </>
      ) : (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-20 text-center">
          <CalendarPlus className="mb-4 size-8 text-muted" strokeWidth={1.5} />
          <h2 className="font-display text-2xl">No events yet</h2>
          <p className="mt-2 mb-6 max-w-sm text-sm text-muted">
            Plan an event and get three outfits from your own wardrobe, matched to the occasion and the weather
          </p>
          <ButtonLink href="/events/new" transitionTypes={["nav-forward"]}>
            Plan an event
          </ButtonLink>
        </div>
      )}
    </>
  );
}
