"use client";

import { useEffect } from "react";
import { openingSound, observeOpeningSound } from "@/lib/app-launch";
import { useSound, preloadSound, soundContext, releaseSound } from "./react-bits-sound";
import stardust from "./stardust";

const tune = { pitch: -12, tone: 0.74, length: 1.1, space: 0.66, punch: 1, variation: 0.11 };
const gestures = ["pointerup", "touchend", "keydown", "click"] as const;

export default function OpeningSound() {
  const play = useSound(stardust, tune);
  useEffect(() => {
    if (!openingSound() || document.hidden || !window.OfflineAudioContext || !window.AudioBuffer) return;
    let context: AudioContext;
    try {
      context = soundContext();
    } catch {
      return;
    }
    let done = false;
    let playing = false;
    const end = window.setTimeout(dispose, 15_000);
    const unwatch = observeOpeningSound(() => { if (!openingSound()) dispose(); });
    const stopOnHide = () => { if (document.hidden) dispose(); };
    function detach() {
      for (const event of gestures) window.removeEventListener(event, unlock, true);
      context.removeEventListener("statechange", ready);
    }
    function dispose() {
      if (done) return;
      done = true;
      detach();
      clearTimeout(end);
      document.removeEventListener("visibilitychange", stopOnHide);
      window.removeEventListener("pagehide", dispose);
      unwatch();
      releaseSound(context);
    }
    function ready() {
      if (done || playing || context.state !== "running") return;
      if (!openingSound() || document.hidden) return dispose();
      playing = true;
      detach();
      void play().then(dispose, dispose);
    }
    function unlock() {
      if (done || playing) return;
      if (context.state === "running") return ready();
      // Some browsers reject autoplay. Others leave resume() pending until
      // a gesture. Reuse one context and start one source in either case.
      void context.resume().then(ready, () => undefined);
    }
    for (const event of gestures) window.addEventListener(event, unlock, { capture: true, passive: true });
    context.addEventListener("statechange", ready);
    document.addEventListener("visibilitychange", stopOnHide);
    window.addEventListener("pagehide", dispose);
    preloadSound(stardust, tune);
    unlock();
    return dispose;
  }, [play]);
  return null;
}
