"use client";

import { useEffect, useState } from "react";
import { useReportCalendar } from "@/hooks/useReportCalendar";
import type { Found } from "@/lib/find";

type Answer = { owner: string; zone: string; today: string; phrase: string; response: Found | null; version: number };

export function useFind(owner: string | undefined, text: string, delay = 320) {
  const { zone, today } = useReportCalendar();
  const phrase = text.trim();
  const [version, refresh] = useState(0);
  const [last, show] = useState<Answer>();
  const active = !!owner && !!phrase && phrase.length <= 160;
  useEffect(() => {
    if (!active || !owner) return;
    const account = owner;
    const controller = new AbortController();
    async function search() {
      try {
        const res = await fetch("/api/find", {
          method: "POST",
          body: phrase,
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "Content-Type": "text/plain",
            "X-Reports-Account": account,
            "X-Reports-Zone": zone,
          },
        });
        if (!res.ok) throw Error();
        const response: Found = await res.json();
        if (!controller.signal.aborted) show({ owner: account, zone, today, phrase, response, version });
      } catch {
        if (!controller.signal.aborted) show({ owner: account, zone, today, phrase, response: null, version });
      }
    }
    const timer = window.setTimeout(search, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [owner, zone, today, phrase, version, active, delay]);

  const response =
    active && last?.owner === owner && last?.zone === zone && last.today === today && last.phrase === phrase && last.version === version
      ? last.response
      : undefined;
  return { response, pending: active && response === undefined, retry: () => refresh((v) => v + 1) };
}
