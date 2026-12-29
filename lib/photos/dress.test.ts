import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dressFigure } from "./dress";
import type { Matte } from "./dress";

const W = 80;
const H = 140;

function figure(): Matte {
  const rgb = Buffer.alloc(W * H * 3, 210);
  const alpha = new Float32Array(W * H);
  for (let y = 12; y < 128; y++) {
    for (let x = 28; x < 52; x++) {
      const i = y * W + x;
      alpha[i] = 1;
      const head = y < 34;
      rgb[i * 3] = head ? 168 : 40;
      rgb[i * 3 + 1] = head ? 112 : 42;
      rgb[i * 3 + 2] = head ? 86 : 48;
    }
  }
  return { rgb, alpha, width: W, height: H };
}

function shirt() {
  const width = 30;
  const height = 28;
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 200;
    rgba[i * 4 + 1] = 32;
    rgba[i * 4 + 2] = 32;
    rgba[i * 4 + 3] = 255;
  }
  return { category: "top" as const, rgba, width, height };
}

describe("dressFigure", () => {
  it("puts the garment on the torso and keeps the head", async () => {
    const body = figure();
    const jpeg = await dressFigure(body, [shirt()]);
    assert.ok(jpeg.length > 100);

    const sharp = (await import("sharp")).default;
    const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
    const torso = ((70 * info.width + 40) * info.channels) as number;
    const head = ((22 * info.width + 40) * info.channels) as number;
    const background = ((8 * info.width + 8) * info.channels) as number;

    assert.ok(data[torso] > 140, "torso should take the garment colour");
    assert.ok(data[head] > 120 && data[head + 1] > 80, "head should stay visible");
    assert.ok(data[background] > 180, "studio background should stay");
  });
});
