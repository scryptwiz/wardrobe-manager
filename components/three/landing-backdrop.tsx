"use client";

import dynamic from "next/dynamic";
import { SceneBoundary } from "./scene-boundary";
import { useCanAnimate3D } from "./use-webgl";

const LandingScene = dynamic(() => import("./landing-scene"), { ssr: false, loading: () => null });
const Silk = dynamic(() => import("@/components/react-bits/Silk/Silk"), { ssr: false, loading: () => null });

function StaticFigure() {
  return (
    <div className="absolute inset-0 flex items-start justify-center pt-24 md:items-center md:justify-end md:pt-0 md:pr-[14%]">
      <svg viewBox="0 0 120 260" className="h-[30vh] opacity-70 md:h-[64vh]" aria-hidden>
        <g fill="#3a3a3e">
          <ellipse cx="60" cy="26" rx="15" ry="19" />
          <rect x="54" y="42" width="12" height="12" rx="4" />
          <path d="M30 62 Q60 48 90 62 L84 140 Q60 150 36 140 Z" />
          <path d="M28 64 L14 140 L24 142 L38 80 Z" />
          <path d="M92 64 L106 140 L96 142 L82 80 Z" />
          <path d="M38 142 L42 248 L54 248 L58 150 Z" />
          <path d="M82 142 L78 248 L66 248 L62 150 Z" />
        </g>
        <ellipse cx="60" cy="252" rx="40" ry="5" fill="none" stroke="#ededed" strokeOpacity="0.16" />
      </svg>
    </div>
  );
}

export function LandingBackdrop() {
  const animate = useCanAnimate3D();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="sticky top-0 h-svh overflow-hidden bg-ink">
        {animate ? (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <Silk
                color="#2a2a2e"
                sheenColor="#ededed"
                speed={2.2}
                scale={0.58}
                sheen={0.3}
                depth={0.74}
                glow={0}
                noiseIntensity={0.8}
                mouseInteraction
                clickRipple={false}
                dpr={1}
              />
              <div className="absolute inset-0 hidden bg-[radial-gradient(ellipse_58%_72%_at_18%_48%,#141415e8_0%,#141415a8_44%,transparent_76%)] md:block" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_110%_52%_at_50%_92%,#141415f2_12%,#141415c2_54%,transparent_82%)] md:hidden" />
            </div>
            <SceneBoundary fallback={<StaticFigure />}>
              <LandingScene />
            </SceneBoundary>
          </>
        ) : (
          <StaticFigure />
        )}
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ink via-ink/85 to-transparent md:hidden" />
      </div>
    </div>
  );
}
