"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { coldStart, consumeLogin, mobileApp, openingSound } from "@/lib/app-launch";
import { listenForInstall } from "@/lib/install";

const OpeningSound = dynamic(() => import("@/components/sounds/OpeningSound"), { ssr: false });
type WindowWithLaunchQueue = Window & {
  launchQueue?: { setConsumer: (receive: (event: { targetURL?: string }) => void) => void };
};

export function AppLaunch() {
  const [arrival, setArrival] = useState(0);
  useEffect(() => {
    let stopped = false;
    let background = 0;
    let last = 0;
    let pending = false;
    const mobile = mobileApp();
    function cue() {
      if (stopped || !openingSound()) return;
      if (document.hidden) {
        pending = true;
        return;
      }
      if (Date.now() - last < 2_500) return;
      last = Date.now();
      setArrival(value => value + 1);
    }

    const endInstall = listenForInstall();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    // Keep a successful login signal intact through development's extra
    // effect teardown. The listener lives above both sides of the app.
    queueMicrotask(() => {
      if (stopped) return;
      if (consumeLogin() || coldStart()) cue();
      if (mobile) {
        const queue = (window as WindowWithLaunchQueue).launchQueue;
        queue?.setConsumer(event => {
          if (event.targetURL && new URL(event.targetURL, location.origin).pathname === "/launch") cue();
        });
      }
    });

    const visible = () => {
      if (document.hidden) {
        background = Date.now();
        return;
      }
      // On iOS, opening an already-running PWA resumes the existing document.
      // A short interruption or returning to a browser tab is not a launch.
      if (pending || (mobile && background && Date.now() - background >= 30_000)) cue();
      pending = false;
      background = 0;
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true;
      endInstall();
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  return arrival ? <OpeningSound key={arrival} /> : null;
}
