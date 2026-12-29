"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Meter } from "@/components/charts/Meter";

import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { PageHeader } from "@/components/bento/PageHeader";
import { LineTrend, AreaTrend, RadarScores } from "@/components/charts/Charts";

import { TrackerCreator } from "@/components/trackers/TrackerCreator";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { trackerColor, scoreLabel } from "@/lib/trackers";
import Link from "next/link";

function creditLabel(credit: number): string {
  if (credit >= 800) return "Exceptional";
  if (credit >= 740) return "Very good";
  if (credit >= 670) return "Good";
  if (credit >= 580) return "Fair";
  return "Building";
}

export default function DashboardPage() {
  const { convexUserId } = useConvexUser();

  const overview = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  const series = useQuery(api.trackers.getSeries, convexUserId ? { userId: convexUserId, days: 30 } : "skip");

  if (!convexUserId || overview === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  const trackers = overview?.trackers ?? [];

  if (trackers.length === 0) {
    return (
      <div className="space-y-4 pb-6">
        <PageHeader eyebrow="Analysis" title="Life score" />
        <BentoCard delay={0.04}>
          <h2 className="font-semibold mb-1">Set a target to see your score</h2>
          <p className="text-sm text-muted-foreground mb-3">
            Your score reflects the targets you set and the values you log.
          </p>
          {convexUserId && <TrackerCreator userId={convexUserId} />}
        </BentoCard>
      </div>
    );
  }

  const composite = overview?.composite ?? 0;
  const hasScored = overview?.hasScored ?? false;
  const radarData = trackers.filter((t) => !t.needsData).map((t) => ({ area: t.name, score: t.score }));
  const lineSeries = (series?.trackers ?? [])
    .slice(0, 6)
    .map((t) => ({ key: t.id, name: t.name, color: trackerColor(t.color) }));
  const ranked = [...trackers].sort((a, b) => {
    if (a.needsData !== b.needsData) return a.needsData ? 1 : -1;
    return b.score - a.score;
  });

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        eyebrow="Analysis"
        title="Life score"
        action={
          <Link
            href="/analytics"
            className="hidden sm:inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-medium hover:bg-accent/70"
          >
            Trends
          </Link>
        }
      />

      {/* Hero: composite score + 30-day movement */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        <BentoCard className="lg:col-span-1 flex flex-wrap items-center gap-5" delay={0.02}>
          {hasScored && (
            <ScoreRing
              label="Average tracker score"
              value={composite}
              color="var(--primary)"
              size={128}
              stroke={12}
            >
              <div className="text-center">
                <div className="text-3xl font-bold numeral leading-none">
                  {hasScored ? overview?.credit : "-"}
                </div>
                <div className="text-[10px] uppercase tracking-wide mt-1 text-muted-foreground">/ 850</div>
              </div>
            </ScoreRing>
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Composite
            </p>
            <p className="text-2xl font-bold mt-0.5 leading-tight">
              {hasScored ? creditLabel(overview?.credit ?? 0) : "No data yet"}
            </p>
            <p className="text-sm mt-1 text-muted-foreground">
              {hasScored
                ? `${composite}/100 across ${radarData.length} tracker${radarData.length === 1 ? "" : "s"}`
                : `${trackers.length} tracker${trackers.length === 1 ? "" : "s"} set up`}
            </p>
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-2 flex flex-col" delay={0.04}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Last 30 days</h2>
            <Link href="/analytics" className="rq-text-link min-h-11">
              Details
            </Link>
          </div>
          {series?.series.some((d) => d.composite !== null) ? (
            <AreaTrend
              data={series.series}
              dataKey="composite"
              name="Life Score"
              color="var(--primary)"
              height={150}
            />
          ) : (
            <div className="flex-1 grid place-items-center text-sm text-muted-foreground min-h-[140px]">
              Not enough history yet.
            </div>
          )}
        </BentoCard>
      </div>

      <details className="rq-how-score">
        <DisclosureTitle>What does this score measure?</DisclosureTitle>
        <p>
          Your life score is the average of your scored trackers, shown on a scale from 300 to 850. A tracker
          average of 50 equals 575. Each tracker counts equally. Daily trackers use the past 14 days and
          weekly trackers use the past 56 days.
        </p>
        <Link className="rq-text-link min-h-11" href="/progress">
          View streaks and learning progress
        </Link>
      </details>
      <BentoCard delay={0.06}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Trackers</h2>
          <Link href="/trackers" className="rq-text-link min-h-11">
            Manage
          </Link>
        </div>
        <div className="divide-y divide-border/40">
          {ranked.map((t) => {
            return (
              <Link
                key={t._id}
                href={`/trackers/${t._id}`}
                className="flex items-center gap-4 py-3 first:pt-0 last:pb-0 group"
              >
                <TrackerMark name={t.name} color={t.color} size={38} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium truncate group-hover:text-foreground">{t.name}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      {!t.needsData && t.trend !== 0 && (
                        <span
                          className={`text-xs font-medium ${t.trend > 0 ? "text-primary" : "text-neutral-300"}`}
                        >
                          {t.trend > 0 ? "+" : ""}
                          {t.trend}
                        </span>
                      )}
                      <span className="text-sm font-bold numeral w-8 text-right">
                        {t.needsData ? "-" : t.score}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Meter label={t.name} value={t.needsData ? null : t.score} className="flex-1" />
                    <span className="text-[11px] text-muted-foreground w-20 shrink-0">
                      {t.needsData ? "No data yet" : scoreLabel(t.score)}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </BentoCard>

      {lineSeries.length > 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 sm:gap-4">
          {radarData.length >= 3 && (
            <BentoCard className="lg:col-span-2">
              <h2 className="font-semibold mb-1">Balance</h2>
              <RadarScores data={radarData} height={240} />
            </BentoCard>
          )}
          <BentoCard className={radarData.length >= 3 ? "lg:col-span-3" : "lg:col-span-5"}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Tracker scores</h2>
              <Link href="/analytics" className="rq-text-link">
                Compare
              </Link>
            </div>
            {series && <LineTrend data={series.series} series={lineSeries} height={240} />}
          </BentoCard>
        </div>
      )}
    </div>
  );
}
