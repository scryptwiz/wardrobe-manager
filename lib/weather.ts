import "server-only";

export type Place = { name: string; latitude: number; longitude: number };
export type Forecast = { temperature: number; rainChance: number | null };

const HOUR = 60 * 60 * 1000;
const FORECAST_DAYS = 15;
const cache = new Map<string, { expires: number; value: unknown }>();

async function cachedJson<T>(url: string, ttl: number): Promise<T | null> {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const value = (await response.json()) as T;
    if (cache.size > 200) cache.clear();
    cache.set(url, { expires: Date.now() + ttl, value });
    return value;
  } catch (error) {
    console.error("Weather request failed", error);
    return null;
  }
}

type GeocodeResponse = {
  results?: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }[];
};

export async function findPlace(location: string): Promise<Place | null> {
  const [city, ...rest] = location.split(",").map((part) => part.trim());
  if (!city) return null;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&language=en&format=json`;
  const data = await cachedJson<GeocodeResponse>(url, 24 * HOUR);
  const results = data?.results ?? [];
  const hint = rest.join(" ").toLowerCase();
  const match =
    (hint && results.find((r) => [r.country, r.admin1].some((v) => v && hint.includes(v.toLowerCase())))) || results[0];
  if (!match) return null;
  return {
    name: [match.name, match.country].filter(Boolean).join(", ").slice(0, 120),
    latitude: match.latitude,
    longitude: match.longitude,
  };
}

type ForecastResponse = {
  hourly?: { time: string[]; temperature_2m: (number | null)[]; precipitation_probability: (number | null)[] };
};

export async function forecastAt(latitude: number, longitude: number, at: Date): Promise<Forecast | null> {
  const ahead = at.getTime() - Date.now();
  if (ahead < -24 * HOUR || ahead > FORECAST_DAYS * 24 * HOUR) return null;
  const day = at.toISOString().slice(0, 10);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(2)}&longitude=${longitude.toFixed(2)}` +
    `&hourly=temperature_2m,precipitation_probability&timezone=GMT&start_date=${day}&end_date=${day}`;
  const data = await cachedJson<ForecastResponse>(url, HOUR);
  const hourly = data?.hourly;
  if (!hourly) return null;
  const index = hourly.time.findIndex((t) => t === `${day}T${String(at.getUTCHours()).padStart(2, "0")}:00`);
  const temperature = index >= 0 ? hourly.temperature_2m[index] : null;
  if (temperature == null) return null;
  // Look across the next few hours, since events usually last a while.
  const rain = hourly.precipitation_probability.slice(index, index + 4).filter((v): v is number => v != null);
  return { temperature, rainChance: rain.length ? Math.round(Math.max(...rain)) : null };
}
