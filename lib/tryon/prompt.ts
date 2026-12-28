import type { Category } from "../wardrobe";

export type Garment = { category: Category; label: string; colour: string | null };

const ROLES: Record<Category, string> = {
  top: "the top",
  bottom: "the bottom",
  one_piece: "the one-piece outfit",
  outer_layer: "the outer layer, worn open over the top",
  shoes: "the shoes",
};

export function tryOnPrompt(garments: Garment[]) {
  const lines = garments.map(
    (g, i) => `Image ${i + 3}: ${ROLES[g.category]} (${g.label}${g.colour ? `, ${g.colour.toLowerCase()}` : ""}).`,
  );
  return [
    "Create a realistic virtual try-on photograph.",
    "Image 1 is a full-body photo of the person. Image 2 is a close-up of the same person's face.",
    ...lines,
    "Show this exact person wearing all of the listed garments together as one outfit.",
    "Replace the clothes the person is wearing in image 1 with these garments.",
    "Keep the person's face, skin tone, hair, body shape and proportions unchanged.",
    "Reproduce each garment's colour, pattern, material, cut and details faithfully, fitted naturally to the body.",
    "Frame the full body from head to feet, standing and facing the camera, in a clean, softly lit setting.",
    "The result is a single photograph of one person, with no text, collage or extra people.",
  ].join("\n");
}

/** Returns the base64 image from an OpenAI image edit response. */
export function finalImage(response: { data?: { b64_json?: string }[] }): string | null {
  const image = response.data?.find((entry) => typeof entry.b64_json === "string" && entry.b64_json.length > 0);
  return image?.b64_json ?? null;
}
