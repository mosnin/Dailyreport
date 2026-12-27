"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useTodayStatus } from "@/hooks/useTodayStatus";
import { DailyReportForm } from "@/components/reports/DailyReportForm";
import { format, isValid, parseISO, subDays, addDays } from "date-fns";
import { todayString } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

function Opening() {
  return (
    <div role="status" className="reportSheet text-sm text-muted-foreground">
      Opening report…
    </div>
  );
}

function DailyReportContent() {
  const search = useSearchParams();
  const router = useRouter();
  const { convexUserId, isLoading } = useConvexUser();
  const { streak } = useTodayStatus(convexUserId);
  const today = todayString();
  const selected = search.get("date") || "";
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(selected) && selected <= today && isValid(parseISO(selected))
      ? selected
      : today;
  const existing = useQuery(
    api.reports.getDailyReport,
    convexUserId ? { userId: convexUserId, date } : "skip",
  );
  const entry = parseISO(date);
  function url(d: Date) {
    const v = format(d, "yyyy-MM-dd");
    return "/reports/daily" + (v === today ? "" : "?date=" + v);
  }
  if (isLoading || !convexUserId || existing === undefined) return <Opening />;
  return (
    <div className="reportSheet">
      <header>
        <div>
          <span>
            Daily report {existing ? " · Saved" : ""}
            {streak ? " · " + streak + " day streak" : ""}
          </span>
          <h1>
            {format(entry, "EEEE, MMMM d")}
            {date.slice(0, 4) !== today.slice(0, 4) ? ", " + date.slice(0, 4) : ""}
          </h1>
        </div>
        <div className="dateControls">
          <Link prefetch={false} aria-label="Previous day" href={url(subDays(entry, 1))}>
            <ChevronLeft />
          </Link>
          <input
            type="date"
            aria-label="Report date"
            value={date}
            max={today}
            onChange={(e) => {
              const d = e.currentTarget.value;
              if (isValid(parseISO(d)) && d <= today && d.length === 10) router.push(url(parseISO(d)));
            }}
          />
          {date < today ? (
            <Link prefetch={false} aria-label="Next day" href={url(addDays(entry, 1))}>
              <ChevronRight />
            </Link>
          ) : (
            <button aria-label="Next day" disabled>
              <ChevronRight />
            </button>
          )}
        </div>
      </header>
      <DailyReportForm
        key={convexUserId + date}
        userId={convexUserId}
        date={date}
        submittedAt={existing?.submittedAt ?? null}
        initialResponses={existing?.responses as Record<string, unknown> | undefined}
      />
      <footer>
        <Link prefetch={false} href="/calendar">Calendar</Link>
        <Link prefetch={false} href="/reports/weekly">Weekly report</Link>
        <Link prefetch={false} href="/reports/health">Health</Link>
        <Link prefetch={false} href="/affirmations">Affirmations</Link>
        <Link prefetch={false} href="/goals">Goals</Link>
        <a href="/learn">Applied IQ</a>
      </footer>
    </div>
  );
}
export default function DailyReportPage() {
  return (
    <Suspense fallback={<Opening />}>
      <DailyReportContent />
    </Suspense>
  );
}
