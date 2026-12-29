"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/bento/PageHeader";
import { GoalSection } from "@/components/goals/GoalSection";
import { ArrowUpRight } from "@/components/icons";
import type { GoalCategory } from "@/lib/periods";
import { isDay } from "@/lib/progress";

function Goals() {
  const { convexUserId: userId } = useConvexUser();
  const params = useSearchParams();
  const date = params.get("week") ?? params.get("date") ?? "";
  const period = params.get("period");
  const category: GoalCategory =
    period === "yearly" || period === "quarterly" || period === "monthly" ? period : "weekly";
  const valid = {
    weekly: isDay(date) && new Date(date + "T12:00:00").getDay() === 1,
    monthly: isDay(date + "-01"),
    quarterly: /^\d{4}-Q[1-4]$/.test(date),
    yearly: /^\d{4}$/.test(date),
  };
  const start = valid[category] ? date : undefined;
  return (
    <div className="rq-reflect max-w-3xl mx-auto">
      <PageHeader
        title="Goals"
        eyebrow="Practice"
        action={
          <Link href="/projects" className="rq-text-link min-h-11">
            Projects
            <ArrowUpRight />
          </Link>
        }
      />
      {userId ? (
        <GoalSection key={userId + category + date} userId={userId} start={start} category={category} />
      ) : (
        <Skeleton className="w-full h-52" />
      )}
    </div>
  );
}
export default function GoalsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-52 w-full" />}>
      <Goals />
    </Suspense>
  );
}
