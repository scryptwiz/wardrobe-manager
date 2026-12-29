"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Pause, Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { FabricInspect } from "@/components/wardrobe/fabric-inspect";
import { FlipCard } from "@/components/wardrobe/flip-card";
import { SceneBoundary } from "./scene-boundary";
import type { TurntableControl } from "./turntable-scene";
import { useCanAnimate3D } from "./use-webgl";

const TurntableScene = dynamic(() => import("./turntable-scene"), { ssr: false, loading: () => null });

export function Turntable({ front, back, label }: { front: string | null; back: string | null; label: string }) {
  const animate = useCanAnimate3D() && Boolean(front && back);
  const control = useRef<TurntableControl>({ target: 0, dragging: false });
  const lastX = useRef(0);
  const [side, setSide] = useState<"front" | "back">("front");
  const [spinning, setSpinning] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const photo = side === "front" ? front : back;

  const flat = (
    <FlipCard
      flipped={side === "back"}
      className="h-full w-full"
      front={<Photo src={front} alt={`${label}, front`} fit="contain" className="h-full w-full rounded-xl" preload />}
      back={<Photo src={back} alt={`${label}, back`} fit="contain" className="h-full w-full rounded-xl" />}
    />
  );

  useEffect(() => {
    if (!spinning) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      control.current.target += ((now - last) / 1000) * 0.6;
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [spinning]);

  function syncSide() {
    const turns = Math.round(control.current.target / Math.PI);
    setSide(Math.abs(turns) % 2 === 0 ? "front" : "back");
  }

  function flip() {
    const c = control.current;
    setSpinning(false);
    if (animate) {
      c.target = (Math.round(c.target / Math.PI) + 1) * Math.PI;
      syncSide();
    } else {
      setSide((s) => (s === "front" ? "back" : "front"));
    }
  }

  function toggleSpin() {
    const c = control.current;
    setSpinning(!spinning);
    if (spinning) {
      c.target = Math.round(c.target / Math.PI) * Math.PI;
      syncSide();
    }
  }

  if (inspecting && photo) {
    return (
      <FabricInspect
        src={photo}
        alt={`${label}, ${side}`}
        onFlip={() => setSide((value) => (value === "front" ? "back" : "front"))}
        onClose={() => setInspecting(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {animate && front && back ? (
        <div
          role="img"
          aria-label={`${label} turntable preview`}
          className="relative aspect-[4/5] cursor-grab touch-pan-y overflow-hidden rounded-xl border border-line bg-panel select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            lastX.current = e.clientX;
            control.current.dragging = true;
            setSpinning(false);
          }}
          onPointerMove={(e) => {
            if (!control.current.dragging) return;
            control.current.target += (e.clientX - lastX.current) * 0.012;
            lastX.current = e.clientX;
          }}
          onPointerUp={() => {
            control.current.dragging = false;
            syncSide();
          }}
          onPointerCancel={() => {
            control.current.dragging = false;
          }}
        >
          <SceneBoundary fallback={flat}>
            <TurntableScene front={front} back={back} control={control} />
          </SceneBoundary>
        </div>
      ) : (
        <div className="aspect-[4/5]">{flat}</div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" onClick={flip}>
          <RefreshCw className="size-4" /> {spinning ? "Flip" : `Show ${side === "front" ? "back" : "front"}`}
        </Button>
        {animate ? (
          <Button variant="ghost" onClick={toggleSpin} aria-pressed={spinning}>
            {spinning ? <Pause className="size-4" /> : <Play className="size-4" />} {spinning ? "Stop" : "Spin"}
          </Button>
        ) : null}
        {photo ? (
          <Button
            variant="ghost"
            onClick={() => {
              setSpinning(false);
              setInspecting(true);
            }}
          >
            Inspect fabric
          </Button>
        ) : null}
      </div>
    </div>
  );
}
