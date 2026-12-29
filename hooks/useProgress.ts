"use client";

import { useCallback, useEffect, useState } from "react";
import { useReportCalendar } from "@/hooks/useReportCalendar";
import { isDay, summarize, type History, type Progress } from "@/lib/progress";

type Result = { owner: string; zone: string; day: string; progress: Progress | null; revision: number };

// Keep only this tab's current owner's projection in memory. A superseded
// response can never populate a dashboard after a sign-out or account switch.
export function useProgress(owner?: string) {
  const { zone, today: day } = useReportCalendar();
  const [result, setResult] = useState<Result>();
  const [revision, bump] = useState(0);
  const retry = useCallback(() => bump((r) => r + 1), []);
  useEffect(() => {
    if (!owner) return;
    const account = owner;
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      if (document.hidden) return;
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch("/api/progress", {
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "X-Reports-Account": account,
            "X-Reports-Zone": zone,
          },
        });
        if (!response.ok) throw Error();
        const projection: History = await response.json();
        if (!isDay(projection.today) || !Array.isArray(projection.records)) throw Error();
        const progress = summarize(projection);
        if (!controller.signal.aborted) setResult({ owner: account, zone, day, progress, revision });
      } catch {
        if (!controller.signal.aborted) setResult({ owner: account, zone, day, progress: null, revision });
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
      channel?.close();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("online", refresh);
    };
  }, [owner, revision, zone, day]);

  const valid = result && result.owner === owner && result.zone === zone && result.day === day;
  return {
    progress: valid ? result.progress : undefined,
    pending: !valid || revision !== result.revision,
    retry,
  };
}
