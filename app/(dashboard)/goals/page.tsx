"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/bento/PageHeader";
import { GoalSection } from "@/components/goals/GoalSection";
import { ArrowUpRight } from "@/components/icons";
import { isDay } from "@/lib/progress";

function Goals() {
  const { convexUserId: userId } = useConvexUser();
  const date = useSearchParams().get("week") ?? "";
  const start = isDay(date) && new Date(date + "T12:00:00").getDay() === 1 ? date : undefined;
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
        <GoalSection key={userId + date} userId={userId} weekStart={start} />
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
