"use client";

import { useCallback, useState } from "react";
import { releasePhoto, samePhoto, type CapturedPhoto } from "@/lib/photos/client";

export function usePhoto() {
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const replace = useCallback((next: CapturedPhoto | null) => {
    setPhoto((previous) => {
      if (previous && (!next || !samePhoto(previous, next))) releasePhoto(previous);
      return next;
    });
  }, []);
  return [photo, replace] as const;
}
