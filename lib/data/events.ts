import "server-only";
import { query, queryOne } from "@/lib/db";
import type { Outfit, Verdict, WardrobeEvent } from "@/lib/events";
import { requireSession } from "./auth";
import { getItems } from "./items";

export type EventRow = Omit<WardrobeEvent, "starts_at"> & {
  starts_at: Date;
  latitude: number | null;
  longitude: number | null;
};

export const EVENT_COLUMNS =
  "id, name, type, starts_at, location, latitude, longitude, setting, indoor_climate, formality, temperature_override, temperature_c, temperature_source, rain_chance, notes";

function toEvent(row: EventRow): WardrobeEvent {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    starts_at: row.starts_at.toISOString(),
    location: row.location,
    setting: row.setting,
    indoor_climate: row.indoor_climate,
    formality: row.formality,
    temperature_override: row.temperature_override,
    temperature_c: row.temperature_c,
    temperature_source: row.temperature_source,
    rain_chance: row.rain_chance,
    notes: row.notes,
  };
}

export async function listEvents(): Promise<{ upcoming: WardrobeEvent[]; past: WardrobeEvent[] }> {
  const { user } = await requireSession();
  const rows = await query<EventRow>(
    `select ${EVENT_COLUMNS} from events where user_id = $1 order by starts_at desc limit 100`,
    [user.id],
  );
  const now = Date.now();
  return {
    upcoming: rows.filter((r) => r.starts_at.getTime() >= now).reverse().map(toEvent),
    past: rows.filter((r) => r.starts_at.getTime() < now).map(toEvent),
  };
}

export async function nextHour(): Promise<string> {
  await requireSession();
  const hour = 60 * 60 * 1000;
  return new Date(Math.ceil((Date.now() + 1) / hour) * hour).toISOString();
}

export async function lastLocation(): Promise<string | null> {
  const { user } = await requireSession();
  const row = await queryOne<{ location: string }>(
    "select location from events where user_id = $1 and location is not null and latitude is not null order by created_at desc limit 1",
    [user.id],
  );
  return row?.location ?? null;
}

export async function getEvent(id: number): Promise<{ event: WardrobeEvent; outfits: Outfit[] } | null> {
  const { user } = await requireSession();
  const row = await queryOne<EventRow>(`select ${EVENT_COLUMNS} from events where id = $1 and user_id = $2`, [
    id,
    user.id,
  ]);
  if (!row) return null;

  const outfits = await query<{
    id: number;
    rank: number;
    score: number;
    reason: string;
    verdict: Verdict | null;
    worn_at: Date | null;
    item_ids: number[];
  }>(
    `select o.id, o.rank, o.score, o.reason, f.verdict, f.worn_at,
       coalesce(array_agg(oi.item_id order by oi.position) filter (where oi.item_id is not null), '{}')::int8[] as item_ids
     from outfits o
     left join feedback f on f.outfit_id = o.id
     left join outfit_items oi on oi.outfit_id = o.id
     where o.event_id = $1 and o.user_id = $2 and o.active
     group by o.id, f.outfit_id
     order by o.rank`,
    [id, user.id],
  );

  const items = new Map((await getItems(outfits.flatMap((o) => o.item_ids.map(Number)))).map((i) => [i.id, i]));
  return {
    event: toEvent(row),
    outfits: outfits.map(({ item_ids, worn_at, ...outfit }) => ({
      ...outfit,
      worn_at: worn_at?.toISOString() ?? null,
      items: item_ids.flatMap((itemId) => items.get(Number(itemId)) ?? []),
    })),
  };
}
