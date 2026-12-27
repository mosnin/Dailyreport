"use client";
import { useSyncExternalStore } from "react";

const media = "(prefers-reduced-motion: reduce)";
function listen(cb: () => void) {
  const preference = window.matchMedia(media);
  preference.addEventListener("change", cb);
  return () => preference.removeEventListener("change", cb);
}
let graphics: boolean | undefined;
function supported() {
  if (window.matchMedia(media).matches) return false;
  if (graphics === undefined) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      graphics = Boolean(context);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      graphics = false;
    }
  }
  return graphics;
}
// Start with the same static background on the server and on first paint.
// Load the WebGL renderer only on capable devices with motion enabled.
export function useBackdropMotion() {
  return useSyncExternalStore(listen, supported, () => false);
}
