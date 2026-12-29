"use client";

import { Pressable } from "@/components/ui/button";
import { Suspense } from "react";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { WeeklyReportForm } from "@/components/reports/WeeklyReportForm";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { currentWeekStartString, todayString } from "@/lib/utils";
import { format, parseISO, isValid, startOfWeek, addDays } from "date-fns";
import { ChevronLeft, ChevronRight } from "@/components/icons";
function WeekSelector() {
  const date = useSearchParams().get("date") || "";
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayString() && isValid(parseISO(date));
  const weekStart = valid
    ? format(startOfWeek(parseISO(date), { weekStartsOn: 1 }), "yyyy-MM-dd")
    : currentWeekStartString();
  return <WeeklyReview key={weekStart} weekStart={weekStart} />;
}
export default function WeeklyReportPage() {
  return (
    <Suspense fallback={<p role="status">Opening review…</p>}>
      <WeekSelector />
    </Suspense>
  );
}
function WeeklyReview({ weekStart }: { weekStart: string }) {
  const { convexUserId, isLoading } = useConvexUser();
  const first = parseISO(weekStart);
  const next = format(addDays(first, 7), "yyyy-MM-dd");
  const previous = format(addDays(first, -7), "yyyy-MM-dd");
  const existing = useQuery(
    api.reports.getWeeklyReport,
    convexUserId ? { userId: convexUserId, weekStartDate: weekStart } : "skip",
  );

  const weekDraft = useQuery(
    api.aiInternal.getWeekDraftPublic,
    convexUserId ? { userId: convexUserId, weekStartDate: weekStart } : "skip",
  );

  if (isLoading || !convexUserId || existing === undefined) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="reportSheet journal-sheet">
      <header>
        <div>
          <span>Weekly review {existing ? " · Saved" : ""}</span>
          <h1 className="text-balance">
            {format(first, first.getFullYear() === addDays(first, 6).getFullYear() ? "MMM d" : "MMM d, yyyy")} – {format(addDays(first, 6), "MMM d, yyyy")}
          </h1>
        </div>
        <nav className="dateControls" aria-label="Weekly reviews">
          <Link aria-label="Previous week" href={"/reports/weekly?date=" + previous}>
            <ChevronLeft />
          </Link>
          <Link className="!w-auto px-2" href="/reports/weekly">
            This week
          </Link>
          {next <= currentWeekStartString() ? (
            <Link aria-label="Next week" href={"/reports/weekly?date=" + next}>
              <ChevronRight />
            </Link>
          ) : (
            <Pressable aria-label="Next week" disabled>
              <ChevronRight />
            </Pressable>
          )}
        </nav>
      </header>
      <WeeklyReportForm
        key={convexUserId + weekStart}
        weekStart={weekStart}
        userId={convexUserId}
        submittedAt={existing?.submittedAt ?? null}
        initialResponses={existing?.responses as Record<string, unknown> | undefined}
        draftBullets={weekDraft?.bullets}
      />
      <footer>
        <Link href="/calendar">Calendar</Link>
        <Link href="/reports/daily">Daily report</Link>
        <a href="/learn">Applied IQ</a>
      </footer>
    </div>
  );
}
