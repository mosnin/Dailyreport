"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { api } from "@/convex/_generated/api";
import { useQuery } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useToday } from "@/hooks/useReportCalendar";
import { shiftDay } from "@/lib/progress";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Segments } from "@/components/ui/segments";
import { Pressable } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LineTrend } from "@/components/charts/Charts";
import {
  ArrowUpRight,
  Users,
  Puzzle,
  Hand,
  HeartPulse,
  NotebookPen,
  BookOpen,
  CalendarDays,
} from "@/components/icons";

const ranges = [
  { value: "7", label: "7 days" },
  { value: "28", label: "28 days" },
  { value: "90", label: "90 days" },
] as const;
const series = [
  { key: "reported", name: "Report days" },
  { key: "studied", name: "Study days" },
];
const links = [
  ["reports", "Daily reports", "/calendar", NotebookPen],
  ["study", "Study sessions", "/reports/education", BookOpen],
  ["energy", "Energy notes", "/energy", HeartPulse],
  ["people", "Conversations", "/people", Users],
  ["problems", "Problems", "/problems", Puzzle],
  ["giving", "Giving", "/giving", Hand],
] as const;
const date = (d: string) => format(parseISO(d), "MMM d");
const range = (a: string, b: string) => date(a) + " – " + date(b);

export default function PatternsPage() {
  const { convexUserId: userId } = useConvexUser();
  const today = useToday();
  const [period, choose] = useState<"7" | "28" | "90">("28");
  const [show, setShow] = useState(5);
  const data = useQuery(
    api.reports.patterns,
    userId ? { userId, today, days: period === "7" ? 7 : period === "90" ? 90 : 28 } : "skip",
  );
  return (
    <div className="rq-reflect mx-auto max-w-4xl">
      <PageHeader eyebrow="Analysis" title="Patterns" />
      <div className="flex gap-3 flex-wrap items-center justify-between pb-5">
        <div className="rq-range-date">
          <CalendarDays size={17} />
          {data ? range(data.start, today) : "Loading dates…"}
        </div>
        <Segments
          label="Compare periods"
          value={period}
          options={ranges}
          onChange={(value) => {
            choose(value);
            setShow(5);
          }}
        />
      </div>
      {!data ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <BentoCard className="!p-0">
            <div className="p-5 pb-2">
              <h2>Reflection and study</h2>
              <p className="mt-2 text-muted-foreground text-sm">
                {data.current.both === 1
                  ? "One day included both a report and a study session."
                  : data.current.both
                    ? "You logged both a study session and a report on " + data.current.both + " days."
                    : data.current.reports || data.current.study
                      ? "No day had both a report and a study session."
                      : "No reports or study sessions in this period."}
              </p>
            </div>
            {data.current.reports || data.current.study ? (
              <div className="px-2 pb-4 sm:px-5">
                <LineTrend
                  title="Running totals for report days and study days"
                  data={data.trend}
                  xKey="date"
                  domain={[0, Math.max(2, data.current.reports, data.current.study)]}
                  height={216}
                  series={series}
                />
                <p className="mt-1 text-muted-foreground text-xs text-center">
                  Running total of days with an entry
                </p>
              </div>
            ) : (
              <div className="flex gap-5 flex-wrap p-5">
                <Link href="/reports/daily" className="rq-primary-link">
                  <NotebookPen size={16} />
                  Write a report
                </Link>
                <Link href="/learn" className="rq-text-link min-h-11">
                  <BookOpen />
                  Explore curricula
                </Link>
              </div>
            )}
          </BentoCard>

          <section className="mt-9">
            <h2>Days with an entry</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Compared with {range(data.previous, shiftDay(data.start, -1))}. Each date counts once per row.
            </p>
            <table className="rq-comparison">
              <caption className="sr-only">Distinct days recorded by activity</caption>
              <thead>
                <tr>
                  <th scope="col">Activity</th>
                  <th scope="col">Current</th>
                  <th scope="col">Previous</th>
                </tr>
              </thead>
              <tbody>
                {links.map(([key, label, href, Icon]) => (
                  <tr key={key}>
                    <th scope="row">
                      <Link href={href} prefetch={false}>
                        <Icon />
                        {label}
                        <ArrowUpRight />
                      </Link>
                    </th>
                    <td>{data.current[key]}</td>
                    <td>{data.prior[key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {data.pairs.length > 0 && (
            <section className="mt-9">
              <h2>Reports with study sessions</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Each date links to your report and the first study session you logged that day.
              </p>
              <ul className="divide-y divide-border mt-3">
                {data.pairs.slice(0, show).map((pair) => (
                  <li className="rq-paired" key={pair.date}>
                    <Link href={"/reports/daily?date=" + pair.date} prefetch={false}>
                      <NotebookPen />
                      {date(pair.date)} report
                    </Link>
                    <Link prefetch={false} href={"/reports/education?entry=" + encodeURIComponent(pair.id)}>
                      <BookOpen />
                      {pair.title}
                      <ArrowUpRight />
                    </Link>
                  </li>
                ))}
              </ul>
              {data.pairs.length > show && (
                <Pressable className="rq-text-link min-h-11" onClick={() => setShow((n) => n + 10)}>
                  More dates
                </Pressable>
              )}
            </section>
          )}
          <div className="mt-8 flex gap-5 flex-wrap items-center">
            <Link href="/reports/weekly" className="rq-text-link min-h-11">
              Write a weekly review
              <ArrowUpRight />
            </Link>
            <Link href="/progress" className="rq-text-link min-h-11">
              View progress
              <ArrowUpRight />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
