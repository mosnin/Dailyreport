"use client";

import Link from "next/link";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { LineTrend, AreaTrend, ScatterPlot } from "@/components/charts/Charts";
import { MetricOverview, MetricGraph, MetricHistory, countLabel } from "@/components/reports/MetricHistory";
import { ArrowUpRight } from "@/components/icons";
import { useToday } from "@/hooks/useReportCalendar";

function average(values: (number | undefined)[], name: string, unit: string) {
  const nums = values.filter((n) => n !== undefined);
  if (!nums.length) return [];
  return [
    {
      name,
      value: countLabel(nums.reduce((a, b) => a + b, 0) / nums.length) + unit,
      detail: nums.length === 1 ? "1 day logged" : nums.length + " days logged",
    },
  ];
}

export default function Health() {
  const { convexUserId: userId } = useConvexUser();
  const rows = useQuery(api.health.getRecent, userId ? { userId, days: 60 } : "skip");
  const scores = useQuery(api.lifeScore.getCurrent, userId ? { userId, windowDays: 60 } : "skip");
  const today = useToday();
  const link = (
    <Link className="rq-text-link min-h-11" href="/reports/health">
      {rows?.some((r) => r.date === today) ? "Edit today" : "Log today"} <ArrowUpRight />
    </Link>
  );
  const header = <PageHeader title="Health" eyebrow="Last 60 days" action={rows?.length ? link : null} />;
  if (!rows)
    return (
      <div>
        {header}
        <Skeleton className="w-full h-64" />
      </div>
    );
  if (!rows.length)
    return (
      <div className="rq-reflect">
        {header}
        <BentoCard>
          <h2>Start with last night’s sleep</h2>
          <p className="my-2 text-sm text-muted-foreground">
            Record sleep and mood together on two days to compare them.
          </p>
          {link}
        </BentoCard>
      </div>
    );
  const metrics = [
    ...average(
      rows.map((r) => r.sleepHours),
      "Avg. sleep",
      " h",
    ),
    ...average(
      rows.map((r) => r.exerciseMinutes),
      "Avg. exercise",
      " min",
    ),
    ...average(
      rows.map((r) => r.mood),
      "Avg. mood",
      " / 10",
    ),
  ];
  const sleep = rows.filter((r) => r.sleepHours != null);
  const mood = rows.filter((r) => r.mood != null || r.energy != null);
  const exercise = rows.filter((r) => r.exerciseMinutes != null);
  const pairs = sleep.filter((r) => r.mood != null);
  const series = [
    { key: "mood", name: "Mood" },
    { key: "energy", name: "Energy" },
  ].filter((s) => mood.some((r) => (s.key === "mood" ? r.mood != null : r.energy != null)));
  return (
    <div className="rq-reflect space-y-5">
      {header}
      <MetricOverview area={scores?.areas.find((a) => a.key === "health")} name="Health" metrics={metrics} />
      <div className="rq-metric-grid">
        {sleep.length >= 2 && (
          <MetricGraph title="Hours of sleep per night">
            <AreaTrend data={sleep} dataKey="sleepHours" name="Sleep" domain={[0, 12]} suffix=" h" />
          </MetricGraph>
        )}
        {mood.length >= 2 && (
          <MetricGraph title={series.map((s) => s.name).join(" & ")}>
            <LineTrend height={200} data={mood} series={series} domain={[0, 10]} />
          </MetricGraph>
        )}
        {exercise.length >= 2 && (
          <MetricGraph title="Exercise minutes per day">
            <AreaTrend
              data={exercise}
              dataKey="exerciseMinutes"
              name="Exercise"
              domain={[0, 60]}
              suffix=" min"
            />
          </MetricGraph>
        )}
        {pairs.length >= 2 && (
          <MetricGraph title="Sleep and mood on the same day">
            <ScatterPlot
              data={pairs}
              xKey="sleepHours"
              yKey="mood"
              xName="Sleep (hours)"
              yName="Mood"
              xDomain={[0, 12]}
              yDomain={[0, 10]}
              height={200}
            />
          </MetricGraph>
        )}
      </div>
      <MetricHistory
        rows={rows}
        base="/reports/health"
        summary={(r) =>
          [
            r.sleepHours != null && r.sleepHours + " h sleep",
            r.mood != null && "Mood " + r.mood + "/10",
            r.energy != null && "Energy " + r.energy + "/10",
            r.exerciseMinutes != null && r.exerciseMinutes + " min exercise",
          ]
            .filter(Boolean)
            .join(" · ") ||
          r.exerciseType ||
          r.win ||
          r.notes ||
          "Health report"
        }
      />
    </div>
  );
}
