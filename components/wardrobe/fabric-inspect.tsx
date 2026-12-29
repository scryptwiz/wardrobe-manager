"use client";

import FocusLens from "@/components/react-bits/FocusLens/FocusLens";
import { Button } from "@/components/ui/button";

export function FabricInspect({
  src,
  alt,
  onFlip,
  onClose,
}: {
  src: string;
  alt: string;
  onFlip: () => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <FocusLens
        src={src}
        alt={alt}
        width="100%"
        aspectRatio="4 / 5"
        radius={12}
        zoom={2.2}
        diameter={168}
        refraction={0.55}
        dispersion={0}
        className="w-full border border-line"
      />
      <p className="text-center text-xs text-muted">Move across the cloth to inspect the weave. Click to pin the lens.</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" onClick={onFlip}>
          Show other side
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Done inspecting
        </Button>
      </div>
    </div>
  );
}
