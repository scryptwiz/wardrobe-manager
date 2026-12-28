"use client";

import dynamic from "next/dynamic";
import { SceneBoundary } from "./scene-boundary";
import { useCanAnimate3D } from "./use-webgl";

const LandingScene = dynamic(() => import("./landing-scene"), { ssr: false, loading: () => null });

function StaticFigure() {
  return (
    <div className="absolute inset-0 flex items-start justify-center pt-24 md:items-center md:justify-end md:pt-0 md:pr-[14%]">
      <svg viewBox="0 0 120 260" className="h-[30vh] opacity-70 md:h-[64vh]" aria-hidden>
        <defs>
          <linearGradient id="figure" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e6d6bd" />
            <stop offset="1" stopColor="#8a5a2b" />
          </linearGradient>
        </defs>
        <g fill="url(#figure)">
          <ellipse cx="60" cy="26" rx="15" ry="19" />
          <rect x="54" y="42" width="12" height="12" rx="4" />
          <path d="M30 62 Q60 48 90 62 L84 140 Q60 150 36 140 Z" />
          <path d="M28 64 L14 140 L24 142 L38 80 Z" />
          <path d="M92 64 L106 140 L96 142 L82 80 Z" />
          <path d="M38 142 L42 248 L54 248 L58 150 Z" />
          <path d="M82 142 L78 248 L66 248 L62 150 Z" />
        </g>
        <ellipse cx="60" cy="252" rx="40" ry="5" fill="none" stroke="#e0a458" strokeOpacity="0.6" />
      </svg>
    </div>
  );
}

export function LandingBackdrop() {
  const animate = useCanAnimate3D();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_38%,rgba(224,164,88,0.24),transparent_55%),radial-gradient(ellipse_at_10%_90%,rgba(156,61,58,0.22),transparent_50%),radial-gradient(ellipse_at_20%_10%,rgba(61,79,117,0.22),transparent_45%)]" />
        <div className="landing-grid absolute inset-0" />
        <p className="landing-outline absolute inset-x-0 top-[14%] text-center font-display text-[21vw] leading-none tracking-tight whitespace-nowrap select-none md:top-[12%] md:text-[20vw]">
          Wardrobe
        </p>
        {animate ? (
          <SceneBoundary fallback={<StaticFigure />}>
            <LandingScene />
          </SceneBoundary>
        ) : (
          <StaticFigure />
        )}
        <div className="landing-grain absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-ink via-ink/70 to-transparent md:hidden" />
      </div>
    </div>
  );
}
