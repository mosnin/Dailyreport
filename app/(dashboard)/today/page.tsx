"use client";

import { useEffect, useRef } from "react";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { format, subDays } from "date-fns";
import { useTodayStatus } from "@/hooks/useTodayStatus";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, todayString } from "@/lib/utils";
import { BentoCard } from "@/components/bento/BentoCard";
import { Workspace, type Item } from "@/components/workspace/Workspace";
import { useLearningFields } from "@/hooks/useLearningFields";
import { learningItems } from "@/components/workspace/learning";
import { TrackerCreator } from "@/components/trackers/TrackerCreator";
import { trackerColor } from "@/lib/trackers";
import { toast } from "sonner";
import Link from "next/link";

export default function TodayPage() {
  const { convexUserId, convexUser, account } = useConvexUser();
  const firstName = convexUser?.name?.split(" ")[0] ?? "";
  const today = todayString();

  const overview = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  const day = new Date(today + "T12:00:00");
  const week = useQuery(
    api.reports.getCalendarData,
    convexUserId ? { userId: convexUserId, year: day.getFullYear(), month: day.getMonth() } : "skip",
  );
  const start = subDays(day,6);
  const priorMonth=useQuery(api.reports.getCalendarData,
    convexUserId && start.getMonth()!==day.getMonth()?{userId:convexUserId,year:start.getFullYear(),month:start.getMonth()}:"skip");
  const recent = useQuery(api.trackers.getSeries, convexUserId ? { userId: convexUserId, days: 7 } : "skip");
  const fields = useLearningFields(account?.id);
  const checklist = useQuery(
    api.trackers.getTodayChecklist,
    convexUserId ? { userId: convexUserId, date: today } : "skip",
  );
  const brief = useQuery(
    api.aiInternal.getDailyBriefPublic,
    convexUserId ? { userId: convexUserId, date: today } : "skip",
  );
  const coach = useQuery(
    api.trackerAI.getCoachInsight,
    convexUserId ? { userId: convexUserId, date: today } : "skip",
  );
  const runCoach = useAction(api.trackerAI.coach);
  const todayStatus = useTodayStatus(convexUserId);
  const rituals = useQuery(api.rituals.list, convexUserId ? { userId: convexUserId } : "skip") ?? [];
  const ritualLog = useQuery(
    api.rituals.getLog,
    convexUserId ? { userId: convexUserId, date: today } : "skip",
  );
  const toggleRitual = useMutation(api.rituals.toggle);

  // Proactive coach: generate today's insight once if it's missing and there's
  // at least one scored tracker to talk about.
  const coachKicked = useRef(false);
  useEffect(() => {
    if (coachKicked.current) return;
    if (!convexUserId || coach === undefined || coach !== null) return;
    if (!overview?.hasScored) return;
    coachKicked.current = true;
    runCoach({ userId: convexUserId, date: today }).catch(() => {});
  }, [convexUserId, coach, overview?.hasScored, runCoach, today]);

  if (!convexUserId || overview === undefined || checklist === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  const trackers = overview?.trackers ?? [];
  const completedIds: string[] = ritualLog?.completedIds ?? [];
  const { reportDone, streak } = todayStatus;
  const entries = {...priorMonth?.daily,...week?.daily} as Record<string, boolean>;
  const items: Item[] = [
    {
      id: "report",
      label: "Daily report",
      group: "Report",
      score: null,
      samples: week
        ? Array.from({ length: 7 }, (_, idx) =>
            entries[format(subDays(day, 6 - idx), "yyyy-MM-dd")] ? 100 : null,
          )
        : [],
      color: "#96d0ff",
      status: reportDone ? "Submitted" : "Due",
      href: "/reports/daily",
      action: reportDone ? "Review report" : "Start reflection",
      description: reportDone
        ? "You’ve recorded today. Revisit what you wrote or update tomorrow’s plan."
        : "Capture what you did, who you met and the one thing you want to move forward tomorrow.",
    },
    ...trackers.map((t): Item => {
      const status =
        t.cadence === "weekly"
          ? "Weekly"
          : checklist.some((i) => i._id === t._id && i.done)
            ? "Logged"
            : "Due";
      const trend =
        t.needsData || !t.trend
          ? ""
          : (t.trend > 0 ? " Up " : " Down ") + Math.abs(t.trend) + " points since the previous period.";
      return {
        id: t._id,
        group: "Tracker",
        label: t.name,
        score: t.needsData ? null : t.score,
        status,
        color: trackerColor(t.color),
        href: "/trackers/" + t._id,
        action: status === "Due" ? "Log entry" : "Open tracker",
        samples: recent?.series.map(row => {
          const sample = row[t._id];
          return typeof sample === "number" ? sample : null;
        }) ?? [],
        description:
          (t.cadence === "weekly" ? "Weekly" : "Daily") +
          " tracker with " +
          t.fieldCount +
          (t.fieldCount === 1 ? " field." : " fields.") +
          (t.lastEntry ? " Last logged " + t.lastEntry + "." : " Ready for your first entry.") +
          trend,
      };
    }),
    ...learningItems(fields),
    {
      id: "practice",
      group: "Practice",
      label: "Rituals",
      score: rituals.length
        ? Math.round((100 * rituals.filter((r) => completedIds.includes(r._id)).length) / rituals.length)
        : null,
      samples: [],
      color: "#ffb4a7",
      status: rituals.length
        ? rituals.filter((r) => completedIds.includes(r._id)).length + " / " + rituals.length
        : "Set up",
      href: "/rituals",
      action: "Manage rituals",
      description: rituals.length
        ? "Check off your daily rituals below or edit the list."
        : "Choose the small actions that you want to repeat each day.",
    },
  ];
  return (
    <Workspace
      key={convexUserId}
      name={firstName}
      storage={convexUserId}
      items={items}
      date={new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(
        new Date(),
      )}
      credit={overview?.hasScored ? overview.credit : null}
      reportDone={reportDone}
      streak={streak}
    >
      <nav aria-label="Study and agent tools" className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
        <Link prefetch={false} href="/reports/education" className="q-link">Study log</Link>
        <a href="/learn" className="q-link">Applied IQ</a>
        <Link prefetch={false} href="/agents" className="q-link">Agent connections</Link>
      </nav>
      {!trackers.length && (
        <section className="q-onboard">
          <BentoCard>
            <h3>Set up your first tracker</h3>
            <p className="mb-4">Build it yourself, start with a template or describe it to AI.</p>
            <TrackerCreator userId={convexUserId} />
          </BentoCard>
        </section>
      )}
      {(coach || brief?.content) && (
        <section className="q-insights">
          {coach && (
            <BentoCard>
              <div className="q-between">
                <span className="q-label">Coach</span>
                {coach.focusTrackerId && (
                  <Link className="q-link" href={`/trackers/${coach.focusTrackerId}`}>
                    Open tracker
                  </Link>
                )}
              </div>
              <h3 className="mt-2">{coach.headline}</h3>
              <p>{coach.body}</p>
            </BentoCard>
          )}
          {brief?.content && (
            <BentoCard>
              <h3>Morning brief</h3>
              <p>{brief.content}</p>
            </BentoCard>
          )}
        </section>
      )}
      {rituals.length > 0 && (
        <section className="q-practice">
          <BentoCard delay={0.12}>
            <div className="q-between mb-3">
              <h3>Daily rituals</h3>
              <Link href="/rituals" className="q-link">
                Manage
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {rituals.map((r) => {
                const done = completedIds.includes(r._id);
                return (
                  <button
                    key={r._id}
                    aria-pressed={done}
                    onClick={() =>
                      toggleRitual({ userId: convexUserId, date: today, ritualId: r._id }).catch(() =>
                        toast.error("Could not update that ritual."),
                      )
                    }
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium border transition-colors",
                      done
                        ? "border-transparent bg-primary/20 text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r.title}
                  </button>
                );
              })}
            </div>
          </BentoCard>
        </section>
      )}
    </Workspace>
  );
}
