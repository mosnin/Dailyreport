"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { goalPeriods } from "@/lib/periods";
import { calendarClock, isDay, reportZone } from "@/lib/progress";

type Day = { today: string; week: string; zone: string };
const AccountCalendar = createContext<Day | null>(null);

// A single timer belongs to the account boundary. Date-only queries and the
// progress projection update together, including on a restored PWA.
function subscribeToDay(clock: ReturnType<typeof calendarClock>, notify: () => void) {
  let timer: number | undefined;
  function refresh() {
    window.clearTimeout(timer);
    if (document.hidden) return;
    notify();
    const now = Date.now();
    timer = window.setTimeout(refresh, clock.nextDayAt(now) - now + 1);
  }
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("online", refresh);
  window.addEventListener("focus", refresh);
  refresh();
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("online", refresh);
    window.removeEventListener("focus", refresh);
  };
}

export function CalendarProvider({
  preference, initialDay, children,
}: {
  preference?: string;
  initialDay: string;
  children: ReactNode;
}) {
  const source = useMemo(() => {
    const zone = reportZone(preference, Intl.DateTimeFormat().resolvedOptions().timeZone);
    const clock = calendarClock(zone);
    return {
      zone,
      subscribe: (notify: () => void) => subscribeToDay(clock, notify),
      snapshot: () => clock.day(Date.now()),
    };
  }, [preference]);
  const today = useSyncExternalStore(source.subscribe, source.snapshot, () => initialDay);
  const value = useMemo(() => ({ today, week: goalPeriods(today).weekly, zone: source.zone }), [today, source.zone]);
  return <AccountCalendar.Provider value={value}>{children}</AccountCalendar.Provider>;
}

export function useReportCalendar() {
  const calendar = useContext(AccountCalendar);
  if (!calendar) throw Error("Open the signed-in workspace to use the account calendar.");
  return calendar;
}

export function useToday() {
  return useReportCalendar().today;
}

// Once an editor opens, its draft and save must keep referring to the
// same day until the user picks another date, even over a zone change.
export function useEditorDay(selection: string) {
  const today = useToday();
  const date = isDay(selection) && selection <= today ? selection : today;
  const [opened, setOpened] = useState({ selection, date });
  if (opened.selection !== selection) {
    setOpened({ selection, date });
    return date;
  }
  return opened.date;
}

// Public curriculum examples have no profile and use a fixed presentation zone.
export function useDisplayZone() {
  return useContext(AccountCalendar)?.zone ?? "UTC";
}
