"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { FormError } from "@/components/ui/field";
import { setFeedback } from "@/lib/actions/events";
import type { Outfit, OutfitPreview, Verdict } from "@/lib/events";
import { categoryLabel, COLOURS, itemLabel } from "@/lib/wardrobe";
import { TryOn } from "./outfit-preview";

type Feedback = { verdict: Verdict | null; worn: boolean };

export function OutfitCard({
  outfit,
  preview,
  previewEnabled,
  bodyUrl,
}: {
  outfit: Outfit;
  preview: OutfitPreview;
  previewEnabled: boolean;
  bodyUrl: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [feedback, setOptimistic] = useOptimistic<Feedback>({ verdict: outfit.verdict, worn: outfit.worn_at != null });

  function save(next: Feedback) {
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const result = await setFeedback(outfit.id, next);
      if (!result.ok) setError(result.error);
    });
  }

  const toggle = (verdict: Verdict) =>
    save({ ...feedback, verdict: feedback.verdict === verdict ? null : verdict });

  const action =
    "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm text-muted transition-colors hover:text-cream aria-pressed:border-accent aria-pressed:bg-accent/15 aria-pressed:text-cream";

  return (
    <article
      aria-label={`Outfit ${outfit.rank}`}
      className={`flex h-full flex-col rounded-xl border bg-panel p-4 transition-opacity ${
        feedback.worn || feedback.verdict === "liked" ? "border-accent/60" : "border-line"
      } ${feedback.verdict === "rejected" ? "opacity-60" : ""}`}
    >
      <header className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl">Outfit {outfit.rank}</h2>
        <p className="text-xs text-muted">{outfit.score}% match</p>
      </header>

      {outfit.items.length ? (
        <>
          <TryOn outfitId={outfit.id} rank={outfit.rank} initial={preview} enabled={previewEnabled} bodyUrl={bodyUrl} />
          <ul className="mt-4 divide-y divide-line/60">
            {outfit.items.map((item) => {
              const swatch = COLOURS.find((c) => c.name === item.colour)?.hex;
              return (
                <li key={item.id}>
                  <Link
                    href={`/wardrobe/${item.id}`}
                    transitionTypes={["nav-forward"]}
                    className="flex items-center gap-2.5 py-2 text-sm transition-colors hover:text-accent"
                  >
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full border border-line"
                      style={{ background: swatch ?? "transparent" }}
                    />
                    <span className="min-w-0 flex-1 truncate">{itemLabel(item)}</span>
                    <span className="shrink-0 text-xs text-muted">
                      {categoryLabel(item.category)}
                      {item.status === "laundry" ? " · In laundry" : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted">These pieces were removed from your wardrobe.</p>
      )}

      <p className="mt-4 mb-4 flex-1 text-sm leading-relaxed text-muted">{outfit.reason}</p>

      <FormError message={error} />
      <div className="mt-2 flex gap-2">
        <button type="button" aria-pressed={feedback.verdict === "liked"} onClick={() => toggle("liked")} className={action}>
          <ThumbsUp className="size-4" /> Like
        </button>
        <button
          type="button"
          aria-pressed={feedback.verdict === "rejected"}
          onClick={() => toggle("rejected")}
          className={action}
        >
          <ThumbsDown className="size-4" /> Pass
        </button>
        <button
          type="button"
          aria-pressed={feedback.worn}
          onClick={() => save({ ...feedback, worn: !feedback.worn })}
          className={action}
        >
          <Check className="size-4" /> Worn
        </button>
      </div>
    </article>
  );
}
