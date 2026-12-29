"use client";

import { useCallback, useEffect, useState } from "react";
import { isDay, summarize, type History, type Progress } from "@/lib/progress";

type Result = { owner: string; progress: Progress | null; revision: number };

// Keep only this tab's current owner's projection in memory. A superseded
// response can never populate a dashboard after a sign-out or account switch.
export function useProgress(owner?: string) {
  const [result, setResult] = useState<Result>();
  const [revision, bump] = useState(0);
  const retry = useCallback(() => bump((r) => r + 1), []);
  useEffect(() => {
    if (!owner) return;
    const account = owner;
    let request: AbortController | undefined;
    let midnight = 0;
    async function refresh() {
      request?.abort();
      clearTimeout(midnight);
      if (document.hidden) return;
      const next = new Date();
      next.setHours(24, 0, 1, 0);
      midnight = window.setTimeout(refresh, Math.max(1, next.getTime() - Date.now()));
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch("/api/progress", {
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "X-Reports-Account": account,
            "X-Reports-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        });
        if (!response.ok) throw Error();
        const projection: History = await response.json();
        if (!isDay(projection.today) || !Array.isArray(projection.records)) throw Error();
        const progress = summarize(projection);
        if (!controller.signal.aborted) setResult({ owner: account, progress, revision });
      } catch {
        if (!controller.signal.aborted) setResult({ owner: account, progress: null, revision });
      }
    }
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("reports-sync");
    if (channel) channel.onmessage = refresh;
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", restored);
    window.addEventListener("online", refresh);
    void refresh();
    return () => {
      request?.abort();
      clearTimeout(midnight);
      channel?.close();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("online", refresh);
    };
  }, [owner, revision]);

  const valid = result && result.owner === owner;
  return {
    progress: valid ? result.progress : undefined,
    pending: !valid || revision !== result.revision,
    retry,
  };
}
