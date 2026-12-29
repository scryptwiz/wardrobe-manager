import sharp from "sharp";
import type { Category } from "../wardrobe";
import { subjectBounds } from "./composite";

export type Matte = {
  rgb: Buffer;
  alpha: Float32Array;
  width: number;
  height: number;
};

export type GarmentImage = {
  category: Category;
  rgba: Buffer;
  width: number;
  height: number;
};

type Placement = {
  width: number;
  minHeight: number;
  top: number;
  bottom: number;
  cx: number;
  anchor: "top" | "bottom";
};

const ORDER: Record<Category, number> = {
  bottom: 0,
  one_piece: 1,
  top: 2,
  outer_layer: 3,
  shoes: 4,
};

function isSkin(r: number, g: number, b: number) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return y > 35 && cb > 77 && cb < 135 && cr > 130 && cr < 180;
}

function rowSpan(alpha: Float32Array, width: number, y: number, left: number, right: number) {
  let min = right;
  let max = left;
  for (let x = left; x <= right; x++) {
    if (alpha[y * width + x] < 0.5) continue;
    if (x < min) min = x;
    if (x > max) max = x;
  }
  return max >= min ? max - min + 1 : 0;
}

function dilate(alpha: Float32Array, width: number, height: number, radius: number) {
  const r = Math.max(1, radius);
  const horizontal = new Float32Array(alpha.length);
  const out = new Float32Array(alpha.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let best = 0;
      for (let dx = -r; dx <= r; dx++) {
        const xx = Math.min(width - 1, Math.max(0, x + dx));
        const value = alpha[y * width + xx];
        if (value > best) best = value;
      }
      horizontal[y * width + x] = best;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let best = 0;
      for (let dy = -r; dy <= r; dy++) {
        const yy = Math.min(height - 1, Math.max(0, y + dy));
        const value = horizontal[yy * width + x];
        if (value > best) best = value;
      }
      out[y * width + x] = best;
    }
  }
  return out;
}

function landmarks(body: Matte) {
  const bounds = subjectBounds(body.alpha, body.width, body.height);
  if (!bounds) return null;
  const height = bounds.bottom - bounds.top + 1;
  const at = (t: number) => Math.round(bounds.top + height * t);
  let shoulder = 0;
  let arms = 0;
  let hip = 0;
  let feet = 0;
  for (let y = at(0.16); y <= at(0.3); y++) {
    shoulder = Math.max(shoulder, rowSpan(body.alpha, body.width, y, bounds.left, bounds.right));
  }
  for (let y = at(0.2); y <= at(0.46); y++) {
    arms = Math.max(arms, rowSpan(body.alpha, body.width, y, bounds.left, bounds.right));
  }
  for (let y = at(0.46); y <= at(0.58); y++) {
    hip = Math.max(hip, rowSpan(body.alpha, body.width, y, bounds.left, bounds.right));
  }
  for (let y = at(0.9); y <= bounds.bottom; y++) {
    feet = Math.max(feet, rowSpan(body.alpha, body.width, y, bounds.left, bounds.right));
  }
  return {
    bounds,
    height,
    cx: Math.round((bounds.left + bounds.right) / 2),
    neck: at(0.145),
    waist: at(0.47),
    ankle: at(0.93),
    shoulder: Math.max(shoulder, Math.round((bounds.right - bounds.left) * 0.42)),
    arms: Math.max(arms, shoulder),
    hip: Math.max(hip, Math.round((bounds.right - bounds.left) * 0.36)),
    feet: Math.max(feet, Math.round((bounds.right - bounds.left) * 0.28)),
  };
}

function placeFor(category: Category, marks: NonNullable<ReturnType<typeof landmarks>>): Placement {
  if (category === "bottom") {
    return {
      width: Math.round(marks.hip * 1.28),
      minHeight: marks.ankle - marks.waist + Math.round(marks.height * 0.02),
      top: marks.waist - Math.round(marks.height * 0.025),
      bottom: marks.bounds.bottom,
      cx: marks.cx,
      anchor: "top",
    };
  }
  if (category === "shoes") {
    return {
      width: Math.round(Math.max(marks.feet, marks.hip) * 1.35),
      minHeight: 0,
      top: marks.ankle,
      bottom: marks.bounds.bottom + Math.round(marks.height * 0.01),
      cx: marks.cx,
      anchor: "bottom",
    };
  }
  if (category === "one_piece") {
    return {
      width: Math.round(marks.arms * 1.06),
      minHeight: marks.ankle - marks.neck,
      top: marks.neck - Math.round(marks.height * 0.01),
      bottom: marks.bounds.bottom,
      cx: marks.cx,
      anchor: "top",
    };
  }
  if (category === "outer_layer") {
    return {
      width: Math.round(marks.arms * 1.12),
      minHeight: marks.waist - marks.neck + Math.round(marks.height * 0.08),
      top: marks.neck - Math.round(marks.height * 0.02),
      bottom: marks.bounds.bottom,
      cx: marks.cx,
      anchor: "top",
    };
  }
  return {
    width: Math.round(marks.arms * 1.04),
    minHeight: marks.waist - marks.neck + Math.round(marks.height * 0.04),
    top: marks.neck - Math.round(marks.height * 0.008),
    bottom: marks.bounds.bottom,
    cx: marks.cx,
    anchor: "top",
  };
}

async function fitGarment(garment: GarmentImage, place: Placement) {
  const scale = Math.max(place.width / garment.width, place.minHeight > 0 ? place.minHeight / garment.height : 0);
  const width = Math.max(1, Math.round(garment.width * scale));
  const height = Math.max(1, Math.round(garment.height * scale));
  const fitted = await sharp(garment.rgba, { raw: { width: garment.width, height: garment.height, channels: 4 } })
    .resize(width, height, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const top = place.anchor === "bottom" ? place.bottom - fitted.info.height : place.top;
  return {
    data: fitted.data,
    width: fitted.info.width,
    height: fitted.info.height,
    left: place.cx - Math.round(fitted.info.width / 2),
    top,
  };
}

function paint(
  dest: Buffer,
  body: Matte,
  cover: Float32Array,
  painted: Uint8Array,
  garment: { data: Buffer; width: number; height: number; left: number; top: number },
  minY = 0,
) {
  for (let y = 0; y < garment.height; y++) {
    const dy = garment.top + y;
    if (dy < minY || dy >= body.height) continue;
    for (let x = 0; x < garment.width; x++) {
      const dx = garment.left + x;
      if (dx < 0 || dx >= body.width) continue;
      const i = dy * body.width + dx;
      if (cover[i] < 0.18) continue;
      const src = (y * garment.width + x) * 4;
      const alpha = garment.data[src + 3] / 255;
      if (alpha < 0.08) continue;
      const out = i * 3;
      dest[out] = Math.round(garment.data[src] * alpha + dest[out] * (1 - alpha));
      dest[out + 1] = Math.round(garment.data[src + 1] * alpha + dest[out + 1] * (1 - alpha));
      dest[out + 2] = Math.round(garment.data[src + 2] * alpha + dest[out + 2] * (1 - alpha));
      if (alpha > 0.45) painted[i] = 1;
    }
  }
}

function sampleSkin(body: Matte, marks: NonNullable<ReturnType<typeof landmarks>>) {
  const samples: [number, number, number][] = [];
  const top = marks.bounds.top + Math.round(marks.height * 0.05);
  const bottom = marks.neck - Math.round(marks.height * 0.02);
  const half = Math.max(8, Math.round(marks.shoulder * 0.16));
  for (let y = top; y < bottom; y++) {
    for (let x = marks.cx - half; x <= marks.cx + half; x++) {
      if (x < 0 || x >= body.width) continue;
      const i = y * body.width + x;
      if (body.alpha[i] < 0.5) continue;
      const pr = body.rgb[i * 3];
      const pg = body.rgb[i * 3 + 1];
      const pb = body.rgb[i * 3 + 2];
      const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb;
      if (lum < 70 || lum > 190) continue;
      samples.push([pr, pg, pb]);
    }
  }
  if (!samples.length) return [120, 82, 64] as const;
  const mid = (channel: 0 | 1 | 2) => {
    const values = samples.map((sample) => sample[channel]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return [mid(0), mid(1), mid(2)] as const;
}

function hideLeftoverClothes(
  dest: Buffer,
  body: Matte,
  painted: Uint8Array,
  marks: NonNullable<ReturnType<typeof landmarks>>,
) {
  const skin = sampleSkin(body, marks);
  const armEnd = marks.waist + Math.round(marks.height * 0.05);
  const collar = Math.max(marks.bounds.top, marks.neck - Math.round(marks.height * 0.04));
  for (let y = collar; y < body.height; y++) {
    for (let x = 0; x < body.width; x++) {
      const i = y * body.width + x;
      if (body.alpha[i] < 0.45 || painted[i]) continue;
      const r = body.rgb[i * 3];
      const g = body.rgb[i * 3 + 1];
      const b = body.rgb[i * 3 + 2];
      if (isSkin(r, g, b)) continue;
      const shade = 0.96 + 0.08 * ((0.299 * r + 0.587 * g + 0.114 * b) / 255);
      if (y < armEnd) {
        dest[i * 3] = Math.min(255, Math.round(skin[0] * shade));
        dest[i * 3 + 1] = Math.min(255, Math.round(skin[1] * shade));
        dest[i * 3 + 2] = Math.min(255, Math.round(skin[2] * shade));
        continue;
      }
      let found = -1;
      for (let radius = 1; radius < 28 && found < 0; radius++) {
        for (const nx of [x - radius, x + radius]) {
          if (nx < 0 || nx >= body.width) continue;
          const ni = y * body.width + nx;
          if (painted[ni]) {
            found = ni;
            break;
          }
        }
      }
      if (found < 0) continue;
      dest[i * 3] = dest[found * 3];
      dest[i * 3 + 1] = dest[found * 3 + 1];
      dest[i * 3 + 2] = dest[found * 3 + 2];
    }
  }
}

/** Places cropped garments onto the body photo so the figure appears dressed. */
export async function dressFigure(body: Matte, garments: GarmentImage[]) {
  const marks = landmarks(body);
  if (!marks) throw new Error("No person found.");
  const dest = Buffer.from(body.rgb);
  const cover = dilate(body.alpha, body.width, body.height, Math.max(3, Math.round(body.width * 0.02)));
  const painted = new Uint8Array(body.width * body.height);
  const ordered = [...garments].sort((a, b) => ORDER[a.category] - ORDER[b.category]);

  for (const garment of ordered) {
    const minY = garment.category === "shoes" ? marks.ankle - Math.round(marks.height * 0.01) : 0;
    paint(dest, body, cover, painted, await fitGarment(garment, placeFor(garment.category, marks)), minY);
  }
  hideLeftoverClothes(dest, body, painted, marks);

  for (let y = 0; y < body.height; y++) {
    for (let x = 0; x < body.width; x++) {
      const i = y * body.width + x;
      if (body.alpha[i] < 0.45) continue;
      const r = body.rgb[i * 3];
      const g = body.rgb[i * 3 + 1];
      const b = body.rgb[i * 3 + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const head = y < marks.neck && (isSkin(r, g, b) || lum < 55 || y < marks.bounds.top + marks.height * 0.12);
      const skin = y < marks.ankle && isSkin(r, g, b);
      if (!head && !skin) continue;
      dest[i * 3] = r;
      dest[i * 3 + 1] = g;
      dest[i * 3 + 2] = b;
    }
  }

  return sharp(dest, { raw: { width: body.width, height: body.height, channels: 3 } })
    .jpeg({ quality: 90 })
    .toBuffer();
}

export async function decodeGarmentPng(png: Buffer): Promise<Omit<GarmentImage, "category">> {
  const decoded = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgba: decoded.data, width: decoded.info.width, height: decoded.info.height };
}
