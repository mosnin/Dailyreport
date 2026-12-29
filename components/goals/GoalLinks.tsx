"use client";

import Link from "next/link";
import { Picker } from "@/components/ui/fields";
import { ArrowUpRight, Target } from "@/components/icons";
import { useQuery } from "@/lib/report-hooks";
import { useToday } from "@/hooks/useReportCalendar";
import { linkToGoal, type GoalOption } from "@/lib/practice";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";

export function useGoalLinks(userId?: Id<"users"> | null) {
  const day = useToday();
  return useQuery(api.goals.forLinks, userId ? { userId, day } : "skip");
}

export function GoalPicker({
  options,
  selected,
  change,
}: {
  options?: GoalOption[];
  selected: string;
  change: (choice: string) => void;
}) {
  const available = options?.filter((g) => g.current || g._id === selected) ?? [];
  if (!available.length && !selected) return null;
  return (
    <label>
      Goal
      <Picker value={selected} onChange={(e) => change(e.target.value)} disabled={!options}>
        <option value="">No goal</option>
        {selected && !available.some((g) => g._id === selected) && (
          <option value={selected}>{options ? "Goal unavailable" : "Loading…"}</option>
        )}
        {available.map((g) => (
          <option key={g._id} value={g._id}>
            {g.category[0].toUpperCase() + g.category.slice(1)} · {g.title}
          </option>
        ))}
      </Picker>
    </label>
  );
}

export function GoalLink({ options, id }: { options?: GoalOption[]; id?: string }) {
  const goal = id ? options?.find((g) => g._id === id) : null;
  if (!goal) return null;
  return (
    <Link className="rq-text-link min-h-11" href={linkToGoal(goal)}>
      <Target />
      {goal.title}
      <ArrowUpRight />
    </Link>
  );
}
