import "server-only";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { InferenceSession } from "onnxruntime-node";
import sharp from "sharp";
import { composite, refineAlpha, subjectBounds } from "./composite";
import type { Matte } from "./dress";

const MODEL = {
  url: "https://huggingface.co/studioludens/birefnet-lite-512/resolve/962e67969ec6acec9c19fab76acee4f5e22e990c/onnx/model_fp16.onnx",
  file: "birefnet-lite-512.onnx",
  bytes: 98_484_532,
  sha256: "eff9216bb2f9d3f023d9c2b7196845a7485739ab1f231593633e4d2344ffc516",
};
const SIZE = 512;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const IDLE_MS = 2 * 60 * 1000;

export class NoSubjectError extends Error {}

type State = { session?: Promise<InferenceSession>; queue: Promise<unknown>; idle?: NodeJS.Timeout };
const store = globalThis as typeof globalThis & { wardrobeMatte?: State };
const state = (store.wardrobeMatte ??= { queue: Promise.resolve() });

async function modelPath() {
  let dir = path.join(/*turbopackIgnore: true*/ process.cwd(), ".models");
  try {
    await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  } catch {
    dir = path.join(tmpdir(), "wardrobe-models");
    await mkdir(dir, { recursive: true });
  }
  const target = path.join(/*turbopackIgnore: true*/ dir, MODEL.file);
  const existing = await stat(/*turbopackIgnore: true*/ target).catch(() => null);
  if (existing?.size === MODEL.bytes) return target;

  const response = await fetch(MODEL.url);
  if (!response.ok || !response.body) throw new Error(`Could not download the background model (${response.status}).`);
  const partial = `${target}.${crypto.randomUUID()}.part`;
  const hash = createHash("sha256");
  try {
    await pipeline(
      Readable.fromWeb(response.body as import("node:stream/web").ReadableStream),
      new Transform({
        transform(chunk, _encoding, done) {
          hash.update(chunk);
          done(null, chunk);
        },
      }),
      createWriteStream(partial),
    );
    if (hash.digest("hex") !== MODEL.sha256) throw new Error("The background model download was incomplete.");
    await rename(partial, target);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  return target;
}

async function loadSession() {
  state.session ??= (async () => {
    const ort = await import("onnxruntime-node");
    return ort.InferenceSession.create(await modelPath(), {
      enableCpuMemArena: false,
      enableMemPattern: false,
      logSeverityLevel: 3,
    });
  })().catch((error) => {
    state.session = undefined;
    throw error;
  });
  return state.session;
}

function releaseLater() {
  clearTimeout(state.idle);
  state.idle = setTimeout(() => {
    state.queue = state.queue.then(async () => {
      const session = state.session;
      state.session = undefined;
      await session?.then((s) => s.release()).catch(() => undefined);
    });
  }, IDLE_MS);
  state.idle.unref();
}

type Region = { left: number; top: number; width: number; height: number };

async function matte(rgb: Buffer, width: number, height: number, region: Region) {
  const ort = await import("onnxruntime-node");
  const session = await loadSession();
  const input = await sharp(rgb, { raw: { width, height, channels: 3 } })
    .extract(region)
    .resize(SIZE, SIZE, { fit: "fill" })
    .raw()
    .toBuffer();
  const n = SIZE * SIZE;
  const data = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) data[c * n + i] = (input[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  }
  const output = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", data, [1, 3, SIZE, SIZE]) });
  const logits = output[session.outputNames[0]].data as Float32Array;
  const mask = Buffer.alloc(n);
  for (let i = 0; i < n; i++) mask[i] = Math.round(255 / (1 + Math.exp(-logits[i])));
  const scaled = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .resize(region.width, region.height, { fit: "fill" })
    .extractChannel(0)
    .raw()
    .toBuffer();
  const alpha = new Float32Array(scaled.length);
  for (let i = 0; i < scaled.length; i++) alpha[i] = scaled[i] / 255;
  return alpha;
}

async function subjectAlpha(rgb: Buffer, width: number, height: number, kind: "person" | "garment" = "person") {
  const alpha = await matte(rgb, width, height, { left: 0, top: 0, width, height });
  const bounds = subjectBounds(alpha, width, height);
  const min = kind === "garment" ? 0.008 : 0.01;
  const max = kind === "garment" ? 0.995 : 0.97;
  if (!bounds || bounds.coverage < min || bounds.coverage > max) {
    throw new NoSubjectError(kind === "garment" ? "No clothing found." : "No person found.");
  }

  // A second, closer look sharpens edges when the person fills only part of the frame.
  const pad = Math.round(Math.max(width, height) * 0.05);
  const left = Math.max(0, bounds.left - pad);
  const top = Math.max(0, bounds.top - pad);
  const region = {
    left,
    top,
    width: Math.min(width, bounds.right + pad + 1) - left,
    height: Math.min(height, bounds.bottom + pad + 1) - top,
  };
  if (region.width * region.height < width * height * 0.6) {
    const closer = await matte(rgb, width, height, region);
    const refined = subjectBounds(closer, region.width, region.height);
    const expected = (bounds.coverage * width * height) / (region.width * region.height);
    if (refined && Math.abs(refined.coverage - expected) < expected * 0.25) {
      alpha.fill(0);
      for (let y = 0; y < region.height; y++) {
        alpha.set(closer.subarray(y * region.width, (y + 1) * region.width), (top + y) * width + left);
      }
    }
  }
  return refineAlpha(alpha, width, height);
}

async function prepare(photo: Buffer) {
  return sharp(photo, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
}

function enqueue<T>(work: () => Promise<T>): Promise<T> {
  const job = state.queue.then(async () => {
    clearTimeout(state.idle);
    try {
      return await work();
    } finally {
      releaseLater();
    }
  });
  state.queue = job.catch(() => undefined);
  return job;
}

export type { Matte };

async function matteUnlocked(photo: Buffer, kind: "person" | "garment"): Promise<Matte> {
  const { data, info } = await prepare(photo);
  const alpha = await subjectAlpha(data, info.width, info.height, kind);
  return { rgb: data, alpha, width: info.width, height: info.height };
}

function toRgba(matte: Matte) {
  const rgba = Buffer.alloc(matte.width * matte.height * 4);
  for (let i = 0; i < matte.width * matte.height; i++) {
    rgba[i * 4] = matte.rgb[i * 3];
    rgba[i * 4 + 1] = matte.rgb[i * 3 + 1];
    rgba[i * 4 + 2] = matte.rgb[i * 3 + 2];
    rgba[i * 4 + 3] = Math.round(matte.alpha[i] * 255);
  }
  return rgba;
}

async function trimGarment(matte: Matte) {
  const bounds = subjectBounds(matte.alpha, matte.width, matte.height);
  if (!bounds) throw new NoSubjectError("No clothing found.");
  const pad = 6;
  const left = Math.max(0, bounds.left - pad);
  const top = Math.max(0, bounds.top - pad);
  const width = Math.min(matte.width, bounds.right + pad + 1) - left;
  const height = Math.min(matte.height, bounds.bottom + pad + 1) - top;
  return sharp(toRgba(matte), { raw: { width: matte.width, height: matte.height, channels: 4 } })
    .extract({ left, top, width, height })
    .png()
    .toBuffer();
}

/** Separates the subject from the photo so a dressed look can be composited locally. */
export function matteSubject(photo: Buffer, kind: "person" | "garment" = "person"): Promise<Matte> {
  return enqueue(() => matteUnlocked(photo, kind));
}

/** Cuts the person out of a photo and places them on a plain studio backdrop. */
export function removeBackground(photo: Buffer, kind: "person" | "garment" = "person"): Promise<Buffer> {
  return enqueue(async () => {
    const matte = await matteUnlocked(photo, kind);
    const result = composite(matte.rgb, matte.alpha, matte.width, matte.height);
    if (!result) throw new NoSubjectError(kind === "garment" ? "No clothing found." : "No person found.");
    return sharp(result, { raw: { width: matte.width, height: matte.height, channels: 3 } })
      .jpeg({ quality: 90 })
      .toBuffer();
  });
}

/** Cuts a garment out of its photo and returns a tightly cropped transparent PNG. */
export function cutoutGarment(photo: Buffer): Promise<Buffer> {
  return enqueue(async () => trimGarment(await matteUnlocked(photo, "garment")));
}

/** Same as cutoutGarment, for a photo that has already been read. */
export function cutoutGarmentFromMatte(matte: Matte): Promise<Buffer> {
  return trimGarment(matte);
}
