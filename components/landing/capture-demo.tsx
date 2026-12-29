"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { FlipCard } from "@/components/wardrobe/flip-card";

function Shirt({ back }: { back?: boolean }) {
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-xl border border-line bg-panel p-6">
      <svg viewBox="0 0 100 100" className="w-3/4" aria-hidden>
        <path
          d={back ? "M38 12 L22 18 L4 40 L18 50 L26 40 L26 90 L74 90 L74 40 L82 50 L96 40 L78 18 L62 12 Q50 16 38 12Z" : "M38 12 L22 18 L4 40 L18 50 L26 40 L26 90 L74 90 L74 40 L82 50 L96 40 L78 18 L62 12 Q50 30 38 12Z"}
          fill="#2f3d5c"
          stroke="#ededed"
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />
        {back ? <rect x="40" y="30" width="20" height="8" rx="2" fill="#ededed" opacity="0.35" /> : <rect x="56" y="38" width="10" height="10" rx="1.5" fill="none" stroke="#ededed" strokeOpacity="0.35" strokeWidth="1.2" />}
      </svg>
      <span className="mt-4 text-xs text-muted">{back ? "Back" : "Front"}</span>
    </div>
  );
}

export function CaptureDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!inView || reduced) return;
    const id = setInterval(() => setFlipped((value) => !value), 2800);
    return () => clearInterval(id);
  }, [inView, reduced]);

  return (
    <div ref={ref} className="mx-auto w-36 shrink-0 sm:mx-0 sm:w-52 md:w-40 lg:w-52">
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label="Flip the example piece"
        className="block w-full rounded-xl"
      >
        <FlipCard flipped={flipped} front={<Shirt />} back={<Shirt back />} className="aspect-[3/4]" />
      </button>
      <p className="mt-2 text-center text-xs text-muted">Tap to flip</p>
    </div>
  );
}
