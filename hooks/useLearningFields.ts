"use client";

import { useEffect, useState } from "react";
import type { FieldSummary } from "@/components/workspace/learning";

// Fetch only curriculum titles and aggregate counts. Clear access immediately
// when switching accounts and cancel stale responses when a tab is restored.
export function useLearningFields(owner: string | undefined) {
  const [summary, setSummary] = useState<{ owner: string; fields: FieldSummary[] | null }>();
  useEffect(() => {
    if (!owner) return;
    const current = owner;
    let pending: AbortController | undefined;
    async function refresh() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const res = await fetch("/api/learning/summary", { cache: "no-store", headers: { "X-Reports-Account": current }, signal: controller.signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (data.historyPending || !Array.isArray(data.fields)) throw Error();
        if (!controller.signal.aborted) setSummary({ owner: current, fields: data.fields });
      } catch {
        if (!controller.signal.aborted) setSummary({ owner: current, fields: null });
      }
    }
    function restore() {
      if (document.visibilityState === "visible") void refresh();
    }
    void refresh();
    document.addEventListener("visibilitychange", restore);
    return () => {
      pending?.abort();
      document.removeEventListener("visibilitychange", restore);
    };
  }, [owner]);
  return summary && summary.owner === owner ? summary.fields : undefined;
}
