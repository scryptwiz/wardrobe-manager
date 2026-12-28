import { z } from "zod";
import type { Item } from "./wardrobe";

export const EVENT_TYPES = [
  { value: "casual", label: "Casual", formality: 2, setting: "outdoor" },
  { value: "work", label: "Work", formality: 3, setting: "indoor" },
  { value: "date", label: "Date", formality: 3, setting: "indoor" },
  { value: "party", label: "Party", formality: 3, setting: "indoor" },
  { value: "wedding", label: "Wedding", formality: 4, setting: "outdoor" },
  { value: "church", label: "Church", formality: 4, setting: "indoor" },
  { value: "formal", label: "Formal", formality: 5, setting: "indoor" },
  { value: "sport", label: "Sport", formality: 1, setting: "outdoor" },
] as const;

export type EventType = (typeof EVENT_TYPES)[number]["value"];

export const SETTINGS = [
  { value: "outdoor", label: "Outdoor" },
  { value: "indoor", label: "Indoor" },
] as const;

export type Setting = (typeof SETTINGS)[number]["value"];

export const INDOOR_CLIMATES = [
  { value: "strong_ac", label: "Strong AC", temperature: 17 },
  { value: "mild_ac", label: "Mild AC", temperature: 22 },
  { value: "no_ac", label: "No AC", temperature: 28 },
] as const;

export type IndoorClimate = (typeof INDOOR_CLIMATES)[number]["value"];

export type TemperatureSource = "manual" | "forecast" | "indoor" | "default";

export const DEFAULT_LOCATION = "Lagos";
export const DEFAULT_TEMPERATURE = 26;
export const RAIN_LIKELY = 50;

export function eventTypeLabel(type: EventType) {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? type;
}

export const eventSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "Keep the event name under 80 characters.")
    .nullable()
    .transform((value) => value || null),
  type: z.enum(EVENT_TYPES.map((t) => t.value) as [EventType, ...EventType[]], { error: "Choose an event type." }),
  starts_at: z.iso.datetime({ offset: true, error: "Choose when the event starts." }),
  location: z
    .string()
    .trim()
    .max(120, "Keep the location under 120 characters.")
    .nullable()
    .transform((value) => value || null),
  setting: z.enum(["indoor", "outdoor"]),
  indoor_climate: z.enum(["strong_ac", "mild_ac", "no_ac"]).nullable(),
  formality: z.number().int().min(1).max(5),
  temperature_override: z
    .number({ error: "Enter a temperature in °C." })
    .min(-30, "Enter a temperature between -30 and 50 °C.")
    .max(50, "Enter a temperature between -30 and 50 °C.")
    .nullable(),
});

export type EventInput = z.input<typeof eventSchema>;

export type WardrobeEvent = {
  id: number;
  name: string;
  type: EventType;
  starts_at: string;
  location: string | null;
  setting: Setting;
  indoor_climate: IndoorClimate | null;
  formality: number;
  temperature_override: number | null;
  temperature_c: number;
  temperature_source: TemperatureSource;
  rain_chance: number | null;
  notes: string[];
};

export type Verdict = "liked" | "rejected";

export type OutfitPreview =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "ready"; url: string }
  | { status: "failed"; error: string }
  | { status: "unavailable"; error: string };

export type Outfit = {
  id: number;
  rank: number;
  score: number;
  reason: string;
  items: Item[];
  verdict: Verdict | null;
  worn_at: string | null;
};

export function resolveTemperature({
  override,
  setting,
  climate,
  forecast,
}: {
  override: number | null;
  setting: Setting;
  climate: IndoorClimate | null;
  forecast: number | null;
}): { temperature: number; source: TemperatureSource } {
  if (override != null) return { temperature: override, source: "manual" };
  if (setting === "indoor") {
    const room = INDOOR_CLIMATES.find((c) => c.value === (climate ?? "mild_ac"))!;
    // Without AC the room follows the weather outside.
    const temperature = room.value === "no_ac" && forecast != null ? forecast : room.temperature;
    return { temperature, source: "indoor" };
  }
  if (forecast != null) return { temperature: forecast, source: "forecast" };
  return { temperature: DEFAULT_TEMPERATURE, source: "default" };
}
