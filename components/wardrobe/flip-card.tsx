"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export function FlipCard({
  flipped,
  front,
  back,
  className = "",
}: {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flip-scene ${className}`}>
      <motion.div
        className="flip-card relative h-full w-full"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 18 }}
      >
        <div className="flip-face absolute inset-0" aria-hidden={flipped}>
          {front}
        </div>
        <div className="flip-face absolute inset-0" style={{ transform: "rotateY(180deg)" }} aria-hidden={!flipped}>
          {back}
        </div>
      </motion.div>
    </div>
  );
}
