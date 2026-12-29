"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowUpRight, ChevronRight, LineChart } from "@/components/icons";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useQuery, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useToday } from "@/hooks/useReportCalendar";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { LineTrend, RadarScores } from "@/components/charts/Charts";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/ui/fields";
import { Segments } from "@/components/ui/segments";
import { Skeleton } from "@/components/ui/skeleton";

const ranges = [
  { value: "30", label: "30 days" },
  { value: "60", label: "60 days" },
  { value: "90", label: "90 days" },
] as const;
const span = (a: string, b: string) => format(parseISO(a), "MMM d") + " – " + format(parseISO(b), "MMM d");

export default function AnalyticsPage() {
  const { convexUserId: userId } = useConvexUser();
  const [range, choose] = useState<"30" | "60" | "90">("30");
  const [choice, track] = useState("composite");
  const days = Number(range);
  const overview = useQuery(api.trackers.getOverview, userId ? { userId } : "skip");
  const history = useQuery(api.trackers.getSeries, userId ? { userId, days: 2 * days } : "skip");
  const today = useToday();
  const recommendations = useQuery(
    api.trackerAI.getRecommendations,
    userId ? { userId, date: today } : "skip",
  );
  const recommend = useAction(api.trackerAI.recommend);
  const [reviewing, review] = useState(false);
  const [error, fail] = useState("");
  async function ask() {
    if (reviewing || !userId) return;
    review(true);
    fail("");
    try {
      if (!(await recommend({ userId, date: today }))) fail("No suggestions available. Try again later.");
    } catch {
      fail("We couldn’t review your entries. Try again later.");
    } finally {
      review(false);
    }
  }
  const trackers = overview?.trackers ?? [];
  const recent = history?.series.slice(-days) ?? [];
  const prior = history?.series.slice(0, -days) ?? [];
  const scored = history?.trackers ?? [];
  const selected = scored.find((t) => t.id === choice);
  const combined = !selected;
  const key = selected?.id ?? "composite";
  const current = trackers.filter((t) => !t.needsData);
  const title = selected?.name ?? (scored.length === 1 ? scored[0].name : "Average tracker score");
  const compare = prior.some((d) => typeof d[key] === "number");
  const data = recent.map((row, i) => ({
    date: row.date,
    current: row[key] ?? null,
    prior: prior[i]?.[key] ?? null,
  }));
  const lines = [{ key: "current", name: "Selected period" }];
  if (compare) lines.push({ key: "prior", name: "Previous period" });
  const columns = scored
    .map((t) => ({ key: t.id, name: t.name }))
    .filter((c) => recent.some((d) => typeof d[c.key] === "number"));
  const period = (rows: typeof recent) =>
    rows.length ? span(String(rows[0].date), String(rows.at(-1)!.date)) : "";
  const present = recent.at(-1)?.[key],
    past = prior.at(-1)?.[key];
  const diff = typeof present === "number" && typeof past === "number" ? present - past : null;
  return (
    <div className="rq-reflect max-w-4xl mx-auto">
      <PageHeader
        title="Trends"
        eyebrow="Analysis"
        action={
          <Link href="/dashboard" className="rq-text-link min-h-11">
            Life score
            <ArrowUpRight />
          </Link>
        }
      />
      {!overview ? (
        <Skeleton className="h-80 w-full" />
      ) : !trackers.length ? (
        <section className="rq-first-entry">
          <LineChart size={25} />
          <h2>See how your habits change</h2>
          <p>Set a target, then log a value. Each day’s score reflects your recent entries.</p>
          <Link className="rq-text-link mt-3" href="/trackers">
            Create a tracker
            <ArrowUpRight />
          </Link>
        </section>
      ) : (
        <>
          <div className="flex items-center gap-3 justify-between flex-wrap mb-5">
            <Segments label="Trend period" value={range} onChange={choose} options={ranges} />
            {scored.length > 1 && (
              <label className="rq-tracker-menu !mb-0 min-w-0">
                View
                <Picker value={key} onChange={(e) => track(e.target.value)}>
                  <option value="composite">All scored trackers</option>
                  {scored.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Picker>
              </label>
            )}
          </div>
          {!history ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <BentoCard>
              <h2>{title}</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {period(recent)}
                {compare ? " compared with " + period(prior) : ""}
              </p>
              {typeof present === "number" && (
                <div className="flex gap-3 items-baseline my-4">
                  <strong className="rq-figure">
                    {present}
                    <small className="text-sm text-muted-foreground tracking-normal"> / 100</small>
                  </strong>
                  {diff !== null && (
                    <span className="text-sm text-muted-foreground">
                      {diff === 0 ? "Unchanged" : (diff > 0 ? "+" : "") + diff + (Math.abs(diff) === 1 ? " point" : " points")} since{" "}
                      {format(parseISO(String(prior.at(-1)!.date)), "MMM d")}
                    </span>
                  )}
                </div>
              )}
              {data.some((d) => d.current != null || d.prior != null) ? (
                <LineTrend
                  key={range + key}
                  title={title + " over time"}
                  data={data}
                  xKey="date"
                  series={lines}
                  height={232}
                  domain={[0, 100]}
                />
              ) : (
                <div className="py-7">
                  <p className="text-muted-foreground text-sm">
                    {scored.length
                      ? "No scores in the selected dates."
                      : "Your trackers record notes. Add a scored field to see a trend."}
                  </p>
                  <Link className="rq-text-link min-h-11" href={scored.length ? "/log" : "/trackers"}>
                    {scored.length ? "Log a tracker" : "Manage trackers"}
                    <ArrowUpRight />
                  </Link>
                </div>
              )}
              <details className="rq-how-score">
                <DisclosureTitle>How scores work</DisclosureTitle>
                <p>
                  Each point includes that day and the previous 13 days for a daily tracker, or 56 days in total for a weekly tracker. Each tracker with a score counts equally.
                </p>
                {compare && <p>The comparison starts on the first day of the previous period.</p>}
              </details>
            </BentoCard>
          )}
          <section className="mt-8">
            <h2>Latest scores</h2>
            <ul className="divide-y divide-border mt-3">
              {trackers.map((t) => (
                <li key={t._id}>
                  <Link href={"/trackers/" + t._id} className="rq-trend-link" prefetch={false}>
                    <TrackerMark color={t.color} name={t.name} size={38} />
                    <span className="flex-1">
                      {t.name}
                      <small>
                        {t.cadence === "weekly" ? "Weekly" : "Daily"}
                        {!t.needsData
                          ? " · " + t.samples + (t.samples === 1 ? " scored entry" : " scored entries")
                          : ""}
                      </small>
                    </span>
                    {t.needsData ? <small>No score</small> : <strong>{t.score}</strong>}
                    <ChevronRight size={17} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {combined && columns.length > 1 && (
            <section className="mt-8">
              <BentoCard>
                <h2>Compare trackers</h2>
                <LineTrend
                  key={range}
                  data={recent}
                  series={columns}
                  title="Scores by tracker"
                  domain={[0, 100]}
                  height={232}
                />
              </BentoCard>
            </section>
          )}
          {current.length >= 3 && (
            <section className="mt-8">
              <BentoCard>
                <h2>Current scores</h2>
                <RadarScores data={current.map((t) => ({ area: t.name, score: t.score }))} height={260} />
              </BentoCard>
            </section>
          )}
          {recommendations === null ? (
            <section className="rq-review-option">
              <p>OpenAI can look for patterns in your tracker names, scores, trends, streaks and up to seven recent report excerpts.</p>
              <Button disabled={reviewing} variant="secondary" onClick={ask}>
                {reviewing ? "Reviewing…" : "Review with AI"}
              </Button>
            </section>
          ) : (
            recommendations && (
              <section className="mt-8">
                <h2>AI recommendations</h2>
                <p className="text-sm mt-2 text-muted-foreground">{recommendations.summary}</p>
                {recommendations.items.map((item, i) => (
                  <div key={i} className="mt-4">
                    <h3 className="font-medium">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.detail}</p>
                    {item.focus && <small>{item.focus}</small>}
                  </div>
                ))}
              </section>
            )
          )}
          {error && <p role="alert">{error}</p>}
          <Link href="/patterns" className="rq-text-link min-h-11">
            Compare study and report days
            <ArrowUpRight />
          </Link>
        </>
      )}
    </div>
  );
}
