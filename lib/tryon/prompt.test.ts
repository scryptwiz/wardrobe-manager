import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finalImage, tryOnPrompt } from "./prompt";

describe("tryOnPrompt", () => {
  it("numbers garments after the body and face photos", () => {
    const prompt = tryOnPrompt([
      { category: "top", label: "Oxford shirt", colour: "Blue" },
      { category: "shoes", label: "Loafers", colour: null },
    ]);
    assert.match(prompt, /Image 3: the top \(Oxford shirt, blue\)\./);
    assert.match(prompt, /Image 4: the shoes \(Loafers\)\./);
  });
});

describe("finalImage", () => {
  it("returns the generated image", () => {
    assert.equal(finalImage({ data: [{ b64_json: "final" }] }), "final");
  });

  it("returns null when no image was produced", () => {
    assert.equal(finalImage({ data: [{}] }), null);
    assert.equal(finalImage({}), null);
  });
});
