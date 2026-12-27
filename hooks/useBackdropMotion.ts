"use client";
import { useSyncExternalStore } from "react";

const media = "(prefers-reduced-motion: reduce)";
const key = "reports-quest:still-background";
const changed = "reports-backdrop-change";
let temporary: boolean | undefined;

function listen(cb: () => void) {
  const preference = window.matchMedia(media);
  preference.addEventListener("change", cb);
  window.addEventListener("storage", cb);
  window.addEventListener(changed, cb);
  return () => {
    preference.removeEventListener("change", cb);
    window.removeEventListener("storage", cb);
    window.removeEventListener(changed, cb);
  };
}

function still() {
  if (temporary !== undefined) return temporary;
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
export function useStillBackground() {
  return useSyncExternalStore(listen, still, () => false);
}
export function setStillBackground(value: boolean) {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
    temporary = undefined;
  } catch {
    temporary = value;
  }
  window.dispatchEvent(new Event(changed));
  return temporary === undefined;
}
