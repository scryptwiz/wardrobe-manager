export type Rgb = [number, number, number];

export const STUDIO_BACKDROP: Rgb = [214, 210, 204];

const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

/** Tightens the matte and drops faint haze that sits away from the solid subject. */
export function refineAlpha(alpha: Float32Array, width: number, height: number) {
  const solid = new Float32Array(alpha.length);
  for (let i = 0; i < alpha.length; i++) solid[i] = alpha[i] > 0.92 ? 1 : 0;
  const near = blur(solid, width, height, Math.max(2, Math.round(Math.max(width, height) / 90)), 2);
  for (let i = 0; i < alpha.length; i++) {
    const a = clamp((alpha[i] - 0.08) / 0.84);
    alpha[i] = a * clamp(near[i] * 8);
  }
  return alpha;
}

export type Bounds = { left: number; top: number; right: number; bottom: number; coverage: number };

export function subjectBounds(alpha: Float32Array, width: number, height: number): Bounds | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] < 0.5) continue;
      count++;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return count ? { left, top, right, bottom, coverage: count / (width * height) } : null;
}

/** Separable box blur, repeated for a smooth falloff. */
export function blur(source: Float32Array, width: number, height: number, radius: number, passes = 2) {
  const r = Math.max(1, Math.round(radius));
  const a = Float32Array.from(source);
  const b = new Float32Array(source.length);
  const run = (from: Float32Array, to: Float32Array, lines: number, length: number, step: number, stride: number) => {
    const scale = 1 / (2 * r + 1);
    for (let line = 0; line < lines; line++) {
      const base = line * stride;
      const at = (i: number) => from[base + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[base + i * step] = sum * scale;
        sum += at(i + r + 1) - at(i - r);
      }
    }
  };
  for (let p = 0; p < passes; p++) {
    run(a, b, height, width, 1, width);
    run(b, a, width, height, width, 1);
  }
  return a;
}

/**
 * Replaces background colour bleeding into soft edges with colour from the subject nearby.
 */
export function cleanEdges(rgb: Uint8Array, alpha: Float32Array, width: number, height: number) {
  const n = width * height;
  const weight = new Float32Array(n);
  for (let i = 0; i < n; i++) weight[i] = alpha[i] > 0.9 ? 1 : 0;
  const radius = Math.max(3, Math.round(Math.max(width, height) / 160));
  const spread = blur(weight, width, height, radius, 1);
  const out = Uint8Array.from(rgb);
  const channel = new Float32Array(n);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < n; i++) channel[i] = rgb[i * 3 + c] * weight[i];
    const nearby = blur(channel, width, height, radius, 1);
    for (let i = 0; i < n; i++) {
      const a = alpha[i];
      if (a <= 0 || a > 0.9 || spread[i] < 0.01) continue;
      const mix = clamp(1 - a) * 0.85;
      out[i * 3 + c] = Math.round(rgb[i * 3 + c] * (1 - mix) + (nearby[i] / spread[i]) * mix);
    }
  }
  return out;
}

/** A softly lit studio sweep with a wall shadow and, for full-body shots, a floor contact shadow. */
export function studioBackdrop(alpha: Float32Array, width: number, height: number, color: Rgb, bounds: Bounds) {
  const n = width * height;
  const scale = Math.max(width, height);

  // Shadows are computed at reduced resolution.
  const f = Math.max(1, Math.round(scale / 400));
  const sw = Math.ceil(width / f);
  const sh = Math.ceil(height / f);
  const small = new Float32Array(sw * sh);
  const dx = Math.round(sw * 0.025);
  const dy = Math.round(sh * 0.012);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const sx = (x - dx) * f;
      const sy = (y - dy) * f;
      if (sx >= 0 && sy >= 0 && sx < width && sy < height) small[y * sw + x] = alpha[sy * width + sx];
    }
  }
  const wall = blur(small, sw, sh, sw * 0.035, 3);

  const standing = bounds.bottom < height * 0.985 && bounds.bottom - bounds.top > height * 0.4;
  const feetY = bounds.bottom;
  // Each foot gets its own contact shadow along the bottom edge of the silhouette.
  const contact = new Float32Array(sw * sh);
  if (standing) {
    const reach = (bounds.bottom - bounds.top) * 0.09;
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(width - 1, x * f);
      for (let y = bounds.bottom; y > bounds.bottom - reach; y--) {
        if (alpha[y * width + sx] < 0.5) continue;
        const row = Math.min(sh - 1, Math.floor(y / f));
        contact[row * sw + x] = 1;
        if (row + 1 < sh) contact[(row + 1) * sw + x] = 1;
        break;
      }
    }
  }
  const tight = standing ? blur(contact, sw, sh, Math.max(1, sw * 0.008), 2) : contact;
  const wide = standing ? blur(contact, sw, sh, sw * 0.03, 3) : contact;
  const sample = (map: Float32Array, x: number, y: number) => {
    const fx = Math.min(sw - 1, x / f);
    const fy = Math.min(sh - 1, y / f);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(sw - 1, x0 + 1);
    const y1 = Math.min(sh - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const upper = map[y0 * sw + x0] * (1 - tx) + map[y0 * sw + x1] * tx;
    const lower = map[y1 * sw + x0] * (1 - tx) + map[y1 * sw + x1] * tx;
    return upper * (1 - ty) + lower * ty;
  };

  const out = new Float32Array(n * 3);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const i = y * width + x;
      // Key light behind the subject, falling off toward the corners.
      const d = Math.hypot((u - 0.5) * 1.1, (v - 0.42) * 0.9);
      let light = 1.08 - 0.32 * d * d * 1.6;
      if (standing) {
        const floor = clamp((y - (feetY - height * 0.12)) / (height * 0.16));
        light += floor * 0.03;
        if (y > bounds.bottom - height * 0.2) {
          const near = clamp(sample(tight, x, y) * 3);
          const far = clamp(sample(wide, x, y) * 9);
          light *= 1 - 0.5 * near - 0.22 * far;
        }
      }
      light *= 1 - 0.16 * sample(wall, x, y);
      for (let c = 0; c < 3; c++) out[i * 3 + c] = color[c] * light;
    }
  }
  return out;
}

export function composite(rgb: Uint8Array, alpha: Float32Array, width: number, height: number, color = STUDIO_BACKDROP) {
  const bounds = subjectBounds(alpha, width, height);
  if (!bounds) return null;
  const subject = cleanEdges(rgb, alpha, width, height);
  const backdrop = studioBackdrop(alpha, width, height, color, bounds);
  const out = new Uint8Array(width * height * 3);
  // A touch of grain keeps the smooth gradient from banding.
  let seed = 1;
  for (let i = 0; i < width * height; i++) {
    const a = alpha[i];
    seed = (seed * 16807) % 2147483647;
    const grain = ((seed % 1000) / 1000 - 0.5) * 2.4;
    for (let c = 0; c < 3; c++) {
      const k = i * 3 + c;
      out[k] = Math.round(clamp(subject[k] * a + (backdrop[k] + grain) * (1 - a), 0, 255));
    }
  }
  return out;
}
