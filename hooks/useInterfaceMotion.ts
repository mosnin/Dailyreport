"use client";

import { useSyncExternalStore } from "react";
import { observeMotion, motionOff, stillSetting } from "@/lib/motion-preference";

export { setStillMotion } from "@/lib/motion-preference";
const server = () => false;

export function useStillSetting() {
  return useSyncExternalStore(observeMotion, stillSetting, server);
}

/** Hydrate with the server tree, then follow both system and workspace changes. */
export function useMotionOff() {
  return useSyncExternalStore(observeMotion, motionOff, server);
}
