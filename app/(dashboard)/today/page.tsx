"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { format, subDays } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, todayString } from "@/lib/utils";
import { BentoCard } from "@/components/bento/BentoCard";
import { Workspace, type Item } from "@/components/workspace/Workspace";
import { useProgress } from "@/hooks/useProgress";
import { useLearningFields } from "@/hooks/useLearningFields";
import { learningItems } from "@/components/workspace/learning";
import { trackerColor } from "@/lib/trackers";
import { toast } from "@/components/ui/notifications";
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
  const recent = useQuery(api.trackers.getSeries, convexUserId ? { userId: convexUserId, days: 14 } : "skip");
  const { progress, retry } = useProgress(account?.id);
  const fallback = useLearningFields(progress === null ? account?.id : undefined);
  const fields = progress ? (progress.learning?.fields ?? null) : fallback;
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
  const fallbackStats = useQuery(
    api.users.getStats,
    convexUserId && progress === null ? { userId: convexUserId, clientDate: today } : "skip",
  );
  const rituals = useQuery(api.rituals.list, convexUserId ? { userId: convexUserId } : "skip") ?? [];
  const ritualLog = useQuery(
    api.rituals.getLog,
    convexUserId ? { userId: convexUserId, date: today } : "skip",
  );
  const toggleRitual = useMutation(api.rituals.toggle);

  const [reviewing, review] = useState(false);
  async function reviewScores() {
    if (reviewing || !convexUserId) return;
    review(true);
    try {
      const result = await runCoach({ userId: convexUserId, date: today });
      if (!result) toast.info("AI review is unavailable. Your tracker history is in Trends.");
    } catch {
      toast.error("Couldn’t review scores. Try again later.");
    } finally {
      review(false);
    }
  }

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
  const streak = progress?.reports.current ?? fallbackStats?.streak ?? 0;
  const entries: Record<string, boolean> = progress
    ? Object.fromEntries(progress.days.map((d) => [d.date, d.report]))
    : (week?.daily ?? {});
  const reportDone = !!entries[today];
  const items: Item[] = [
    {
      id: "report",
      label: "Daily report",
      group: "Report",
      score: null,
      samples:
        progress || week
          ? Array.from({ length: 7 }, (_, idx) =>
              entries[format(subDays(day, 6 - idx), "yyyy-MM-dd")] ? 100 : null,
            )
          : [],
      color: "#f9ffe5",
      status: reportDone ? "Saved" : "Due",
      href: "/reports/daily",
      action: reportDone ? "Review report" : "Write report",
      description: "",
    },
    ...trackers.map((t): Item => {
      const status = checklist.some((i) => i._id === t._id && i.done) ? "Logged" : "Due";
      const trend =
        t.needsData || !t.trend
          ? ""
          : (t.trend > 0 ? " Up " : " Down ") + Math.abs(t.trend) + (Math.abs(t.trend) === 1 ? " point" : " points") + " since the previous period.";
      return {
        id: t._id,
        group: "Tracker",
        label: t.name,
        score: t.needsData ? null : t.score,
        status,
        color: trackerColor(t.color),
        href: "/trackers/" + t._id,
        action: status === "Due" ? "Log entry" : "Open tracker",
        samples:
          recent?.series.slice(-7).map((row) => {
            const sample = row[t._id];
            return typeof sample === "number" ? sample : null;
          }) ?? [],
        prior:
          recent?.series.slice(-14, -7).map((row) => {
            const sample = row[t._id];
            return typeof sample === "number" ? sample : null;
          }) ?? [],
        description:
          (t.cadence === "weekly" ? "Weekly" : "Daily") +
          " tracker with " +
          t.fieldCount +
          (t.fieldCount === 1 ? " field." : " fields.") +
          (t.lastEntry ? " Last logged " + t.lastEntry + "." : "") +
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
      color: "#ccc",
      status: rituals.length
        ? rituals.filter((r) => completedIds.includes(r._id)).length + " / " + rituals.length
        : "Set up",
      href: "/rituals",
      action: "Manage rituals",
      description: "",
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
      progress={progress}
      streak={streak}
    >
      {(coach || brief?.content || (coach === null && overview?.hasScored)) && (
        <section className="q-insights">
          {coach === null && overview?.hasScored && (
            <details className="text-sm text-muted-foreground">
              <DisclosureTitle className="w-fit py-2">Review tracker scores with AI</DisclosureTitle>
              <p>Share tracker names, scores, trends and streaks with OpenAI for a suggestion.</p>
              <Pressable
                type="button"
                className="rq-text-link py-3"
                disabled={reviewing}
                onClick={reviewScores}
              >
                {reviewing ? "Reviewing scores…" : "Review scores"}
              </Pressable>
            </details>
          )}
          {coach && (
            <BentoCard>
              <div className="q-between">
                <span className="q-label">Coach</span>
                {coach.focusTrackerId && (
                  <Link prefetch={false} className="q-link" href={`/trackers/${coach.focusTrackerId}`}>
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
              <Link prefetch={false} href="/rituals" className="q-link">
                Manage
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {rituals.map((r) => {
                const done = completedIds.includes(r._id);
                return (
                  <Pressable
                    key={r._id}
                    aria-pressed={done}
                    disabled={ritualLog === undefined}
                    onClick={() =>
                      toggleRitual({ userId: convexUserId, date: today, ritualId: r._id, completed: !done })
                        .then(retry)
                        .catch(() => toast.error("Could not update that ritual."))
                    }
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3.5 min-h-11 text-sm font-medium border transition-colors",
                      done
                        ? "border-transparent bg-primary/20 text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r.title}
                  </Pressable>
                );
              })}
            </div>
          </BentoCard>
        </section>
      )}
    </Workspace>
  );
}
