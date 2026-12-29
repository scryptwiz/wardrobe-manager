import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveTemperature } from "../events";
import { suggestOutfits, temperatureBand, type Piece, type SuggestionEvent, type Wearer } from "./engine";

let nextId = 1;
function piece(category: Piece["category"], colour: string, formality: number, warmth: number, extra: Partial<Piece> = {}): Piece {
  return {
    id: nextId++,
    name: `${colour} ${category} ${nextId}`,
    category,
    colour,
    formality,
    warmth,
    rain_safe: false,
    fit: null,
    length: null,
    pattern: null,
    fabric: null,
    status: "clean",
    ...extra,
  };
}

const wardrobe: Piece[] = [
  piece("top", "White", 1, 1),
  piece("top", "Black", 2, 1),
  piece("top", "Grey", 2, 2),
  piece("top", "Blue", 3, 2),
  piece("top", "White", 4, 2),
  piece("top", "Navy", 3, 4),
  piece("top", "Beige", 4, 3),
  piece("bottom", "Olive", 1, 2),
  piece("bottom", "Navy", 2, 2),
  piece("bottom", "Beige", 3, 2),
  piece("bottom", "Black", 4, 3),
  piece("bottom", "Grey", 4, 2),
  piece("shoes", "White", 1, 2, { rain_safe: true }),
  piece("shoes", "Brown", 3, 2),
  piece("shoes", "Black", 4, 2),
  piece("shoes", "Black", 2, 3, { rain_safe: true }),
  piece("outer_layer", "Black", 2, 5, { rain_safe: true }),
  piece("outer_layer", "Navy", 4, 2),
  piece("outer_layer", "Grey", 3, 4),
];

const wearer: Wearer = {
  gender: "male",
  height_cm: 180,
  chest_cm: null,
  waist_cm: null,
  hip_cm: null,
  skin_tone: null,
  undertone: null,
  style: null,
};

const startsAt = new Date("2027-01-10T18:00:00Z");
const base: SuggestionEvent = { type: "casual", formality: 2, setting: "outdoor", temperature: 26, rainChance: 0, startsAt };

const byId = new Map(wardrobe.map((p) => [p.id, p]));
const itemsOf = (ids: number[]) => ids.map((id) => byId.get(id)!);

describe("suggestOutfits", () => {
  it("returns three distinct, complete outfits", () => {
    const { outfits } = suggestOutfits({ pieces: wardrobe, event: base, wearer });
    assert.equal(outfits.length, 3);
    assert.equal(new Set(outfits.map((o) => o.itemIds.join())).size, 3);
    for (const outfit of outfits) {
      const categories = itemsOf(outfit.itemIds).map((p) => p.category);
      assert.ok(categories.includes("top") && categories.includes("bottom") && categories.includes("shoes"));
      assert.ok(outfit.reason.length > 0);
    }
    const tops = outfits.map((o) => o.itemIds[0]);
    assert.ok(new Set(tops).size > 1);
  });

  it("matches the event's formality", () => {
    const { outfits } = suggestOutfits({ pieces: wardrobe, event: { ...base, type: "wedding", formality: 4 }, wearer });
    for (const outfit of outfits) for (const p of itemsOf(outfit.itemIds)) assert.ok(Math.abs(p.formality! - 4) <= 1);
  });

  it("skips layers in the heat and adds one in the cold", () => {
    const hot = suggestOutfits({ pieces: wardrobe, event: { ...base, temperature: 33 }, wearer });
    for (const o of hot.outfits) {
      for (const p of itemsOf(o.itemIds)) {
        assert.notEqual(p.category, "outer_layer");
        assert.ok(p.warmth! <= 3);
      }
    }
    const cold = suggestOutfits({ pieces: wardrobe, event: { ...base, temperature: 12 }, wearer });
    for (const o of cold.outfits) assert.ok(itemsOf(o.itemIds).some((p) => p.category === "outer_layer"));
  });

  it("uses rain-safe shoes when rain is likely outdoors", () => {
    const { outfits } = suggestOutfits({ pieces: wardrobe, event: { ...base, rainChance: 80 }, wearer });
    for (const o of outfits) assert.ok(itemsOf(o.itemIds).find((p) => p.category === "shoes")!.rain_safe);
  });

  it("leaves out clothes in the laundry", () => {
    const first = suggestOutfits({ pieces: wardrobe, event: base, wearer }).outfits[0].itemIds[0];
    const pieces = wardrobe.map((p) => (p.id === first ? { ...p, status: "laundry" as const } : p));
    const { outfits } = suggestOutfits({ pieces, event: base, wearer });
    assert.ok(outfits.every((o) => !o.itemIds.includes(first)));
  });

  it("rotates away from a recently worn outfit", () => {
    const first = suggestOutfits({ pieces: wardrobe, event: base, wearer }).outfits[0];
    const wornAt = new Date(startsAt.getTime() - 24 * 60 * 60 * 1000);
    const { outfits } = suggestOutfits({
      pieces: wardrobe,
      event: base,
      wearer,
      history: [{ itemIds: first.itemIds, verdict: null, wornAt }],
    });
    assert.notDeepEqual(outfits[0].itemIds, first.itemIds);
  });

  it("does not repeat a rejected outfit", () => {
    const first = suggestOutfits({ pieces: wardrobe, event: base, wearer }).outfits[0];
    const { outfits } = suggestOutfits({
      pieces: wardrobe,
      event: base,
      wearer,
      history: [{ itemIds: first.itemIds, verdict: "rejected", wornAt: null }],
    });
    assert.ok(outfits.every((o) => o.itemIds.join() !== first.itemIds.join()));
  });

  it("favours colours that suit the wearer's skin tone", () => {
    const warm = piece("top", "Yellow", 2, 2);
    const dark = piece("top", "Black", 2, 2);
    const pieces = [dark, warm, piece("bottom", "Navy", 2, 2), piece("shoes", "Black", 2, 2)];
    const { outfits } = suggestOutfits({ pieces, event: base, wearer: { ...wearer, skin_tone: "rich" } });
    assert.equal(outfits[0].itemIds[0], warm.id);
    assert.match(outfits[0].reason, /skin tone/);
  });

  it("builds outfits around a one-piece", () => {
    const dress = piece("one_piece", "Red", 3, 2);
    const { outfits } = suggestOutfits({ pieces: [dress, piece("shoes", "Black", 3, 2)], event: { ...base, formality: 3 }, wearer });
    assert.equal(outfits[0].itemIds[0], dress.id);
  });

  it("falls back to the nearest pieces when nothing matches closely", () => {
    const pieces = [piece("top", "White", 1, 1), piece("bottom", "Black", 1, 2), piece("shoes", "White", 1, 2)];
    const result = suggestOutfits({ pieces, event: { ...base, type: "formal", formality: 5 }, wearer });
    assert.equal(result.outfits.length, 1);
    assert.ok(result.notes.some((n) => n.includes("nearest")));
  });

  it("explains when the wardrobe is too small", () => {
    const result = suggestOutfits({ pieces: [], event: base, wearer });
    assert.equal(result.outfits.length, 0);
    assert.equal(result.notes.length, 1);
  });

  it("keeps casual shorts and loungewear out of work outfits", () => {
    const shirt = piece("top", "White", 3, 2);
    const tee = piece("top", "Grey", 1, 1, { fit: "relaxed" });
    const trousers = piece("bottom", "Navy", 3, 2);
    const shorts = piece("bottom", "Black", 1, 1, { length: "short" });
    const shoes = piece("shoes", "Black", 3, 2);
    const { outfits } = suggestOutfits({
      pieces: [shirt, tee, trousers, shorts, shoes],
      event: { ...base, type: "work", formality: 3, setting: "indoor" },
      wearer,
    });
    assert.ok(outfits.length > 0);
    for (const outfit of outfits) {
      assert.ok(!outfit.itemIds.includes(tee.id));
      assert.ok(!outfit.itemIds.includes(shorts.id));
    }
  });

  it("scores matching fabrics above athletic cloth with formal tailoring", () => {
    const woolShirt = piece("top", "White", 4, 2, { fabric: "wool" });
    const gymTop = piece("top", "White", 4, 2, { fabric: "synthetic" });
    const trousers = piece("bottom", "Navy", 4, 2, { fabric: "wool" });
    const shoes = piece("shoes", "Black", 4, 2, { fabric: "leather" });
    const event = { ...base, type: "formal" as const, formality: 4 };
    const matched = suggestOutfits({ pieces: [woolShirt, trousers, shoes], event, wearer }).outfits[0];
    const mixed = suggestOutfits({ pieces: [gymTop, trousers, shoes], event, wearer }).outfits[0];
    assert.ok(matched.score > mixed.score);
  });

  it("samples from the high-score pool without repeating the same three looks after a refresh", () => {
    const first = suggestOutfits({ pieces: wardrobe, event: base, wearer }).outfits;
    const again = suggestOutfits({ pieces: wardrobe, event: base, wearer }).outfits;
    assert.deepEqual(
      first.map((o) => o.itemIds),
      again.map((o) => o.itemIds),
    );
    const refreshed = suggestOutfits({
      pieces: wardrobe,
      event: base,
      wearer,
      exclude: first.map((o) => o.itemIds),
    }).outfits;
    assert.ok(refreshed.length > 0);
    assert.ok(refreshed.every((outfit) => first.every((shown) => shown.itemIds.join() !== outfit.itemIds.join())));
  });
});

describe("temperature", () => {
  it("prefers a manual override, then the room, then the forecast", () => {
    assert.deepEqual(resolveTemperature({ override: 15, setting: "outdoor", climate: null, forecast: 30 }), { temperature: 15, source: "manual" });
    assert.deepEqual(resolveTemperature({ override: null, setting: "indoor", climate: "strong_ac", forecast: 30 }), { temperature: 17, source: "indoor" });
    assert.deepEqual(resolveTemperature({ override: null, setting: "outdoor", climate: null, forecast: 30 }), { temperature: 30, source: "forecast" });
    assert.equal(resolveTemperature({ override: null, setting: "outdoor", climate: null, forecast: null }).source, "default");
  });

  it("maps temperatures to warmth bands", () => {
    assert.equal(temperatureBand(31).layer, "none");
    assert.equal(temperatureBand(25).layer, "formal");
    assert.equal(temperatureBand(20).layer, "optional");
    assert.equal(temperatureBand(10).layer, "required");
  });
});
