import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { composite, refineAlpha, subjectBounds } from "./composite";

const W = 60;
const H = 80;

function figure() {
  const alpha = new Float32Array(W * H);
  for (let y = 10; y < 70; y++) for (let x = 20; x < 40; x++) alpha[y * W + x] = 1;
  return alpha;
}

describe("composite", () => {
  it("keeps the subject and replaces the background", () => {
    const rgb = new Uint8Array(W * H * 3).fill(40);
    const out = composite(rgb, figure(), W, H, [200, 200, 200])!;
    assert.equal(out[(40 * W + 30) * 3], 40);
    assert.ok(out[(5 * W + 5) * 3] > 150);
  });

  it("darkens the floor under the feet", () => {
    const out = composite(new Uint8Array(W * H * 3), figure(), W, H, [200, 200, 200])!;
    assert.ok(out[(70 * W + 30) * 3] < out[(70 * W + 8) * 3]);
  });

  it("returns null without a subject", () => {
    assert.equal(composite(new Uint8Array(W * H * 3), new Float32Array(W * H), W, H), null);
    assert.equal(subjectBounds(new Float32Array(W * H), W, H), null);
  });

  it("drops faint haze away from the subject", () => {
    const alpha = figure();
    alpha[2 * W + 2] = 0.5;
    refineAlpha(alpha, W, H);
    assert.equal(alpha[2 * W + 2], 0);
    assert.equal(alpha[40 * W + 30], 1);
  });
});
