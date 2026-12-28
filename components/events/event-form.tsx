"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Choice, Rating } from "@/components/ui/choice";
import { Field, FormError, Input } from "@/components/ui/field";
import { createEvent } from "@/lib/actions/events";
import {
  EVENT_TYPES,
  eventSchema,
  INDOOR_CLIMATES,
  SETTINGS,
  type EventType,
  type IndoorClimate,
  type Setting,
} from "@/lib/events";
import { firstIssue } from "@/lib/wardrobe";

const subscribe = () => () => {};

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initialDraft(location: string) {
  return {
    name: "",
    type: "casual" as EventType,
    when: null as string | null,
    location,
    setting: "outdoor" as Setting,
    indoor_climate: "mild_ac" as IndoorClimate,
    formality: 2,
    temperature: "",
  };
}

export function EventForm({ defaultLocation, defaultStart }: { defaultLocation: string; defaultStart: string }) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [draft, setDraft] = useState(() => initialDraft(defaultLocation));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);
  const when = draft.when ?? (mounted ? toLocalInput(new Date(defaultStart)) : "");
  const type = EVENT_TYPES.find((t) => t.value === draft.type)!;
  const errorFor = (key: string) => (error?.field === key ? error.error : null);

  function update(patch: Partial<typeof draft>) {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const start = new Date(when);
    const parsed = eventSchema.safeParse({
      name: draft.name,
      type: draft.type,
      starts_at: Number.isNaN(start.getTime()) ? "" : start.toISOString(),
      location: draft.location,
      setting: draft.setting,
      indoor_climate: draft.setting === "indoor" ? draft.indoor_climate : null,
      formality: draft.formality,
      temperature_override: draft.temperature.trim() === "" ? null : Number(draft.temperature),
    });
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await createEvent(parsed.data);
      if (!result.ok) {
        setError(result);
        setSaving(false);
        return;
      }
      setDraft(initialDraft(draft.location));
      setSaving(false);
      router.push(`/events/${result.data.id}`, { transitionTypes: ["nav-forward"] });
    } catch {
      setError({ error: "Could not plan this event. Try again." });
      setSaving(false);
    }
  }

  const fields = ["name", "starts_at", "location", "temperature_override"];

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <Choice
        label="What's the occasion?"
        options={EVENT_TYPES}
        value={draft.type}
        onChange={(value) => {
          const next = EVENT_TYPES.find((t) => t.value === value);
          if (next) update({ type: next.value, formality: next.formality, setting: next.setting });
        }}
      />

      <Field label="Event name (optional)" error={errorFor("name")}>
        <Input
          value={draft.name}
          maxLength={80}
          placeholder={type.label}
          aria-invalid={Boolean(errorFor("name"))}
          onChange={(e) => update({ name: e.target.value })}
        />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="When" error={errorFor("starts_at")}>
          <Input
            type="datetime-local"
            value={when}
            aria-invalid={Boolean(errorFor("starts_at"))}
            onChange={(e) => update({ when: e.target.value })}
          />
        </Field>
        <Field label="Where" hint="A city, used for the weather forecast." error={errorFor("location")}>
          <Input
            value={draft.location}
            maxLength={120}
            placeholder="e.g. Lagos"
            aria-invalid={Boolean(errorFor("location"))}
            onChange={(e) => update({ location: e.target.value })}
          />
        </Field>
      </div>

      <Choice
        label="Setting"
        options={SETTINGS}
        value={draft.setting}
        onChange={(setting) => setting && update({ setting })}
      />

      {draft.setting === "indoor" ? (
        <Choice
          label="How does the room feel?"
          options={INDOOR_CLIMATES}
          value={draft.indoor_climate}
          onChange={(indoor_climate) => indoor_climate && update({ indoor_climate })}
        />
      ) : null}

      <Rating
        label="Dress code"
        low="Casual"
        high="Formal"
        value={draft.formality}
        clearable={false}
        onChange={(formality) => formality && update({ formality })}
      />

      <Field
        label="Temperature override (optional)"
        hint={
          draft.setting === "outdoor"
            ? "Leave blank to use the forecast for that time and place."
            : "Leave blank to go by how the room feels."
        }
        error={errorFor("temperature_override")}
      >
        <Input
          type="number"
          inputMode="decimal"
          step="0.5"
          placeholder="°C"
          value={draft.temperature}
          aria-invalid={Boolean(errorFor("temperature_override"))}
          onChange={(e) => update({ temperature: e.target.value })}
        />
      </Field>

      <FormError message={error && !fields.includes(error.field ?? "") ? error.error : null} />

      <Button type="submit" disabled={saving} className="w-full sm:w-auto">
        <Sparkles className="size-4" /> {saving ? "Putting outfits together…" : "Suggest outfits"}
      </Button>
    </form>
  );
}
