"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { categoryLabel, itemLabel, type Item } from "@/lib/wardrobe";
import { FlipCard } from "./flip-card";

export function ItemCard({ item }: { item: Item }) {
  const [flipped, setFlipped] = useState(false);
  const label = itemLabel(item);

  return (
    <article className="group relative">
      <Link href={`/wardrobe/${item.id}`} transitionTypes={["nav-forward"]} className="block rounded-xl">
        <FlipCard
          flipped={flipped}
          className="aspect-[3/4]"
          front={<Photo src={item.front_url} alt={`${label}, front`} className="h-full w-full rounded-xl" />}
          back={<Photo src={item.back_url} alt={`${label}, back`} className="h-full w-full rounded-xl" />}
        />
        <div className="px-1 pt-3">
          <h2 className="truncate font-medium">{label}</h2>
          <p className="text-xs text-muted">
            {categoryLabel(item.category)} · {flipped ? "Back" : "Front"}
          </p>
        </div>
      </Link>
      {item.status === "laundry" ? (
        <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-ink/80 px-2.5 py-1 text-[11px] text-accent backdrop-blur">
          In laundry
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label={`Show ${flipped ? "front" : "back"} of ${label}`}
        className="absolute top-2.5 right-2.5 grid size-10 place-items-center rounded-lg bg-ink/75 text-cream backdrop-blur transition-colors hover:bg-accent hover:text-accent-ink"
      >
        <RefreshCw className="size-4" />
      </button>
    </article>
  );
}
