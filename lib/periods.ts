import { isDay, shiftDay } from "./progress";

export type GoalCategory = "yearly" | "quarterly" | "monthly" | "weekly";

// A period is stored as a calendar key. Never parse a month as UTC midnight
// and then read it in the browser's local time zone.
export function goalPeriods(day: string): Record<GoalCategory, string> {
  if (!isDay(day)) throw Error("Choose a valid date.");
  const year = day.slice(0, 4);
  const weekday = new Date(day + "T12:00:00Z").getUTCDay();
  return {
    yearly: year,
    quarterly: year + "-Q" + Math.ceil(Number(day.slice(5, 7)) / 3),
    monthly: day.slice(0, 7),
    weekly: shiftDay(day, -((weekday + 6) % 7)),
  };
}
