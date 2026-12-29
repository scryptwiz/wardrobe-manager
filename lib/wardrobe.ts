import { z } from "zod";

export const CATEGORIES = [
  { value: "top", label: "Top", plural: "Tops" },
  { value: "bottom", label: "Bottom", plural: "Bottoms" },
  { value: "shoes", label: "Shoes", plural: "Shoes" },
  { value: "outer_layer", label: "Outer layer", plural: "Outer layers" },
  { value: "one_piece", label: "One-piece", plural: "One-pieces" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];
export type ItemStatus = "clean" | "laundry";

export const COLOURS = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#f7f7f5" },
  { name: "Grey", hex: "#8b8d90" },
  { name: "Navy", hex: "#1f2d4d" },
  { name: "Blue", hex: "#3f6fb5" },
  { name: "Beige", hex: "#d8c3a0" },
  { name: "Brown", hex: "#6e4a32" },
  { name: "Green", hex: "#3f7a52" },
  { name: "Olive", hex: "#6f7036" },
  { name: "Red", hex: "#b83a32" },
  { name: "Burgundy", hex: "#6d1f2e" },
  { name: "Pink", hex: "#e59bb0" },
  { name: "Purple", hex: "#6d4a9a" },
  { name: "Yellow", hex: "#e8c547" },
  { name: "Orange", hex: "#e07b32" },
  { name: "Multicolour", hex: "conic-gradient(#e07b32, #e8c547, #3f7a52, #3f6fb5, #6d4a9a, #e07b32)" },
] as const;

export function categoryLabel(category: Category) {
  return CATEGORIES.find((c) => c.value === category)?.label ?? category;
}

export function itemLabel(item: { name: string | null; colour: string | null; category: Category }) {
  if (item.name) return item.name;
  const category = categoryLabel(item.category);
  return item.colour ? `${item.colour} ${category.toLowerCase()}` : `Unnamed ${category.toLowerCase()}`;
}

const rating = z.number().int().min(1).max(5).nullable();

function optionValues<T extends readonly { value: string }[]>(options: T) {
  return options.map((o) => o.value) as [T[number]["value"], ...T[number]["value"][]];
}

export function optionLabel(options: readonly { value: string; label: string }[], value: string | null) {
  return options.find((o) => o.value === value)?.label ?? null;
}

export const FITS = [
  { value: "slim", label: "Slim" },
  { value: "regular", label: "Regular" },
  { value: "relaxed", label: "Relaxed" },
] as const;

export const LENGTHS = [
  { value: "short", label: "Short" },
  { value: "regular", label: "Regular" },
  { value: "long", label: "Long" },
] as const;

export const PATTERNS = [
  { value: "solid", label: "Solid" },
  { value: "striped", label: "Striped" },
  { value: "checked", label: "Checked" },
  { value: "printed", label: "Printed" },
] as const;

export const FABRICS = [
  { value: "cotton", label: "Cotton" },
  { value: "denim", label: "Denim" },
  { value: "knit", label: "Knit" },
  { value: "linen", label: "Linen" },
  { value: "wool", label: "Wool" },
  { value: "leather", label: "Leather" },
  { value: "silk", label: "Silk" },
  { value: "synthetic", label: "Synthetic" },
] as const;

export type Fit = (typeof FITS)[number]["value"];
export type Length = (typeof LENGTHS)[number]["value"];
export type Pattern = (typeof PATTERNS)[number]["value"];
export type Fabric = (typeof FABRICS)[number]["value"];

export const itemDetailsSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "Keep the name under 80 characters.")
    .nullable()
    .transform((value) => value || null),
  category: z.enum(CATEGORIES.map((c) => c.value) as [Category, ...Category[]], {
    error: "Choose a category.",
  }),
  colour: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .transform((value) => value || null),
  formality: rating,
  warmth: rating,
  rain_safe: z.boolean(),
  fit: z.enum(optionValues(FITS)).nullable(),
  length: z.enum(optionValues(LENGTHS)).nullable(),
  pattern: z.enum(optionValues(PATTERNS)).nullable(),
  fabric: z.enum(optionValues(FABRICS)).nullable(),
});

export type ItemDetails = z.output<typeof itemDetailsSchema>;

export type Item = ItemDetails & {
  id: number;
  status: ItemStatus;
  front_photo_path: string;
  back_photo_path: string;
  front_url: string | null;
  back_url: string | null;
  created_at: string;
};

const measurement = (min: number, max: number) =>
  z
    .number()
    .min(min, `Enter a value between ${min} and ${max} cm.`)
    .max(max, `Enter a value between ${min} and ${max} cm.`)
    .nullable();

export const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

export type Gender = (typeof GENDERS)[number]["value"];

export const SKIN_TONES = [
  { value: "fair", label: "Fair", hex: "#f1d3bd" },
  { value: "light", label: "Light", hex: "#e3b48f" },
  { value: "medium", label: "Medium", hex: "#c68e62" },
  { value: "tan", label: "Tan", hex: "#a46b42" },
  { value: "deep", label: "Deep", hex: "#7a4a2c" },
  { value: "rich", label: "Rich", hex: "#4f2e1c" },
] as const;

export const UNDERTONES = [
  { value: "warm", label: "Warm" },
  { value: "cool", label: "Cool" },
  { value: "neutral", label: "Neutral" },
] as const;

export const STYLES = [
  { value: "classic", label: "Classic" },
  { value: "minimal", label: "Minimal" },
  { value: "bold", label: "Bold" },
  { value: "relaxed", label: "Relaxed" },
] as const;

export type SkinTone = (typeof SKIN_TONES)[number]["value"];
export type Undertone = (typeof UNDERTONES)[number]["value"];
export type Style = (typeof STYLES)[number]["value"];

export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(80, "Keep your name under 80 characters."),
  gender: z.enum(GENDERS.map((g) => g.value) as [Gender, ...Gender[]], { error: "Choose your gender." }),
  face_photo_path: z.string().min(1, "Add a face photo."),
  body_photo_path: z.string().min(1, "Add a full-body photo."),
  height_cm: measurement(50, 260),
  chest_cm: measurement(30, 250),
  waist_cm: measurement(30, 250),
  hip_cm: measurement(30, 250),
  skin_tone: z.enum(optionValues(SKIN_TONES)).nullable(),
  undertone: z.enum(optionValues(UNDERTONES)).nullable(),
  style: z.enum(optionValues(STYLES)).nullable(),
});

export type ProfileInput = z.output<typeof profileSchema>;
export type ProfileCutouts = { face_cutout: boolean; body_cutout: boolean };

export type Profile = Omit<ProfileInput, "gender"> & ProfileCutouts & {
  gender: Gender | null;
  face_url: string | null;
  body_url: string | null;
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

export function firstIssue(error: z.ZodError): { ok: false; error: string; field?: string } {
  const issue = error.issues[0];
  return { ok: false, error: issue?.message ?? "Check the form and try again.", field: issue?.path[0]?.toString() };
}
