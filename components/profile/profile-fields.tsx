"use client";

import { Choice } from "@/components/ui/choice";
import { Field, Input } from "@/components/ui/field";
import {
  GENDERS,
  optionLabel,
  SKIN_TONES,
  STYLES,
  UNDERTONES,
  type Gender,
  type Profile,
  type SkinTone,
  type Style,
  type Undertone,
} from "@/lib/wardrobe";

export const MEASUREMENTS = [
  { key: "height_cm", label: "Height" },
  { key: "chest_cm", label: "Chest" },
  { key: "waist_cm", label: "Waist" },
  { key: "hip_cm", label: "Hips" },
] as const;

type MeasurementKey = (typeof MEASUREMENTS)[number]["key"];

export type ProfileDraft = {
  display_name: string;
  gender: Gender | null;
  skin_tone: SkinTone | null;
  undertone: Undertone | null;
  style: Style | null;
} & Record<MeasurementKey, string>;

export function toDraft(profile?: Partial<Profile>): ProfileDraft {
  const text = (value: number | null | undefined) => (value == null ? "" : String(value));
  return {
    display_name: profile?.display_name ?? "",
    gender: profile?.gender ?? null,
    skin_tone: profile?.skin_tone ?? null,
    undertone: profile?.undertone ?? null,
    style: profile?.style ?? null,
    height_cm: text(profile?.height_cm),
    chest_cm: text(profile?.chest_cm),
    waist_cm: text(profile?.waist_cm),
    hip_cm: text(profile?.hip_cm),
  };
}

export function fromDraft(draft: ProfileDraft) {
  const num = (value: string) => (value.trim() === "" ? null : Number(value));
  return {
    display_name: draft.display_name,
    gender: draft.gender,
    skin_tone: draft.skin_tone,
    undertone: draft.undertone,
    style: draft.style,
    height_cm: num(draft.height_cm),
    chest_cm: num(draft.chest_cm),
    waist_cm: num(draft.waist_cm),
    hip_cm: num(draft.hip_cm),
  };
}

export function ProfileFields({
  draft,
  onChange,
  error,
}: {
  draft: ProfileDraft;
  onChange: (draft: ProfileDraft) => void;
  error?: { field?: string; error: string } | null;
}) {
  const errorFor = (key: string) => (error?.field === key ? error.error : null);
  return (
    <div className="space-y-6">
      <Field label="Your name" error={errorFor("display_name")}>
        <Input
          value={draft.display_name}
          maxLength={80}
          autoComplete="given-name"
          aria-invalid={Boolean(errorFor("display_name"))}
          onChange={(e) => onChange({ ...draft, display_name: e.target.value })}
        />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Gender</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.gender === value}
              onClick={() => onChange({ ...draft, gender: value })}
              className="min-h-10 rounded-lg border border-line px-5 text-sm text-muted transition-colors hover:text-cream aria-pressed:border-cream/20 aria-pressed:bg-raised aria-pressed:text-cream"
            >
              {label}
            </button>
          ))}
        </div>
        {errorFor("gender") ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {errorFor("gender")}
          </p>
        ) : null}
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Measurements</legend>
        <p className="mb-4 text-xs text-muted">Optional, in centimetres.</p>
        <div className="grid grid-cols-2 gap-4">
          {MEASUREMENTS.map(({ key, label }) => (
            <Field key={key} label={`${label} (cm)`} error={errorFor(key)}>
              <Input
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0}
                value={draft[key]}
                aria-invalid={Boolean(errorFor(key))}
                onChange={(e) => onChange({ ...draft, [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      </fieldset>
      <div className="space-y-6 border-t border-line/70 pt-6">
        <p className="text-xs text-muted">Optional. Outfit suggestions use these to favour colours and cuts that suit you.</p>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            Skin tone{" "}
            {draft.skin_tone ? (
              <span className="font-normal text-muted">· {optionLabel(SKIN_TONES, draft.skin_tone)}</span>
            ) : null}
          </legend>
          <div className="flex flex-wrap gap-2.5">
            {SKIN_TONES.map((tone) => (
              <button
                key={tone.value}
                type="button"
                title={tone.label}
                aria-label={`${tone.label} skin tone`}
                aria-pressed={draft.skin_tone === tone.value}
                onClick={() => onChange({ ...draft, skin_tone: draft.skin_tone === tone.value ? null : tone.value })}
                style={{ background: tone.hex }}
                className="size-10 rounded-full border border-cream/15 transition-colors hover:border-cream/40 aria-pressed:ring-2 aria-pressed:ring-accent aria-pressed:ring-offset-2 aria-pressed:ring-offset-ink"
              />
            ))}
          </div>
        </fieldset>
        <Choice
          label="Undertone"
          hint="Warm leans golden, cool leans pink or blue, neutral sits between."
          options={UNDERTONES}
          value={draft.undertone}
          onChange={(undertone) => onChange({ ...draft, undertone })}
          optional
        />
        <Choice
          label="Your style"
          options={STYLES}
          value={draft.style}
          onChange={(style) => onChange({ ...draft, style })}
          optional
        />
      </div>
    </div>
  );
}
