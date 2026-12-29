import { RAIN_LIKELY, type EventType, type Setting, type Verdict } from "../events";
import {
  CATEGORIES,
  COLOURS,
  type Category,
  type Fabric,
  type Gender,
  type ItemDetails,
  type ItemStatus,
  type SkinTone,
  type Style,
  type Undertone,
} from "../wardrobe";

export type Piece = ItemDetails & { id: number; status: ItemStatus };

export type SuggestionEvent = {
  type: EventType;
  formality: number;
  setting: Setting;
  temperature: number;
  rainChance: number | null;
  startsAt: Date;
};

export type Wearer = {
  gender: Gender | null;
  height_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  skin_tone: SkinTone | null;
  undertone: Undertone | null;
  style: Style | null;
};

export type History = {
  itemIds: number[];
  verdict: Verdict | null;
  wornAt: Date | null;
};

export type Suggestion = { itemIds: number[]; score: number; reason: string };

export type SuggestionResult = { outfits: Suggestion[]; notes: string[] };

type Band = { warmth: number; maxWarmth: number; layer: "none" | "formal" | "optional" | "required"; label: string };

export function temperatureBand(temperature: number, setting: Setting = "outdoor"): Band {
  if (temperature >= 30) return { warmth: 1, maxWarmth: 3, layer: "none", label: "Light pieces for the heat" };
  if (temperature >= 24) return { warmth: 2, maxWarmth: 4, layer: "formal", label: "Light pieces for warm weather" };
  if (temperature >= 18) return { warmth: 3, maxWarmth: 5, layer: "optional", label: "Medium warmth for mild weather" };
  if (setting === "indoor" && temperature >= 15) {
    return { warmth: 3, maxWarmth: 5, layer: "required", label: "A layer for the cool room" };
  }
  return { warmth: temperature < 10 ? 5 : 4, maxWarmth: 5, layer: "required", label: "Warm layers for the cold" };
}

const NEUTRALS = new Set(["Black", "White", "Grey", "Navy", "Beige", "Brown"]);
const WARM = new Set(["Beige", "Brown", "Olive", "Orange", "Yellow", "Red", "Green"]);
const COOL = new Set(["Navy", "Blue", "Purple", "Pink", "Burgundy", "Grey", "Black", "White"]);
const FORMAL_FABRICS = new Set<Fabric>(["wool", "silk", "leather"]);
const EASY_FABRICS = new Set<Fabric>(["denim", "synthetic", "cotton", "knit"]);

const TONE_FAVOURITES: Record<SkinTone, string[]> = {
  fair: ["Navy", "Burgundy", "Green", "Blue", "Black", "Purple"],
  light: ["Navy", "Blue", "Green", "Burgundy", "Olive", "Red"],
  medium: ["Olive", "Navy", "Burgundy", "White", "Blue", "Green"],
  tan: ["White", "Olive", "Navy", "Orange", "Blue", "Green"],
  deep: ["White", "Yellow", "Orange", "Blue", "Red", "Beige", "Pink"],
  rich: ["White", "Yellow", "Orange", "Blue", "Red", "Pink", "Beige", "Green"],
};

const HEX = new Map<string, string>(COLOURS.map((c) => [c.name, c.hex]));

function rgbOf(colour: string | null) {
  const hex = colour ? HEX.get(colour) : undefined;
  if (!hex?.startsWith("#")) return null;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function luminance(colour: string | null) {
  const rgb = rgbOf(colour);
  if (!rgb) return null;
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function hueOf(colour: string | null) {
  const rgb = rgbOf(colour);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.08) return null;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function hueGap(a: number, b: number) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function isPatterned(piece: Piece) {
  return piece.pattern ? piece.pattern !== "solid" : piece.colour === "Multicolour";
}

function isNeutral(piece: Piece) {
  return piece.colour != null && NEUTRALS.has(piece.colour);
}

const DAY = 24 * 60 * 60 * 1000;
const POOL_GAP = 0.08;
const POOL_MIN = 8;
const POOL_MAX = 24;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0.5);

function key(ids: number[]) {
  return [...ids].sort((a, b) => a - b).join("-");
}

function pairs(ids: number[]) {
  const sorted = [...ids].sort((a, b) => a - b);
  return sorted.flatMap((a, i) => sorted.slice(i + 1).map((b) => `${a}-${b}`));
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seedOf(event: SuggestionEvent, pieces: Piece[], exclude: number[][]) {
  let hash = event.startsAt.getTime() >>> 0;
  hash ^= event.type.length * 2654435761;
  for (const piece of pieces) hash = Math.imul(hash ^ piece.id, 16777619);
  for (const ids of exclude) for (const id of ids) hash = Math.imul(hash ^ id, 2246822519);
  return hash >>> 0;
}

function learn(history: History[], startsAt: Date) {
  const item = new Map<number, number>();
  const pair = new Map<string, number>();
  const outfit = new Map<string, number>();
  const lastWorn = new Map<number, number>();
  const bump = <K>(map: Map<K, number>, k: K, by: number) => map.set(k, (map.get(k) ?? 0) + by);

  for (const entry of history) {
    const signal = entry.verdict === "rejected" ? -1 : entry.verdict === "liked" || entry.wornAt ? 1 : 0;
    if (signal) {
      for (const id of entry.itemIds) bump(item, id, signal * 0.08);
      for (const p of pairs(entry.itemIds)) bump(pair, p, signal * 0.15);
      bump(outfit, key(entry.itemIds), signal);
    }
    if (entry.wornAt) {
      const days = Math.abs(startsAt.getTime() - entry.wornAt.getTime()) / DAY;
      for (const id of entry.itemIds) lastWorn.set(id, Math.min(lastWorn.get(id) ?? Infinity, days));
    }
  }
  return { item, pair, outfit, lastWorn };
}

function fitsOccasion(piece: Piece, event: SuggestionEvent) {
  if (event.type === "work") {
    if (piece.formality === 1) return false;
    if (piece.category === "bottom" && piece.length === "short") return false;
    if (piece.fit === "relaxed" && (piece.formality ?? 3) <= 2) return false;
    if (piece.fabric === "synthetic" && (piece.formality ?? 3) <= 2) return false;
  }
  if (event.type === "sport") {
    if (piece.formality != null && piece.formality > 2) return false;
    if (piece.category !== "shoes" && piece.warmth != null && piece.warmth >= 4) return false;
    if (piece.fabric && FORMAL_FABRICS.has(piece.fabric)) return false;
  }
  if ((event.type === "wedding" || event.type === "formal" || event.type === "church") && piece.formality === 1) {
    return false;
  }
  return true;
}

export function suggestOutfits({
  pieces,
  event,
  wearer,
  history = [],
  exclude = [],
  count = 3,
}: {
  pieces: Piece[];
  event: SuggestionEvent;
  wearer: Wearer;
  history?: History[];
  exclude?: number[][];
  count?: number;
}): SuggestionResult {
  const notes: string[] = [];
  const band = temperatureBand(event.temperature, event.setting);
  const rainy = event.setting === "outdoor" && (event.rainChance ?? 0) >= RAIN_LIKELY;
  const taste = learn(history, event.startsAt);
  const excluded = new Set(exclude.map(key));
  const clean = pieces.filter((p) => p.status === "clean");

  const formalityMatch = (p: Piece) => (p.formality == null ? 0.55 : clamp(1 - Math.abs(p.formality - event.formality) * 0.3));
  const warmthMatch = (p: Piece) => {
    if (p.warmth == null) return 0.55;
    // Shoes matter less for warmth than the clothes on the body.
    const weight = p.category === "shoes" ? 0.12 : 0.25;
    return clamp(1 - Math.abs(p.warmth - band.warmth) * weight);
  };
  const freshness = (p: Piece) => {
    const days = taste.lastWorn.get(p.id);
    if (days == null || days >= 7) return 1;
    const penalty = p.category === "shoes" ? 0.4 : 1;
    return 1 - penalty * (1 - days / 7);
  };
  const liking = (p: Piece) => clamp(0.5 + (taste.item.get(p.id) ?? 0));

  const fitsEvent = (p: Piece) => p.formality == null || Math.abs(p.formality - event.formality) <= 1;
  const fitsWeather = (p: Piece) => p.category === "shoes" || p.warmth == null || p.warmth <= band.maxWarmth;
  const fitsRain = (p: Piece) => !(rainy && p.category === "shoes" && !p.rain_safe);

  const slots = {} as Record<Category, Piece[]>;
  for (const { value, plural } of CATEGORIES) {
    const all = clean.filter((p) => p.category === value);
    let kept = all.filter((p) => fitsEvent(p) && fitsOccasion(p, event) && fitsWeather(p) && fitsRain(p));
    if (all.length && !kept.length) {
      kept = all.filter((p) => fitsOccasion(p, event) && fitsWeather(p) && fitsRain(p));
      if (!kept.length) kept = all.filter((p) => fitsWeather(p) && fitsRain(p));
      if (!kept.length) kept = all;
      if (value !== "outer_layer" && value !== "one_piece") {
        notes.push(`No ${plural.toLowerCase()} closely match this event, so the nearest options are used.`);
      }
    }
    const rank = (p: Piece) => formalityMatch(p) * 2 + warmthMatch(p) + freshness(p) + liking(p);
    slots[value] = kept.sort((a, b) => rank(b) - rank(a) || a.id - b.id);
  }

  const shoes: (Piece | null)[] = slots.shoes.length ? slots.shoes : [null];
  const bases: Piece[][] = [];
  for (const top of slots.top) for (const bottom of slots.bottom) bases.push([top, bottom]);
  for (const one of slots.one_piece) bases.push([one]);

  if (!bases.length) {
    return { outfits: [], notes: ["Add a clean top and bottom, or a one-piece, to get outfit suggestions."] };
  }
  if (!slots.shoes.length) notes.push("Add some shoes to complete these outfits.");

  let layers: (Piece | null)[] = [null];
  const outer = slots.outer_layer;
  if (band.layer === "required" && event.setting === "indoor" && event.temperature >= 15) {
    layers = [null, ...outer.filter((p) => (p.warmth ?? 3) <= 4)];
  } else if (band.layer === "required") {
    if (outer.length) layers = outer;
    else notes.push("It's cold, and there's no clean outer layer to add.");
  } else if (band.layer === "optional" || (band.layer === "formal" && event.formality >= 4)) {
    layers = [null, ...outer];
  } else if (rainy) {
    layers = [null, ...outer.filter((p) => p.rain_safe)];
  }

  const candidates: { pieces: Piece[]; score: number; parts: Parts }[] = [];
  for (const base of bases) {
    for (const shoe of shoes) {
      for (const layer of layers) {
        const outfit = [...base, ...(shoe ? [shoe] : []), ...(layer ? [layer] : [])];
        const ids = outfit.map((p) => p.id);
        const id = key(ids);
        if (excluded.has(id) || (taste.outfit.get(id) ?? 0) < 0) continue;
        const parts = scoreOutfit(outfit, { event, wearer, band, rainy, taste, formalityMatch, warmthMatch, freshness, liking });
        candidates.push({ pieces: outfit, score: parts.total, parts });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score || key(a.pieces.map((p) => p.id)).localeCompare(key(b.pieces.map((p) => p.id))));

  const best = candidates[0]?.score ?? 0;
  const near = candidates.filter((c) => c.score >= best - POOL_GAP);
  const pool = (near.length >= Math.min(POOL_MIN, candidates.length) ? near : candidates.slice(0, Math.min(POOL_MIN, candidates.length))).slice(
    0,
    POOL_MAX,
  );
  const random = mulberry32(seedOf(event, pieces, exclude));
  const chosen: typeof pool = [];
  const pickFrom = (source: typeof pool) => {
    const remaining = [...source];
    while (chosen.length < count && remaining.length) {
      const eligible = remaining.filter((candidate) => chosen.every((c) => overlapOf(c.pieces, candidate.pieces) < 0.75));
      if (!eligible.length) break;
      const weights = eligible.map((candidate) => {
        const overlap = chosen.reduce((sum, c) => sum + overlapOf(c.pieces, candidate.pieces), 0);
        return Math.max(0.02, candidate.score - overlap * 0.2) ** 4;
      });
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      let ticket = random() * total;
      let picked = eligible[eligible.length - 1];
      for (let i = 0; i < eligible.length; i++) {
        ticket -= weights[i];
        if (ticket <= 0) {
          picked = eligible[i];
          break;
        }
      }
      chosen.push(picked);
      remaining.splice(remaining.indexOf(picked), 1);
    }
  };
  pickFrom(pool);
  if (chosen.length < count) pickFrom(candidates.filter((c) => !chosen.includes(c)));
  chosen.sort((a, b) => b.score - a.score);

  if (chosen.length < count) {
    notes.push(
      chosen.length
        ? `Only ${chosen.length} distinct ${chosen.length === 1 ? "outfit fits" : "outfits fit"} this event right now.`
        : "No more outfits fit this event right now.",
    );
  }

  return {
    outfits: chosen.map((c) => ({
      itemIds: c.pieces.map((p) => p.id),
      score: Math.round(clamp(c.score) * 100),
      reason: explain(c.pieces, c.parts, event, band, rainy),
    })),
    notes,
  };
}

/** Share of the visible clothing two outfits have in common. Shoes count for less. */
function overlapOf(a: Piece[], b: Piece[]) {
  const weight = (p: Piece) => (p.category === "shoes" ? 0.3 : 1);
  const ids = new Set(a.map((p) => p.id));
  const total = Math.min(
    a.reduce((s, p) => s + weight(p), 0),
    b.reduce((s, p) => s + weight(p), 0),
  );
  return b.filter((p) => ids.has(p.id)).reduce((s, p) => s + weight(p), 0) / total;
}

type Parts = {
  total: number;
  formality: number;
  warmth: number;
  harmony: number;
  personal: number;
  personalReason: string | null;
  liked: boolean;
};

type Context = {
  event: SuggestionEvent;
  wearer: Wearer;
  band: Band;
  rainy: boolean;
  taste: ReturnType<typeof learn>;
  formalityMatch: (p: Piece) => number;
  warmthMatch: (p: Piece) => number;
  freshness: (p: Piece) => number;
  liking: (p: Piece) => number;
};

function colourRelation(outfit: Piece[]) {
  const accents = outfit.filter((p) => p.colour && !isNeutral(p));
  if (accents.length <= 1) return 0.08;
  const hues = accents.map((p) => hueOf(p.colour)).filter((h): h is number => h != null);
  if (hues.length < 2) return 0;
  const gap = hueGap(hues[0], hues[1]);
  if (gap <= 40) return 0.1;
  if (gap >= 150) return 0.06;
  if (gap >= 70 && gap <= 110) return -0.08;
  return -0.02;
}

function fabricHarmony(outfit: Piece[], event: SuggestionEvent) {
  const fabrics = outfit.flatMap((p) => (p.fabric ? [p.fabric] : []));
  if (!fabrics.length) return 0.55;
  let score = 0.72;
  const formal = fabrics.filter((f) => FORMAL_FABRICS.has(f)).length;
  const easy = fabrics.filter((f) => EASY_FABRICS.has(f)).length;
  if (formal && easy && event.formality >= 3) score -= 0.28;
  if (outfit.some((p) => p.fabric === "synthetic") && event.formality >= 4) score -= 0.18;
  if (outfit.some((p) => p.fabric === "silk") && outfit.some((p) => p.fabric === "denim")) score -= 0.12;
  if (fabrics.every((f) => f === fabrics[0])) score += 0.08;
  if (event.type === "sport" && fabrics.every((f) => f === "synthetic" || f === "knit" || f === "cotton")) score += 0.1;
  if (event.type === "work" && fabrics.some((f) => f === "wool" || f === "cotton" || f === "linen")) score += 0.06;
  return clamp(score);
}

function harmonyOf(outfit: Piece[], event: SuggestionEvent) {
  const coloured = outfit.filter((p) => p.colour);
  if (!coloured.length) return 0.55;
  const accents = new Set(coloured.filter((p) => !isNeutral(p)).map((p) => p.colour));
  let score = accents.size <= 1 ? 0.9 : accents.size === 2 ? 0.6 : 0.3;
  score += colourRelation(outfit);
  if (outfit.filter(isPatterned).length > 1) score -= 0.3;
  const formalities = outfit.flatMap((p) => (p.formality == null ? [] : [p.formality]));
  if (formalities.length > 1 && Math.max(...formalities) - Math.min(...formalities) > 2) score -= 0.2;
  score = score * 0.78 + fabricHarmony(outfit, event) * 0.22;
  return clamp(score);
}

function personalFit(outfit: Piece[], wearer: Wearer) {
  const top = outfit.find((p) => p.category === "top" || p.category === "one_piece")!;
  const bottom = outfit.find((p) => p.category === "bottom");
  const layer = outfit.find((p) => p.category === "outer_layer");
  const nudges: { value: number; reason: string }[] = [];
  const add = (value: number, reason: string) => nudges.push({ value, reason });

  const nearFace = [top, layer].filter((p): p is Piece => Boolean(p?.colour));
  if (wearer.skin_tone && nearFace.length) {
    const favourites = TONE_FAVOURITES[wearer.skin_tone];
    const hits = nearFace.filter((p) => favourites.includes(p.colour!)).length;
    add(hits ? 0.12 * hits : -0.04, "colours that flatter your skin tone");
  }
  if (wearer.undertone && wearer.undertone !== "neutral" && nearFace.length) {
    const palette = wearer.undertone === "warm" ? WARM : COOL;
    const hits = nearFace.filter((p) => palette.has(p.colour!)).length;
    add(hits ? 0.08 * hits : -0.05, `tones that suit your ${wearer.undertone} undertone`);
  }

  if (wearer.height_cm) {
    const reference = wearer.gender === "female" ? 163 : 176;
    const topL = luminance(top.colour);
    const bottomL = bottom ? luminance(bottom.colour) : null;
    const contrast = topL != null && bottomL != null ? Math.abs(topL - bottomL) : null;
    if (wearer.height_cm < reference - 8) {
      if (contrast != null) add(contrast < 0.3 ? 0.1 : -0.06, "a low-contrast line that lengthens your frame");
      if (layer?.length === "long") add(-0.1, "");
      if (top.fit === "relaxed" && bottom?.fit === "relaxed") add(-0.1, "");
    } else if (wearer.height_cm > reference + 8) {
      if (contrast != null) add(contrast >= 0.3 ? 0.08 : 0, "a contrast that balances your height");
      if (layer?.length === "long") add(0.08, "a long layer that suits your height");
    }
  }

  const { chest_cm: chest, waist_cm: waist, hip_cm: hip } = wearer;
  if (waist && (chest || hip)) {
    const frame = Math.max(chest ?? 0, hip ?? 0);
    if (waist / frame > 0.92) {
      if (top.fit === "slim") add(-0.12, "");
      if (top.fit === "regular" || top.fit === "relaxed") add(0.1, "a comfortable cut through the middle");
      if (isPatterned(top) && top.pattern === "printed") add(-0.05, "");
    } else if (waist / frame < 0.8) {
      if (top.fit === "slim" || top.fit === "regular") add(0.08, "a cut that follows your build");
    }
    if (chest && hip && hip - chest > 6 && top.colour && bottom?.colour) {
      const t = luminance(top.colour);
      const b = luminance(bottom.colour);
      if (t != null && b != null && t > b) add(0.08, "a lighter top over a darker bottom");
    }
  }

  if (wearer.style) {
    const accents = outfit.filter((p) => p.colour && !isNeutral(p)).length;
    const patterned = outfit.filter(isPatterned).length;
    if (wearer.style === "minimal") add(accents <= 1 && !patterned ? 0.12 : -0.08, "your minimal style");
    if (wearer.style === "bold") add(accents >= 1 || patterned ? 0.12 : -0.05, "your bold style");
    if (wearer.style === "classic") add(accents <= 1 && top.fit !== "relaxed" ? 0.1 : -0.05, "your classic style");
    if (wearer.style === "relaxed") add(outfit.some((p) => p.fit === "relaxed") ? 0.12 : 0, "your relaxed style");
  }

  const best = nudges.filter((n) => n.value > 0).sort((a, b) => b.value - a.value)[0];
  return { value: clamp(0.5 + nudges.reduce((s, n) => s + n.value, 0)), reason: best?.reason ?? null };
}

function scoreOutfit(outfit: Piece[], ctx: Context): Parts {
  const { event, band, rainy, taste } = ctx;
  const ids = outfit.map((p) => p.id);
  const formality = average(outfit.map(ctx.formalityMatch));
  let warmth = average(outfit.map(ctx.warmthMatch));
  const layer = outfit.find((p) => p.category === "outer_layer");
  if (layer && band.layer === "formal" && (layer.warmth ?? 2) <= 2) warmth += 0.08;
  if (layer && band.layer === "optional" && event.temperature >= 21) warmth -= 0.08;
  if (rainy && layer?.rain_safe) warmth += 0.15;
  warmth = clamp(warmth);

  const harmony = harmonyOf(outfit, event);
  const personal = personalFit(outfit, ctx.wearer);
  const fresh = average(outfit.map(ctx.freshness));
  const pairTaste = average(pairs(ids).map((p) => clamp(0.5 + (taste.pair.get(p) ?? 0))));
  const liked = (taste.outfit.get(key(ids)) ?? 0) > 0;
  const preference = clamp(average(outfit.map(ctx.liking)) * 0.5 + pairTaste * 0.5 + (liked ? 0.15 : 0));

  const total =
    formality * 0.26 + warmth * 0.2 + harmony * 0.16 + personal.value * 0.12 + fresh * 0.14 + preference * 0.12;

  return { total, formality, warmth, harmony, personal: personal.value, personalReason: personal.reason, liked };
}

const OCCASIONS: Record<EventType, string> = {
  casual: "a casual outing",
  work: "work",
  date: "a date",
  party: "a party",
  wedding: "a wedding",
  church: "church",
  formal: "a formal event",
  sport: "sport",
};

function explain(outfit: Piece[], parts: Parts, event: SuggestionEvent, band: Band, rainy: boolean) {
  const sentences: string[] = [];
  const occasion = OCCASIONS[event.type];
  sentences.push(parts.formality >= 0.7 ? `Dressed right for ${occasion}.` : `The closest match for ${occasion}.`);
  const layer = outfit.some((p) => p.category === "outer_layer");
  if (parts.warmth >= 0.6) {
    const label = !layer && band.layer === "required" ? "Comfortable pieces for the cool" : band.label;
    sentences.push(`${label}${layer && band.layer !== "required" ? ", with a layer on top" : ""}.`);
  }
  if (rainy && outfit.some((p) => p.category === "shoes" && p.rain_safe)) sentences.push("Rain-safe shoes for the forecast.");
  if (parts.personalReason) sentences.push(`Picked for ${parts.personalReason}.`);
  else if (parts.harmony >= 0.8) sentences.push("The colours sit well together.");
  if (parts.liked) sentences.push("You've liked this one before.");
  return sentences.slice(0, 3).join(" ");
}
