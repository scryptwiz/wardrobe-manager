"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Maximize2, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import type { OutfitPreview } from "@/lib/events";

const POLL_MS = 3000;
const inFlight = new Map<number, Promise<OutfitPreview>>();

function requestPreview(outfitId: number, retry: boolean) {
  const running = inFlight.get(outfitId);
  if (running) return running;
  const request = fetch(`/api/outfits/${outfitId}/preview`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ retry }),
  })
    .then((response) => response.json() as Promise<OutfitPreview>)
    .catch((): OutfitPreview => ({ status: "failed", error: "Could not create this preview. Try again." }))
    .finally(() => inFlight.delete(outfitId));
  inFlight.set(outfitId, request);
  return request;
}

export function TryOn({
  outfitId,
  rank,
  initial,
  enabled,
  bodyUrl,
}: {
  outfitId: number;
  rank: number;
  initial: OutfitPreview;
  enabled: boolean;
  bodyUrl: string | null;
}) {
  const [local, setLocal] = useState<OutfitPreview | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(false);

  const preview = initial.status === "ready" ? initial : (local ?? initial);
  const waiting = preview.status === "idle" || preview.status === "pending";

  const run = useCallback(
    (retry: boolean) => {
      const attempt = async (again: boolean) => {
        const next = await requestPreview(outfitId, again);
        if (!mounted.current) return;
        setLocal(next);
        if (next.status === "pending" || next.status === "idle") {
          timer.current = setTimeout(() => attempt(false), POLL_MS);
        }
      };
      void attempt(retry);
    },
    [outfitId],
  );

  const resume = useRef(waiting);
  useEffect(() => {
    resume.current = waiting;
  }, [waiting]);

  useEffect(() => {
    mounted.current = true;
    if (enabled && resume.current) run(false);
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, [enabled, run]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  function retry() {
    setLocal({ status: "pending" });
    run(true);
  }

  const label = `You wearing outfit ${rank}`;

  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-raised">
      {preview.status === "ready" ? (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            onClick={() => setOpen(true)}
            aria-label={`View outfit ${rank} full screen`}
            className="group absolute inset-0 cursor-zoom-in"
          >
            <Photo src={preview.url} alt={label} className="h-full w-full" />
            <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-lg bg-ink/70 text-cream backdrop-blur transition-colors group-hover:bg-accent group-hover:text-accent-ink">
              <Maximize2 className="size-4" />
            </span>
          </motion.button>
          <dialog
            ref={dialog}
            aria-label={label}
            onClose={() => setOpen(false)}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
            className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-cream backdrop:bg-ink"
          >
            {open ? (
              <div className="relative h-full w-full">
                <Photo src={preview.url} alt={label} fit="contain" className="h-full w-full bg-ink!" />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close full screen"
                  className="absolute top-4 right-4 grid size-11 place-items-center rounded-lg bg-ink/80 text-cream backdrop-blur transition-colors hover:bg-accent hover:text-accent-ink"
                >
                  <X className="size-5" />
                </button>
                <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-ink/80 px-3 py-1.5 text-sm backdrop-blur">
                  Outfit {rank}
                </p>
              </div>
            ) : null}
          </dialog>
        </>
      ) : (
        <>
          <Photo src={bodyUrl} alt="" className="h-full w-full opacity-35 blur-[2px] grayscale" />
          {enabled && waiting ? (
            <span className="scan-line absolute inset-x-4 top-1/2 h-px bg-linear-to-r from-transparent via-accent to-transparent" />
          ) : null}
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/40 p-6 text-center">
            {preview.status === "unavailable" ? (
              <p className="max-w-56 text-sm">{preview.error}</p>
            ) : !enabled ? (
              <p className="max-w-56 text-sm text-muted">
                Add <code className="text-cream">OPENAI_API_KEY</code> to see this outfit on you.
              </p>
            ) : preview.status === "failed" ? (
              <>
                <p className="max-w-56 text-sm">{preview.error}</p>
                <Button variant="secondary" onClick={retry}>
                  <RotateCcw className="size-4" /> Try again
                </Button>
              </>
            ) : (
              <>
                <Sparkles className="size-6 animate-pulse text-accent" />
                <p className="text-sm">Dressing you in this outfit…</p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
