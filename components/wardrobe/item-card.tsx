"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import SpotlightCard from "@/components/react-bits/SpotlightCard/SpotlightCard";
import { Photo } from "@/components/ui/photo";
import { categoryLabel, itemLabel, type Item } from "@/lib/wardrobe";
import { FlipCard } from "./flip-card";

export function ItemCard({ item }: { item: Item }) {
  const [flipped, setFlipped] = useState(false);
  const label = itemLabel(item);

  return (
    <article className="group relative">
      <Link href={`/wardrobe/${item.id}`} transitionTypes={["nav-forward"]} className="block rounded-xl">
        <SpotlightCard
          className="bg-raised"
          spotlightColor="#ededed"
          intensity={0.22}
          spotlightSize={168}
          borderGlow={0.5}
          grain={0}
          ambient={false}
          overlay
        >
          <FlipCard
            flipped={flipped}
            className="aspect-[3/4]"
            front={<Photo src={item.front_url} alt={`${label}, front`} className="h-full w-full rounded-xl" />}
            back={<Photo src={item.back_url} alt={`${label}, back`} className="h-full w-full rounded-xl" />}
          />
        </SpotlightCard>
        <div className="px-1 pt-3">
          <h2 className="truncate font-medium">{label}</h2>
          <p className="text-xs text-muted">
            {categoryLabel(item.category)} · {flipped ? "Back" : "Front"}
          </p>
        </div>
      </Link>
      {item.status === "laundry" ? (
        <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-ink/80 px-2.5 py-1 text-xs text-muted">
          In laundry
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label={`Show ${flipped ? "front" : "back"} of ${label}`}
        className="absolute top-2.5 right-2.5 grid size-10 place-items-center rounded-lg bg-ink/80 text-cream transition-colors hover:bg-raised"
      >
        <RefreshCw className="size-4" strokeWidth={1.5} />
      </button>
    </article>
  );
}
