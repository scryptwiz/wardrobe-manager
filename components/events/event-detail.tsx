"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CalendarDays, CloudRain, MapPin, Shirt, Shuffle, Thermometer, Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError, inputClass } from "@/components/ui/field";
import { deleteEvent, refreshSuggestions } from "@/lib/actions/events";
import {
  eventTypeLabel,
  INDOOR_CLIMATES,
  type Outfit,
  type OutfitPreview,
  type TemperatureSource,
  type WardrobeEvent,
} from "@/lib/events";
import { EventTime } from "./event-time";
import { OutfitCard } from "./outfit-card";

const SOURCES: Record<TemperatureSource, string> = {
  manual: "set by you",
  forecast: "forecast",
  indoor: "indoors",
  default: "assumed",
};

export function EventDetail({
  event,
  outfits,
  needsStyling,
  previews,
}: {
  event: WardrobeEvent;
  outfits: Outfit[];
  needsStyling: boolean;
  previews: { enabled: boolean; bodyUrl: string | null; version: string; byOutfit: Record<number, OutfitPreview> };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [temperature, setTemperature] = useState(event.temperature_override?.toString() ?? "");

  function refresh(override?: number | null) {
    setError(null);
    startTransition(async () => {
      const result = override === undefined ? await refreshSuggestions(event.id) : await refreshSuggestions(event.id, override);
      if (!result.ok) setError(result.error);
    });
  }

  function applyTemperature(e: React.FormEvent) {
    e.preventDefault();
    const value = temperature.trim() === "" ? null : Number(temperature);
    if (value != null && (Number.isNaN(value) || value < -30 || value > 50)) {
      setError("Enter a temperature between -30 and 50 °C.");
      return;
    }
    refresh(value);
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteEvent(event.id);
      if (result.ok) router.replace("/events");
      else setError(result.error);
    });
  }

  const climate = INDOOR_CLIMATES.find((c) => c.value === event.indoor_climate)?.label;
  const facts = [
    { icon: CalendarDays, value: <EventTime iso={event.starts_at} /> },
    ...(event.location ? [{ icon: MapPin, value: event.location }] : []),
    {
      icon: Thermometer,
      value: `${Math.round(event.temperature_c)}°C · ${event.temperature_source === "indoor" && climate ? climate : SOURCES[event.temperature_source]}`,
    },
    ...(event.rain_chance != null ? [{ icon: CloudRain, value: `${event.rain_chance}% chance of rain` }] : []),
    { icon: Shirt, value: `Dress code ${event.formality} / 5` },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-3 text-sm text-muted">
            <span className="h-px w-8 bg-line" />
            {eventTypeLabel(event.type)} · {event.setting === "indoor" ? "Indoor" : "Outdoor"}
          </p>
          <h1 className="font-display text-3xl leading-tight break-words sm:text-4xl">{event.name}</h1>
        </div>
        <Button variant="secondary" onClick={() => refresh()} disabled={pending}>
          <Shuffle className="size-4" /> {pending ? "Working…" : "Show other outfits"}
        </Button>
      </header>

      <ul className="flex flex-wrap gap-2">
        {facts.map(({ icon: Icon, value }, i) => (
          <li key={i} className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm">
            <Icon className="size-4 text-muted" strokeWidth={1.5} />
            {value}
          </li>
        ))}
      </ul>

      <form onSubmit={applyTemperature} noValidate className="flex max-w-md items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          aria-label="Temperature override in °C"
          placeholder="Override temperature (°C)"
          value={temperature}
          onChange={(e) => setTemperature(e.target.value)}
          className={`${inputClass} min-w-0 flex-1`}
        />
        <Button type="submit" variant="secondary" disabled={pending} className="min-h-12 shrink-0">
          Apply
        </Button>
      </form>

      {event.notes.length ? (
        <ul className="space-y-1 rounded-lg border border-line bg-raised px-4 py-3 text-sm">
          {event.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}

      {needsStyling ? (
        <p className="text-sm text-muted">
          Add your skin tone and style in{" "}
          <Link href="/profile" className="text-cream underline-offset-4 hover:underline">
            your profile
          </Link>{" "}
          for more personal suggestions.
        </p>
      ) : null}

      <FormError message={error} />

      {outfits.length ? (
        <ul className={`grid gap-4 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${pending ? "opacity-60" : ""}`}>
          {outfits.map((outfit, i) => (
            <motion.li
              key={outfit.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            >
              <OutfitCard
                key={`${previews.version}|${outfit.items.map((item) => `${item.id}:${item.category}`).join(",")}`}
                outfit={outfit}
                preview={previews.byOutfit[outfit.id] ?? { status: "idle" }}
                previewEnabled={previews.enabled}
                bodyUrl={previews.bodyUrl}
              />
            </motion.li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <Shirt className="mb-4 size-8 text-muted" strokeWidth={1.5} />
          <h2 className="font-display text-2xl">No outfits yet</h2>
          <p className="mt-2 mb-6 max-w-xs text-sm text-muted">Add a few more pieces, then refresh the suggestions</p>
          <ButtonLink href="/wardrobe/new">Add a piece</ButtonLink>
        </div>
      )}

      <div className="border-t border-line/70 pt-6">
        {confirming ? (
          <div className="max-w-md rounded-xl border border-danger/40 bg-danger/10 p-5">
            <p className="mb-4 text-sm">Delete this event? Your likes and worn outfits from it will be forgotten too.</p>
            <div className="flex gap-3">
              <Button variant="danger" onClick={remove} disabled={pending}>
                Delete event
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" /> Delete event
          </Button>
        )}
      </div>
    </div>
  );
}
