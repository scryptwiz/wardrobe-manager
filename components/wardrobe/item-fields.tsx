"use client";

import { Chip, Choice, Rating } from "@/components/ui/choice";
import { Field, Input } from "@/components/ui/field";
import { CATEGORIES, COLOURS, FABRICS, FITS, itemLabel, LENGTHS, PATTERNS, type Category, type ItemDetails } from "@/lib/wardrobe";

export type ItemDraft = Omit<ItemDetails, "category" | "name"> & { category: Category | null; name: string };

export const EMPTY_DRAFT: ItemDraft = {
  name: "",
  category: null,
  colour: null,
  formality: null,
  warmth: null,
  rain_safe: false,
  fit: null,
  length: null,
  pattern: null,
  fabric: null,
};

export function draftFrom(item: ItemDetails): ItemDraft {
  return {
    name: item.name ?? "",
    category: item.category,
    colour: item.colour,
    formality: item.formality,
    warmth: item.warmth,
    rain_safe: item.rain_safe,
    fit: item.fit,
    length: item.length,
    pattern: item.pattern,
    fabric: item.fabric,
  };
}

export function ItemFields({
  draft,
  onChange,
  error,
}: {
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  error?: { error: string; field?: string } | null;
}) {
  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => onChange({ ...draft, [key]: value });
  const errorFor = (key: string) => (error?.field === key ? error.error : null);
  const fallback = draft.category ? itemLabel({ name: null, colour: draft.colour, category: draft.category }) : null;

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Category</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c.value} selected={draft.category === c.value} onClick={() => set("category", c.value)}>
              {c.label}
            </Chip>
          ))}
        </div>
        {errorFor("category") ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {errorFor("category")}
          </p>
        ) : null}
      </fieldset>

      <Field
        label="Name (optional)"
        error={errorFor("name")}
        hint={fallback ? `Leave blank to call it "${fallback}".` : "A nickname or the product name."}
      >
        <Input
          value={draft.name}
          maxLength={80}
          placeholder="e.g. Sunday linen shirt"
          aria-invalid={Boolean(errorFor("name"))}
          onChange={(e) => set("name", e.target.value)}
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Colour {draft.colour ? <span className="font-normal text-muted">· {draft.colour}</span> : null}
        </legend>
        <div className="flex flex-wrap gap-2.5">
          {COLOURS.map((c) => (
            <button
              key={c.name}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={draft.colour === c.name}
              onClick={() => set("colour", draft.colour === c.name ? null : c.name)}
              style={{ background: c.hex }}
              className="size-9 rounded-full border border-cream/15 transition-colors hover:border-cream/40 aria-pressed:ring-2 aria-pressed:ring-accent aria-pressed:ring-offset-2 aria-pressed:ring-offset-ink"
            />
          ))}
        </div>
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Rating label="Formality" low="Casual" high="Formal" value={draft.formality} onChange={(v) => set("formality", v)} />
        <Rating label="Warmth" low="Light" high="Warm" value={draft.warmth} onChange={(v) => set("warmth", v)} />
      </div>

      <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-lg border border-line bg-panel px-4">
        <span className="text-sm font-medium">Rain-safe</span>
        <input
          type="checkbox"
          checked={draft.rain_safe}
          onChange={(e) => set("rain_safe", e.target.checked)}
          className="size-5 accent-accent"
        />
      </label>

      <div className="space-y-5 border-t border-line/70 pt-6">
        <p className="text-xs text-muted">Optional details that help the outfit suggestions.</p>
        {draft.category === "shoes" ? null : (
          <>
            <Choice label="Fit" options={FITS} value={draft.fit} onChange={(v) => set("fit", v)} optional />
            <Choice label="Length" options={LENGTHS} value={draft.length} onChange={(v) => set("length", v)} optional />
          </>
        )}
        <Choice label="Pattern" options={PATTERNS} value={draft.pattern} onChange={(v) => set("pattern", v)} optional />
        <Choice label="Fabric" options={FABRICS} value={draft.fabric} onChange={(v) => set("fabric", v)} optional />
      </div>
    </div>
  );
}
