"use client";

import { motion } from "motion/react";

const words = ["Everything", "you", "own,"];

export function HeroTitle() {
  return (
    <h1 aria-label="Everything you own, in view." className="font-display text-5xl leading-[1.02] sm:text-6xl xl:text-7xl">
      {words.map((word, i) => (
        <span key={word} className="mr-[0.22em] inline-block overflow-hidden pb-1 align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            {word}
          </motion.span>
        </span>
      ))}
      <span className="block overflow-hidden pb-2">
        <motion.span
          className="inline-block bg-linear-to-r from-[#f3c98b] via-accent to-[#c9773f] bg-clip-text pr-2 text-transparent italic"
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          transition={{ duration: 0.9, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          in view.
        </motion.span>
      </span>
    </h1>
  );
}
