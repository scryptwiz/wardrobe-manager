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

async function subjectAlpha(rgb: Buffer, width: number, height: number) {
  const alpha = await matte(rgb, width, height, { left: 0, top: 0, width, height });
  const bounds = subjectBounds(alpha, width, height);
  if (!bounds || bounds.coverage < 0.01 || bounds.coverage > 0.97) throw new NoSubjectError("No person found.");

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

/** Cuts the person out of a photo and places them on a plain studio backdrop. */
export function removeBackground(photo: Buffer): Promise<Buffer> {
  const job = state.queue.then(async () => {
    clearTimeout(state.idle);
    try {
      const { data, info } = await sharp(photo, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .removeAlpha()
        .toColourspace("srgb")
        .raw()
        .toBuffer({ resolveWithObject: true });
      const alpha = await subjectAlpha(data, info.width, info.height);
      const result = composite(data, alpha, info.width, info.height);
      if (!result) throw new NoSubjectError("No person found.");
      return await sharp(result, { raw: { width: info.width, height: info.height, channels: 3 } })
        .jpeg({ quality: 90 })
        .toBuffer();
    } finally {
      releaseLater();
    }
  });
  state.queue = job.catch(() => undefined);
  return job;
}
