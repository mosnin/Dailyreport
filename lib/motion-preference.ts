// Shared between React, the graph engine and the standalone marketing field.
// Keep the original storage key so people who chose less motion keep it.
export const motionKey = "reports-quest:still-background";
const listeners = new Set<() => void>();
let preference: MediaQueryList | undefined;
let temporary: boolean | undefined;
let stored: boolean | undefined;

function readSetting() {
  try {
    return localStorage.getItem(motionKey) === "1";
  } catch {
    return false;
  }
}

// The explicit preference is distinct from the effective system setting.
// Choosing System while the OS requests less motion must still be possible.
export function stillSetting() {
  if (typeof window === "undefined") return false;
  return temporary ?? stored ?? readSetting();
}

export function motionOff() {
  return (
    typeof window !== "undefined" &&
    (stillSetting() ||
      Boolean((preference ?? window.matchMedia?.("(prefers-reduced-motion: reduce)"))?.matches))
  );
}

function publish() {
  for (const update of Array.from(listeners)) update();
}

function refresh(event: StorageEvent | PageTransitionEvent) {
  if ("key" in event && event.key !== motionKey && event.key !== null) return;
  stored = readSetting();
  publish();
}

export function observeMotion(update: () => void) {
  if (!listeners.size) {
    preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    stored = readSetting();
    preference.addEventListener("change", publish);
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
  }
  listeners.add(update);
  return () => {
    listeners.delete(update);
    if (!listeners.size) {
      preference?.removeEventListener("change", publish);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
      preference = undefined;
      stored = undefined;
    }
  };
}

export function setStillMotion(value: boolean) {
  try {
    if (value) localStorage.setItem(motionKey, "1");
    else localStorage.removeItem(motionKey);
    stored = listeners.size ? value : undefined;
    temporary = undefined;
  } catch {
    temporary = value;
  }
  publish();
  return temporary === undefined;
}
