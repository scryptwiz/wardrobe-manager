"use client";

import { motion } from "motion/react";

const words = ["Everything", "you", "own,"];

export function HeroTitle() {
  return (
    <h1 aria-label="Everything you own, in view" className="font-display text-5xl leading-[1.02] tracking-[-0.03em] sm:text-6xl xl:text-7xl">
      {words.map((word, i) => (
        <span key={word} className="mr-[0.22em] inline-block overflow-hidden pb-1 align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 + i * 0.05, ease: [0.22, 1, 0.36, 1] }}
          >
            {word}
          </motion.span>
        </span>
      ))}
      <span className="block overflow-hidden pb-2">
        <motion.span
          className="inline-block"
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          transition={{ duration: 0.45, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          in view
        </motion.span>
      </span>
    </h1>
  );
}
