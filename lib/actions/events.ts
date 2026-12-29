"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/auth";
import { EVENT_COLUMNS, type EventRow } from "@/lib/data/events";
import { query, queryOne, transaction, type Query } from "@/lib/db";
import {
  eventSchema,
  eventTypeLabel,
  resolveTemperature,
  type EventInput,
  type IndoorClimate,
  type Setting,
  type Verdict,
} from "@/lib/events";
import { suggestOutfits, type Piece, type SuggestionResult, type Wearer } from "@/lib/suggestions/engine";
import { firstIssue, type ActionResult } from "@/lib/wardrobe";
import { findPlace, forecastAt } from "@/lib/weather";

const SESSION_ENDED = { ok: false, error: "Your session has ended. Sign in again." } as const;
const MISSING = { ok: false, error: "This event no longer exists." } as const;
const idSchema = z.number().int().positive();

type Conditions = {
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  temperature_c: number;
  temperature_source: EventRow["temperature_source"];
  rain_chance: number | null;
  notes: string[];
};

async function conditionsFor(input: {
  location: string | null;
  latitude?: number | null;
  longitude?: number | null;
  setting: Setting;
  indoor_climate: IndoorClimate | null;
  temperature_override: number | null;
  starts_at: Date;
}): Promise<Conditions> {
  const notes: string[] = [];
  let place =
    input.location && input.latitude != null && input.longitude != null
      ? { name: input.location, latitude: input.latitude, longitude: input.longitude }
      : null;
  if (!place && input.location) place = await findPlace(input.location);

  const needsForecast =
    input.setting === "outdoor" || (input.indoor_climate === "no_ac" && input.temperature_override == null);
  const forecast = place && needsForecast ? await forecastAt(place.latitude, place.longitude, input.starts_at) : null;
  const { temperature, source } = resolveTemperature({
    override: input.temperature_override,
    setting: input.setting,
    climate: input.indoor_climate,
    forecast: forecast?.temperature ?? null,
  });

  if (input.setting === "outdoor" && input.location && !place) {
    notes.push(
      source === "default"
        ? `Couldn't find "${input.location}" for the forecast, so ${temperature}°C is assumed.`
        : `Couldn't find "${input.location}" for the forecast.`,
    );
  } else if (source === "default") {
    notes.push(`No forecast is available for that time, so ${temperature}°C is assumed. Set a temperature to change it.`);
  }

  return {
    location: place?.name ?? input.location,
    latitude: place?.latitude ?? null,
    longitude: place?.longitude ?? null,
    temperature_c: Math.round(temperature * 10) / 10,
    temperature_source: source,
    rain_chance: input.setting === "outdoor" ? (forecast?.rainChance ?? null) : null,
    notes,
  };
}

async function generate(
  userId: string,
  event: Pick<EventRow, "type" | "formality" | "setting" | "temperature_c" | "rain_chance" | "starts_at">,
  exclude: number[][] = [],
): Promise<SuggestionResult> {
  const [pieces, wearer, history] = await Promise.all([
    query<Piece>(
      "select id, name, category, colour, formality, warmth, rain_safe, fit, length, pattern, fabric, status from items where user_id = $1",
      [userId],
    ),
    queryOne<Wearer>(
      "select gender, height_cm, chest_cm, waist_cm, hip_cm, skin_tone, undertone, style from profiles where id = $1",
      [userId],
    ),
    query<{ item_ids: number[]; verdict: Verdict | null; worn_at: Date | null }>(
      `select f.verdict, f.worn_at, array_agg(oi.item_id)::int8[] as item_ids
       from feedback f join outfit_items oi on oi.outfit_id = f.outfit_id
       where f.user_id = $1 and (f.verdict is not null or f.worn_at is not null)
       group by f.outfit_id
       order by f.updated_at desc
       limit 300`,
      [userId],
    ),
  ]);

  return suggestOutfits({
    pieces,
    event: {
      type: event.type,
      formality: event.formality,
      setting: event.setting,
      temperature: event.temperature_c,
      rainChance: event.rain_chance,
      startsAt: event.starts_at,
    },
    wearer: wearer ?? {
      gender: null,
      height_cm: null,
      chest_cm: null,
      waist_cm: null,
      hip_cm: null,
      skin_tone: null,
      undertone: null,
      style: null,
    },
    history: history.map((h) => ({ itemIds: h.item_ids.map(Number), verdict: h.verdict, wornAt: h.worn_at })),
    exclude,
  });
}

async function saveOutfits(run: Query, userId: string, eventId: number, result: SuggestionResult) {
  for (const [index, outfit] of result.outfits.entries()) {
    const [row] = await run<{ id: number }>(
      "insert into outfits (user_id, event_id, rank, score, reason) values ($1, $2, $3, $4, $5) returning id",
      [userId, eventId, index + 1, outfit.score, outfit.reason],
    );
    await run(
      `insert into outfit_items (outfit_id, item_id, position)
       select $1, i.id, chosen.position
       from unnest($2::bigint[]) with ordinality as chosen (item_id, position)
       join items i on i.id = chosen.item_id and i.user_id = $3`,
      [row.id, outfit.itemIds, userId],
    );
  }
}

function revalidateEvent(id: number) {
  revalidatePath("/events");
  revalidatePath(`/events/${id}`);
}

export async function createEvent(input: EventInput): Promise<ActionResult<{ id: number }>> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  const userId = session.user.id;

  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const e = parsed.data;
  const starts_at = new Date(e.starts_at);
  const indoor_climate = e.setting === "indoor" ? (e.indoor_climate ?? "mild_ac") : null;

  try {
    const conditions = await conditionsFor({ ...e, indoor_climate, starts_at });
    const result = await generate(userId, { ...e, ...conditions, starts_at });
    const id = await transaction(async (run) => {
      const [row] = await run<{ id: number }>(
        `insert into events (user_id, name, type, starts_at, location, latitude, longitude, setting, indoor_climate,
           formality, temperature_override, temperature_c, temperature_source, rain_chance, notes)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) returning id`,
        [
          userId,
          e.name ?? eventTypeLabel(e.type),
          e.type,
          starts_at,
          conditions.location,
          conditions.latitude,
          conditions.longitude,
          e.setting,
          indoor_climate,
          e.formality,
          e.temperature_override,
          conditions.temperature_c,
          conditions.temperature_source,
          conditions.rain_chance,
          [...conditions.notes, ...result.notes],
        ],
      );
      await saveOutfits(run, userId, row.id, result);
      return row.id;
    });
    revalidatePath("/events");
    return { ok: true, data: { id } };
  } catch (error) {
    console.error("Could not create event", error);
    return { ok: false, error: "Could not plan this event. Try again." };
  }
}

export async function refreshSuggestions(id: number, temperatureOverride?: number | null): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  const userId = session.user.id;
  if (!idSchema.safeParse(id).success) return MISSING;

  if (temperatureOverride !== undefined) {
    const check = eventSchema.shape.temperature_override.safeParse(temperatureOverride);
    if (!check.success) return { ok: false, error: check.error.issues[0].message };
  }

  try {
    const event = await queryOne<EventRow>(`select ${EVENT_COLUMNS} from events where id = $1 and user_id = $2`, [
      id,
      userId,
    ]);
    if (!event) return MISSING;
    const override = temperatureOverride === undefined ? event.temperature_override : temperatureOverride;
    const conditions = await conditionsFor({ ...event, temperature_override: override });

    const current = await query<{ item_ids: number[] }>(
      `select array_agg(oi.item_id)::int8[] as item_ids
       from outfits o join outfit_items oi on oi.outfit_id = o.id
       where o.event_id = $1 and o.user_id = $2 and o.active
       group by o.id`,
      [id, userId],
    );
    const next = { ...event, ...conditions };
    // A plain refresh shows different outfits; a temperature change re-ranks everything.
    let result = await generate(
      userId,
      next,
      temperatureOverride === undefined ? current.map((c) => c.item_ids.map(Number)) : [],
    );
    if (!result.outfits.length && temperatureOverride === undefined && current.length) {
      result = await generate(userId, next);
    }

    await transaction(async (run) => {
      await run(
        `update events set location = $3, latitude = $4, longitude = $5, temperature_override = $6,
           temperature_c = $7, temperature_source = $8, rain_chance = $9, notes = $10
         where id = $1 and user_id = $2`,
        [
          id,
          userId,
          conditions.location,
          conditions.latitude,
          conditions.longitude,
          override,
          conditions.temperature_c,
          conditions.temperature_source,
          conditions.rain_chance,
          [...conditions.notes, ...result.notes],
        ],
      );
      await run(
        `delete from outfits o where o.event_id = $1 and o.user_id = $2 and o.active
           and not exists (select 1 from feedback f where f.outfit_id = o.id)`,
        [id, userId],
      );
      await run("update outfits set active = false where event_id = $1 and user_id = $2 and active", [id, userId]);
      await saveOutfits(run, userId, id, result);
    });
  } catch (error) {
    console.error("Could not refresh suggestions", error);
    return { ok: false, error: "Could not refresh the suggestions. Try again." };
  }

  revalidateEvent(id);
  return { ok: true, data: undefined };
}

export async function setFeedback(
  outfitId: number,
  feedback: { verdict: Verdict | null; worn: boolean },
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  const failed = { ok: false, error: "Could not save your choice." } as const;
  const parsed = z
    .object({ verdict: z.enum(["liked", "rejected"]).nullable(), worn: z.boolean() })
    .safeParse(feedback);
  if (!idSchema.safeParse(outfitId).success || !parsed.success) return failed;

  try {
    const outfit = await queryOne<{ event_id: number; starts_at: Date }>(
      `select o.event_id, e.starts_at from outfits o join events e on e.id = o.event_id
       where o.id = $1 and o.user_id = $2`,
      [outfitId, session.user.id],
    );
    if (!outfit) return failed;
    const { verdict, worn } = parsed.data;
    if (!verdict && !worn) {
      await query("delete from feedback where outfit_id = $1 and user_id = $2", [outfitId, session.user.id]);
    } else {
      await query(
        `insert into feedback (outfit_id, user_id, verdict, worn_at) values ($1, $2, $3, $4)
         on conflict (outfit_id) do update set verdict = excluded.verdict,
           worn_at = case when excluded.worn_at is null then null else coalesce(feedback.worn_at, excluded.worn_at) end`,
        [outfitId, session.user.id, verdict, worn ? outfit.starts_at : null],
      );
    }
    revalidateEvent(outfit.event_id);
  } catch (error) {
    console.error("Could not save feedback", error);
    return failed;
  }
  return { ok: true, data: undefined };
}

export async function deleteEvent(id: number): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return SESSION_ENDED;
  if (!idSchema.safeParse(id).success) return MISSING;
  try {
    const row = await queryOne("delete from events where id = $1 and user_id = $2 returning id", [id, session.user.id]);
    if (!row) return MISSING;
  } catch (error) {
    console.error("Could not delete event", error);
    return { ok: false, error: "Could not delete this event. Try again." };
  }
  revalidatePath("/events");
  return { ok: true, data: undefined };
}
