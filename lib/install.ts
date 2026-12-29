import { installed } from "./app-launch";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
let prompt: InstallPrompt | undefined;
let complete = false;
const listeners = new Set<() => void>();
function notify() {
  for (const update of listeners) update();
}

// Capture the browser event once at application startup. A person might open
// Settings long after the original install opportunity.
export function listenForInstall() {
  function ready(event: Event) {
    if (installed()) return;
    event.preventDefault();
    prompt = event as InstallPrompt;
    complete = false;
    notify();
  }
  function finish() {
    complete = true;
    prompt = undefined;
    notify();
  }
  window.addEventListener("beforeinstallprompt", ready);
  window.addEventListener("appinstalled", finish);
  return () => {
    window.removeEventListener("beforeinstallprompt", ready);
    window.removeEventListener("appinstalled", finish);
  };
}

export function watchInstall(update: () => void) {
  const mode = window.matchMedia("(display-mode: standalone)");
  mode.addEventListener("change", update);
  listeners.add(update);
  return () => {
    listeners.delete(update);
    mode.removeEventListener("change", update);
  };
}

export function installMethod() {
  if (complete || installed()) return null;
  if (prompt) return "prompt";
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "share";
  return null;
}

export async function requestInstall() {
  const current = prompt;
  if (!current) return;
  prompt = undefined;
  try {
    await current.prompt();
    if ((await current.userChoice).outcome === "accepted") complete = true;
  } finally {
    notify();
  }
}
