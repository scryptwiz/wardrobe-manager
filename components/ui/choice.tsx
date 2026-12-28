import type { ReactNode } from "react";

export function Chip({ selected, children, onClick }: { selected: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm text-muted transition-colors hover:text-cream aria-pressed:border-accent aria-pressed:bg-accent/15 aria-pressed:text-cream"
    >
      {children}
    </button>
  );
}

/** A row of chips. Optional choices clear when the selected chip is pressed again. */
export function Choice<T extends string>({
  label,
  hint,
  options,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  hint?: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  optional?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {hint ? <p className="-mt-1 mb-3 text-xs text-muted">{hint}</p> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Chip
            key={option.value}
            selected={value === option.value}
            onClick={() => onChange(optional && value === option.value ? null : option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function Rating({
  label,
  low,
  high,
  value,
  onChange,
  clearable = true,
}: {
  label: string;
  low: string;
  high: string;
  value: number | null;
  onChange: (value: number | null) => void;
  clearable?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${label} ${n}`}
            aria-pressed={value === n}
            onClick={() => onChange(clearable && value === n ? null : n)}
            className="min-h-11 rounded-lg border border-line text-sm text-muted transition-colors hover:text-cream aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink"
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}
