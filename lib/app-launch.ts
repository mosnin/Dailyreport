// Device preferences and a short-lived, one-use login signal. No account
// details or destinations need to cross the full sign-in navigation.
const preference = "reports:quiet-open";
const eventName = "rq:opening-sound";
const afterLogin = "reports:after-login";
let temporary: boolean | undefined;

export function installed() {
  return typeof window !== "undefined" && (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

export function mobileApp() {
  return installed() && (navigator.maxTouchPoints > 0 ||
    window.matchMedia("(pointer: coarse), (max-width: 900px)").matches);
}

export function openingSound() {
  if (temporary !== undefined) return temporary;
  try {
    return localStorage.getItem(preference) !== "1";
  } catch {
    return true;
  }
}

export function setOpeningSound(enabled: boolean) {
  let saved = true;
  try {
    if (enabled) localStorage.removeItem(preference);
    else localStorage.setItem(preference, "1");
    temporary = undefined;
  } catch {
    temporary = enabled;
    saved = false;
  }
  window.dispatchEvent(new Event(eventName));
  return saved;
}

export function observeOpeningSound(update: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== preference && event.key !== null) return;
    temporary = undefined;
    update();
  };
  window.addEventListener(eventName, update);
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", update);
  return () => {
    window.removeEventListener(eventName, update);
    window.removeEventListener("storage", sync);
    window.removeEventListener("pageshow", update);
  };
}

export function signedIn() {
  try {
    if (!mobileApp() && openingSound()) sessionStorage.setItem(afterLogin, String(Date.now()));
  } catch {
    // A restrictive storage policy must never get in the way of sign-in.
  }
}

export function consumeLogin() {
  try {
    const stamp = Number(sessionStorage.getItem(afterLogin));
    sessionStorage.removeItem(afterLogin);
    const age = Date.now() - stamp;
    return stamp > 0 && age >= 0 && age < 60_000 && !/^\/(?:sign-in|sign-up)(?:\/|$)/.test(location.pathname);
  } catch {
    return false;
  }
}

// The manifest uses /launch. iOS can also pin a specific in-app page.
// Avoid playing twice on a reload, a password redirect, or a history visit.
export function coldStart() {
  if (!mobileApp()) return false;
  const navigation = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (navigation && navigation.type !== "navigate") return false;
  return location.pathname === "/launch" ||
    (!document.referrer && !location.search.includes("redirect_url="));
}
