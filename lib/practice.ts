import type { Id } from "../convex/_generated/dataModel";
import { isDay } from "./progress";

export type GoalOption = {
  _id: Id<"goals">;
  title: string;
  category: string;
  periodKey: string;
  current: boolean;
  completed: boolean;
};
export const phases = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
] as const;
export type ProjectPhase = (typeof phases)[number]["value"];

export function percent(n: number) {
  if (!Number.isFinite(n) || n < 0 || n > 100) throw Error("Choose a percentage from 0 to 100.");
  return n;
}

export function dateField(date?: string) {
  if (!date) return undefined;
  if (!isDay(date)) throw Error("Choose a valid date.");
  return date;
}

export function titleField(input: string) {
  const title = input.trim();
  if (!title) throw Error("Add a title.");
  return title;
}

export function revision(last: number, expected?: number) {
  if (expected !== undefined && expected !== last)
    throw Error("This entry has changed. Open it again to see the latest version.");
  return Math.max(Date.now(), last + 1);
}

export function linkToGoal(goal: GoalOption) {
  return "/goals?period=" + encodeURIComponent(goal.category) + "&date=" + encodeURIComponent(goal.periodKey);
}
