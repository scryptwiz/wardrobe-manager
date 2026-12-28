"use client";

import { useSyncExternalStore } from "react";

let supported: boolean | undefined;

function detect() {
  if (supported === undefined) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      supported = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}

const query = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** True only in the browser when WebGL works and the visitor hasn't asked for reduced motion. */
export function useCanAnimate3D() {
  return useSyncExternalStore(
    subscribe,
    () => !window.matchMedia(query).matches && detect(),
    () => false,
  );
}
