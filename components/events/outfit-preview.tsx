"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Maximize2, RotateCcw, X } from "lucide-react";
import StatusMark from "@/components/react-bits/StatusMark/StatusMark";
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

function Wireframe() {
  return (
    <svg viewBox="0 0 200 300" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g fill="none" stroke="#ededed" strokeOpacity="0.45" strokeWidth="1.4">
        <ellipse cx="100" cy="42" rx="22" ry="28" />
        <path d="M72 78 Q100 66 128 78 L142 168 L118 168 L114 278 L86 278 L82 168 L58 168 Z" />
        <path d="M58 168 L42 230" />
        <path d="M142 168 L158 230" />
      </g>
    </svg>
  );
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
            <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-lg bg-ink/80 text-cream transition-colors group-hover:bg-raised">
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
                  className="absolute top-4 right-4 grid size-11 place-items-center rounded-lg bg-ink/80 text-cream transition-colors hover:bg-raised"
                >
                  <X className="size-5" />
                </button>
                <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-ink/80 px-3 py-1.5 text-sm">
                  Outfit {rank}
                </p>
              </div>
            ) : null}
          </dialog>
        </>
      ) : (
        <>
          <Photo src={bodyUrl} alt="" fit="contain" className="h-full w-full opacity-35 blur-[2px] grayscale" />
          {enabled && waiting ? (
            <>
              <div className="absolute inset-0 bg-ink/35" />
              <Wireframe />
              <span className="scan-line absolute inset-x-4 top-1/2 h-px bg-cream/40" />
            </>
          ) : null}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/20 p-6 text-center">
            {preview.status === "unavailable" ? (
              <p role="status" className="max-w-56 text-sm">{preview.error}</p>
            ) : !enabled ? (
              <p className="max-w-56 text-sm text-muted">
                Add <code className="text-cream">OPENAI_API_KEY</code> to see this outfit on you.
              </p>
            ) : preview.status === "failed" ? (
              <>
                <StatusMark
                  status="failed"
                  label={preview.error}
                  color="#ededed"
                  doneColor="#4cc38a"
                  errorColor="#e5484d"
                  strike={false}
                  size={18}
                  fontSize={13}
                />
                <Button variant="secondary" onClick={retry}>
                  <RotateCcw className="size-4" /> Try again
                </Button>
              </>
            ) : (
              <StatusMark
                status="running"
                label="Dressing you in this outfit"
                color="#ededed"
                doneColor="#4cc38a"
                errorColor="#e5484d"
                strike={false}
                size={18}
                fontSize={13}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
