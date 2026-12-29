"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUpRight } from "@/components/icons";
import { CheckIn, type Group, useCheckInDay } from "@/components/reports/CheckIn";

const groups: Group[] = [
  {
    title: "Sleep & movement",
    fields: [
      { key: "sleepHours", title: "Sleep (hours)", kind: "number", min: 0, max: 24 },
      { key: "water", title: "Water (glasses)", kind: "number", min: 0 },
      { key: "exerciseMinutes", title: "Exercise (minutes)", kind: "number", min: 0, max: 1440 },
      { key: "exerciseType", title: "Activity", kind: "text", hint: "Walk, swim, cycle…" },
      { key: "weight", title: "Weight", kind: "number", min: 0 },
      { key: "nutrition", title: "Nutrition · 1 poor to 10 excellent", kind: "scale" },
    ],
  },
  {
    title: "How did you feel?",
    fields: [
      { key: "energy", title: "Energy · 1 low to 10 high", kind: "scale" },
      { key: "mood", title: "Mood · 1 low to 10 high", kind: "scale" },
      { key: "stress", title: "Stress · 1 calm to 10 overwhelmed", kind: "scale" },
    ],
  },
  {
    title: "Reflections",
    fields: [
      { key: "win", title: "What went well?", kind: "text" },
      { key: "gratitude", title: "What did you appreciate?", kind: "text" },
      { key: "notes", title: "Notes", kind: "notes" },
    ],
  },
];

function Report() {
  const { convexUserId: userId } = useConvexUser();
  const { date, navigate } = useCheckInDay();
  const entry = useQuery(api.health.getForDate, userId ? { userId, date } : "skip");
  const save = useMutation(api.health.upsert);
  return (
    <div className="rq-reflect max-w-3xl mx-auto">
      <PageHeader
        title="Health report"
        action={
          <Link className="rq-text-link min-h-11" href="/health">
            Trends <ArrowUpRight />
          </Link>
        }
      />
      {userId ? (
        <CheckIn
          key={userId}
          date={date}
          entries={entry}
          navigate={navigate}
          sections={groups}
          action="Health report"
          save={(args) => save({ userId, ...args })}
        />
      ) : (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
}

export default function HealthReport() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Report />
    </Suspense>
  );
}
