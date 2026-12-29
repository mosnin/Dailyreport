"use client";

import { useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Pressable } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { useToday } from "@/hooks/useReportCalendar";
import { goalPeriods } from "@/lib/periods";

export function CalendarGrid({
  userId,
  selectedDate,
  onDateSelect,
}: {
  userId: Id<"users">;
  selectedDate: string;
  onDateSelect: (day: string) => void;
}) {
  const [current, move] = useState(() => startOfMonth(parseISO(selectedDate)));
  const today = useToday();
  const month = format(current, "yyyy-MM");
  const thisMonth = today.slice(0, 7);
  const args = { userId, year: current.getFullYear(), month: current.getMonth() };
  const data = useQuery(api.reports.getCalendarData, args);
  const ritualData = useQuery(api.rituals.getCalendarData, args);
  const days = eachDayOfInterval({
    start: startOfWeek(current, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(current), { weekStartsOn: 1 }),
  });
  const daily: Record<string, boolean> = data?.daily ?? {};
  const weekly: Record<string, boolean> = data?.weekly ?? {};
  const study: Record<string, number> = data?.study ?? {};
  return (
    <section className="rq-calendar" aria-label="Report dates">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold" aria-live="polite">
          {format(current, "MMMM yyyy")}
        </h2>
        <div className="flex items-center">
          <Pressable
            className="rq-icon"
            aria-label="Previous month"
            onClick={() => move(addMonths(current, -1))}
          >
            <ChevronLeft />
          </Pressable>
          <Pressable
            className="rq-icon"
            aria-label="Next month"
            disabled={month >= thisMonth}
            onClick={() => move(addMonths(current, 1))}
          >
            <ChevronRight />
          </Pressable>
        </div>
      </div>
      <div className="rq-calendar-days text-center text-xs text-muted-foreground mb-2" aria-hidden="true">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((k) => (
          <span key={k}>{k}</span>
        ))}
      </div>
      <div key={month} className="rq-calendar-days" aria-busy={!data}>
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          if (!isSameMonth(current, day)) return <span key={key} />;
          const ritual = ritualData?.[key];
          const practiced = ritual && (ritual.completed > 0 || ritual.practice);
          const review = day.getDay() === 0 && weekly[goalPeriods(key).weekly];
          const status =
            key > today
              ? "future"
              : !data
                ? "loading"
                : daily[key]
                  ? "submitted"
                  : key === today
                    ? "today"
                    : "no report";
          const details = [
            review && "Weekly review saved",
            !!study[key] && "Study session saved",
            practiced && "Practice recorded",
          ]
            .filter(Boolean)
            .join(". ");
          return (
            <Pressable
              key={key}
              type="button"
              data-date={key}
              className={cn("rq-calendar-day", daily[key] && "has-daily")}
              aria-label={format(day, "EEEE, MMMM d, yyyy") + " · " + status}
              aria-current={key === today ? "date" : undefined}
              aria-description={details || undefined}
              aria-pressed={selectedDate === key}
              disabled={key > today}
              onClick={() => onDateSelect(key)}
            >
              <span>{format(day, "d")}</span>
              <span className="rq-calendar-marks" aria-hidden="true">
                {!!study[key] && <i className="rq-study-day" />}
                {review && <i className="rq-review-day" />}
                {practiced && <i className="rq-ritual-day" />}
              </span>
            </Pressable>
          );
        })}
      </div>
      <div className="rq-calendar-key">
        <span>
          <i />
          Report
        </span>
        <span>
          <i className="rq-study-day" />
          Study
        </span>
        <span>
          <i className="rq-review-day" />
          Weekly
        </span>
        <span>
          <i className="rq-ritual-day" />
          Practice
        </span>
      </div>
      {(month !== thisMonth || selectedDate !== today) && (
        <Pressable
          className="rq-text-link min-h-11 mt-2"
          onClick={() => {
            move(startOfMonth(parseISO(today)));
            onDateSelect(today);
          }}
        >
          Back to today
        </Pressable>
      )}
    </section>
  );
}
