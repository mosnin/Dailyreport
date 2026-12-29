"use client";

import { Suspense, useState } from "react";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Segments } from "@/components/ui/segments";
import { LineTrend, AreaTrend } from "@/components/charts/Charts";
import { CheckIn, type Group, useCheckInDay } from "@/components/reports/CheckIn";
import {
  MetricOverview,
  MetricGraph,
  MetricHistory,
  countLabel,
  dayLabel,
} from "@/components/reports/MetricHistory";
import { savingsFraction } from "@/lib/metrics";

const groups: Group[] = [
  {
    title: "Daily amounts",
    fields: [
      { key: "income", title: "Income", kind: "number" },
      { key: "spending", title: "Spending", kind: "number" },
      { key: "saved", title: "Savings", kind: "number", hint: "Leave blank to use income minus spending" },
      { key: "netWorth", title: "Net worth", kind: "number" },
    ],
  },
  {
    title: "Context",
    fields: [
      { key: "financialStress", title: "Financial stress · 1 calm to 10 overwhelmed", kind: "scale" },
      { key: "category", title: "Main category", kind: "text", hint: "Groceries" },
      { key: "notes", title: "Notes", kind: "notes" },
    ],
  },
];

const views = [
  { value: "checkin", label: "Check-in" },
  { value: "trends", label: "Trends" },
] as const;

function Finances() {
  const { convexUserId: userId } = useConvexUser();
  const { date, navigate } = useCheckInDay();
  const [view, change] = useState<"checkin" | "trends">("checkin");
  const entry = useQuery(api.finances.getForDate, userId ? { userId, date } : "skip");
  const save = useMutation(api.finances.upsert);
  const rows = useQuery(api.finances.getRecent, userId ? { userId, days: 90 } : "skip");
  const scores = useQuery(api.lifeScore.getCurrent, userId ? { userId, windowDays: 90 } : "skip");
  const samples = (rows ?? []).map((r) => {
    const ratio = savingsFraction(r);
    return { ...r, rate: ratio !== null ? Math.round(ratio * 1000) / 10 : undefined };
  });
  function latest(k: "rate" | "netWorth" | "income" | "spending", name: string, suffix = "") {
    const r = samples.filter((r) => r[k] != null).at(-1);
    return !r || r[k] == null ? [] : [{ name, value: countLabel(r[k]) + suffix, detail: dayLabel(r.date) }];
  }
  const worth = samples.filter((r) => r.netWorth != null);
  const flows = samples.filter((r) => r.income != null || r.spending != null);
  const rates = samples.filter((r) => r.rate != null);
  const series = [
    { key: "income", name: "Income" },
    { key: "spending", name: "Spending" },
  ].filter((s) => flows.some((r) => (s.key === "income" ? r.income != null : r.spending != null)));
  return (
    <div className={"rq-reflect mx-auto " + (view === "checkin" ? "max-w-3xl" : "")}>
      <PageHeader
        title="Finances"
        action={<Segments label="Finances view" value={view} onChange={change} options={views} />}
      />
      <div hidden={view !== "checkin"}>
        {userId ? (
          <CheckIn
            key={userId}
            date={date}
            entries={entry}
            navigate={navigate}
            sections={groups}
            action="Financial check-in"
            save={(args) => save({ userId, ...args })}
          />
        ) : (
          <Skeleton className="h-64 w-full" />
        )}
      </div>
      {view === "trends" &&
        (!rows ? (
          <Skeleton className="w-full h-64" />
        ) : !samples.length ? (
          <BentoCard>
            <h2>No check-ins in the last 90 days</h2>
            <p className="my-3 text-sm text-muted-foreground">
              To see a savings rate, enter income above zero and either spending or savings for the same day.
            </p>
            <Button onClick={() => change("checkin")}>Log amounts</Button>
          </BentoCard>
        ) : (
          <div className="space-y-5">
            <h2>Latest values · Past 90 days</h2>
            <MetricOverview
              area={scores?.areas.find((a) => a.key === "finance")}
              name="Finance"
              metrics={[
                ...latest("netWorth", "Net worth"),
                ...latest("rate", "Savings rate", "%"),
                ...latest("income", "Income"),
                ...latest("spending", "Spending"),
              ]}
            />
            <div className="rq-metric-grid">
              {worth.length >= 2 && (
                <MetricGraph title="Net worth">
                  <AreaTrend data={worth} dataKey="netWorth" name="Net worth" />
                </MetricGraph>
              )}
              {flows.length >= 2 && (
                <MetricGraph title={series.map((s) => s.name).join(" & ")}>
                  <LineTrend height={200} data={flows} series={series} />
                </MetricGraph>
              )}
              {rates.length >= 2 && (
                <MetricGraph title="Savings rate">
                  <AreaTrend data={rates} dataKey="rate" name="Savings rate" suffix="%" />
                </MetricGraph>
              )}
            </div>
            <MetricHistory
              rows={samples}
              base="/finances"
              onSelect={(day) => {
                navigate(day);
                change("checkin");
                window.scrollTo({ top: 0 });
              }}
              summary={(r) =>
                [
                  r.income != null && "Income " + countLabel(r.income),
                  r.spending != null && "Spending " + countLabel(r.spending),
                  r.rate != null && countLabel(r.rate) + "% saved",
                ]
                  .filter(Boolean)
                  .join(" · ") ||
                r.category ||
                r.notes ||
                "Financial check-in"
              }
            />
          </div>
        ))}
    </div>
  );
}
export default function FinancePage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Finances />
    </Suspense>
  );
}
