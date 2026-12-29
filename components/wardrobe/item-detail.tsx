"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Pencil, Trash2 } from "lucide-react";
import { Turntable } from "@/components/three/turntable";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { deleteItem, setItemStatus, updateItem } from "@/lib/actions/items";
import {
  categoryLabel,
  FABRICS,
  firstIssue,
  FITS,
  itemDetailsSchema,
  itemLabel,
  LENGTHS,
  optionLabel,
  PATTERNS,
  type Item,
  type ItemStatus,
} from "@/lib/wardrobe";
import { draftFrom, ItemFields } from "./item-fields";

export function ItemDetail({ item }: { item: Item }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFrom(item));
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useOptimistic<ItemStatus>(item.status);
  const label = itemLabel(item);

  function changeStatus(next: ItemStatus) {
    if (next === status) return;
    setError(null);
    startTransition(async () => {
      setStatus(next);
      const result = await setItemStatus(item.id, next);
      if (!result.ok) setError(result);
    });
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = itemDetailsSchema.safeParse(draft);
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await updateItem(item.id, parsed.data);
      if (result.ok) setEditing(false);
      else setError(result);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteItem(item.id);
      if (result.ok) router.replace("/wardrobe");
      else setError(result);
    });
  }

  const facts = [
    ["Category", categoryLabel(item.category)],
    ["Colour", item.colour ?? "Not set"],
    ["Formality", item.formality ? `${item.formality} / 5` : "Not set"],
    ["Warmth", item.warmth ? `${item.warmth} / 5` : "Not set"],
    ["Rain-safe", item.rain_safe ? "Yes" : "No"],
    ...(item.fit ? [["Fit", optionLabel(FITS, item.fit)]] : []),
    ...(item.length ? [["Length", optionLabel(LENGTHS, item.length)]] : []),
    ...(item.pattern ? [["Pattern", optionLabel(PATTERNS, item.pattern)]] : []),
    ...(item.fabric ? [["Fabric", optionLabel(FABRICS, item.fabric)]] : []),
  ];

  return (
    <div className="grid gap-8 md:grid-cols-2 md:items-start">
      <div className="mx-auto w-full max-w-md md:sticky md:top-24">
        <Turntable front={item.front_url} back={item.back_url} label={label} />
      </div>

      <div className="space-y-6">
        <div>
          <p className="mb-2 flex items-center gap-3 text-sm text-muted">
            <span className="h-px w-8 bg-line" />
            {categoryLabel(item.category)}
          </p>
          <h1 className="font-display text-3xl break-words sm:text-4xl">{label}</h1>
        </div>

        <div role="group" aria-label="Laundry status" className="inline-flex rounded-lg border border-line bg-panel p-1">
          {(["clean", "laundry"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => changeStatus(value)}
              className="min-h-10 rounded-md px-5 text-sm text-muted transition-colors aria-pressed:bg-cream aria-pressed:text-ink"
            >
              {value === "clean" ? "Clean" : "In laundry"}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.form
              key="edit"
              onSubmit={save}
              noValidate
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              <ItemFields
                draft={draft}
                onChange={(next) => {
                  setError(null);
                  setDraft(next);
                }}
                error={error}
              />
              <FormError message={error && !["name", "category"].includes(error.field ?? "") ? error.error : null} />
              <div className="flex gap-3">
                <Button type="submit" disabled={pending}>
                  {pending ? "Saving…" : "Save changes"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={pending}
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </motion.form>
          ) : (
            <motion.div
              key="view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              <dl className="divide-y divide-line/70 rounded-xl border border-line bg-panel px-5">
                {facts.map(([term, value]) => (
                  <div key={term} className="flex justify-between py-3.5 text-sm">
                    <dt className="text-muted">{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <FormError message={error?.error} />
              {confirming ? (
                <div className="rounded-xl border border-danger/40 bg-danger/10 p-5">
                  <p className="mb-4 text-sm">Delete {label} and both of its photos? This can&apos;t be undone.</p>
                  <div className="flex gap-3">
                    <Button variant="danger" onClick={remove} disabled={pending}>
                      {pending ? "Deleting…" : "Delete piece"}
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
                      Keep it
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDraft(draftFrom(item));
                      setError(null);
                      setEditing(true);
                    }}
                  >
                    <Pencil className="size-4" /> Edit details
                  </Button>
                  <Button variant="danger" onClick={() => setConfirming(true)}>
                    <Trash2 className="size-4" /> Delete
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
