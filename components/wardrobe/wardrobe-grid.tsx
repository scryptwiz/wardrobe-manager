"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Plus, Search, Shirt } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { CATEGORIES, categoryLabel, itemLabel, type Category, type Item } from "@/lib/wardrobe";
import { ItemCard } from "./item-card";

export function WardrobeGrid({ items }: { items: Item[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return [itemLabel(item), item.colour ?? "", categoryLabel(item.category)].some((v) => v.toLowerCase().includes(q));
    });
  }, [items, query, category]);

  if (items.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-20 text-center"
      >
        <Shirt className="mb-4 size-10 text-accent" />
        <h2 className="font-display text-2xl">Your wardrobe is empty</h2>
        <p className="mt-2 mb-6 max-w-xs text-sm text-muted">Add your first piece with a photo of its front and back.</p>
        <ButtonLink href="/wardrobe/new" transitionTypes={["nav-forward"]}>
          <Plus className="size-4" /> Add your first piece
        </ButtonLink>
      </motion.div>
    );
  }

  const filters = [{ value: "all" as const, plural: "All" }, ...CATEGORIES];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Search wardrobe"
            placeholder="Search by name or colour"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${inputClass} pl-11`}
          />
        </div>
        <div role="group" aria-label="Filter by category" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {filters.map((f) => {
            const count = f.value === "all" ? items.length : items.filter((i) => i.category === f.value).length;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={category === f.value}
                onClick={() => setCategory(f.value)}
                className="min-h-10 shrink-0 rounded-lg border border-line px-4 text-sm text-muted transition-colors hover:text-cream aria-pressed:border-accent aria-pressed:bg-accent/15 aria-pressed:text-cream"
              >
                {f.plural} <span className="text-xs opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-line px-6 py-14 text-center">
          <p className="text-muted">No pieces match your search.</p>
          <Button
            variant="ghost"
            className="mt-3"
            onClick={() => {
              setQuery("");
              setCategory("all");
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item, i) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 20, rotateX: 10 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.4, delay: Math.min(i, 8) * 0.04 }}
              style={{ transformPerspective: 900 }}
            >
              <ItemCard item={item} />
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
