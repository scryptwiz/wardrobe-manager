import "server-only";
import sharp from "sharp";
import { finalImage, tryOnPrompt, type Garment } from "./prompt";

const DEFAULT_MODEL = "gpt-image-2.6-sunburst";

export class TryOnError extends Error {}

export function isTryOnConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

async function shrink(image: Buffer, edge: number) {
  return sharp(image).rotate().resize(edge, edge, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}

function imageInput(image: Buffer) {
  return { image_url: `data:image/jpeg;base64,${image.toString("base64")}` };
}

function failure(status: number, detail: string) {
  if (status === 401) return "OpenAI rejected the API key. Check OPENAI_API_KEY.";
  if (detail.includes("insufficient_quota") || detail.includes("billing")) {
    return "OpenAI needs billing credit. Add credit to your OpenAI API account.";
  }
  if (status === 403) return "This OpenAI key can't use the image model. Check your OpenAI organization's access.";
  if (status === 429) return "OpenAI's usage limit was reached. Try again in a minute.";
  if (detail.includes("moderation_blocked")) return "OpenAI declined to create this preview. Try again or use different photos.";
  return "OpenAI couldn't create this preview. Try again.";
}

export async function generateTryOn({
  body,
  face,
  garments,
}: {
  body: Buffer;
  face: Buffer;
  garments: (Garment & { image: Buffer })[];
}): Promise<Buffer> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new TryOnError("Add OPENAI_API_KEY to see outfits on you.");

  const images = await Promise.all([shrink(body, 1280), shrink(face, 768), ...garments.map((g) => shrink(g.image, 768))]);
  const payload = JSON.stringify({
    model: process.env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL,
    prompt: tryOnPrompt(garments),
    images: images.map(imageInput),
    size: "1024x1536",
    quality: process.env.OPENAI_IMAGE_QUALITY || "medium",
    output_format: "jpeg",
    background: "opaque",
    store: false,
  });

  const signal = AbortSignal.timeout(160_000);
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: payload,
        signal,
      });
    } catch (error) {
      console.error("OpenAI request failed", error);
      throw new TryOnError("The preview took too long or couldn't reach OpenAI. Try again.");
    }

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      console.error(`OpenAI returned ${response.status}`, detail);
      if (response.status === 429 && attempt === 0 && detail.includes("rate_limit")) {
        await new Promise((resolve) => setTimeout(resolve, 15_000));
        continue;
      }
      throw new TryOnError(failure(response.status, detail));
    }

    const image = finalImage(await response.json());
    if (!image) throw new TryOnError("OpenAI didn't return a picture for this outfit. Try again.");
    return sharp(Buffer.from(image, "base64")).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
  }
}
