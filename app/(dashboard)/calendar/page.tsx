"use client";

import { Pressable } from "@/components/ui/button";
import { useSearchParams } from "next/navigation";
import { isDay } from "@/lib/progress";
import { Segments } from "@/components/ui/segments";
import { ArrowUpRight, Check } from "@/components/icons";
import { useRef, useState, Suspense } from "react";
import { customResponses } from "@/lib/reflection";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { DayEvents } from "@/components/dashboard/DayEvents";
import { CalendarGrid } from "@/components/dashboard/CalendarGrid";
import { DailyReportForm } from "@/components/reports/DailyReportForm";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "motion/react";
import { fadeUp } from "@/lib/motion";
import { format, parseISO, startOfWeek, endOfWeek } from "date-fns";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { Id } from "@/convex/_generated/dataModel";
import { PageHeader } from "@/components/bento/PageHeader";

// ── Helpers ───────────────────────────────────────────────────────────────

function getMondayOfWeek(dateStr: string): string {
  const date = new Date(dateStr + "T12:00:00");
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  return format(monday, "yyyy-MM-dd");
}

function getWeekRange(dateStr: string): string {
  const date = new Date(dateStr + "T12:00:00");
  const mon = startOfWeek(date, { weekStartsOn: 1 });
  const sun = endOfWeek(date, { weekStartsOn: 1 });
  if (mon.getMonth() === sun.getMonth()) {
    return `${format(mon, "MMM d")} - ${format(sun, "d, yyyy")}`;
  }
  return `${format(mon, "MMM d")} - ${format(sun, "MMM d, yyyy")}`;
}

// ── Section block ─────────────────────────────────────────────────────────

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-[13px] font-medium text-muted-foreground">{label}</h3>
      <div className="whitespace-pre-wrap break-words">{children}</div>
    </div>
  );
}

// ── Daily report viewer ───────────────────────────────────────────────────

type PersonMet = { id: string; name: string; goalRelated: boolean | null; notes: string };
type Problem = { id: string; title: string; solutions: string };

function DailyReportView({ userId, date }: { userId: Id<"users">; date: string }) {
  const report = useQuery(api.reports.getDailyReport, { userId, date });

  if (report === undefined) {
    return (
      <div className="space-y-4">
        {[80, 60, 100, 60].map((w, i) => (
          <Skeleton key={i} className={`h-4 w-${w === 100 ? "full" : `[${w}%]`}`} />
        ))}
      </div>
    );
  }

  if (!report) {
    const today = format(new Date(), "yyyy-MM-dd");
    const canCatchUp = date <= today;

    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        <p className="text-sm text-muted-foreground">No daily report for this day.</p>
        {canCatchUp && (
          <Link
            href={`/reports/daily?date=${date}`}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
          >
            Write report for this day
          </Link>
        )}
      </div>
    );
  }

  const r = report.responses as Record<string, unknown>;
  const dayActivity = typeof r.dayActivity === "string" ? r.dayActivity : "";
  const emotionalDrain = typeof r.emotionalDrain === "string" ? r.emotionalDrain : "";
  const tomorrowPlan = typeof r.tomorrowPlan === "string" ? r.tomorrowPlan : "";
  const dailyGoals = Array.isArray(r.dailyGoals) ? (r.dailyGoals as string[]) : [];
  const peopleMetToday = Array.isArray(r.peopleMetToday) ? (r.peopleMetToday as PersonMet[]) : [];
  const problemsToSolve = Array.isArray(r.problemsToSolve) ? (r.problemsToSolve as Problem[]) : [];
  const problemsSolvedToday = Array.isArray(r.problemsSolvedToday) ? (r.problemsSolvedToday as string[]) : [];
  const didAffirmations = typeof r.didAffirmations === "boolean" ? r.didAffirmations : null;

  const additionalQuestions = customResponses(r.additionalQuestions);
  const hasContent =
    additionalQuestions.length ||
    dayActivity ||
    emotionalDrain ||
    tomorrowPlan ||
    dailyGoals.length ||
    peopleMetToday.length ||
    problemsToSolve.length ||
    problemsSolvedToday.length ||
    didAffirmations !== null;

  if (!hasContent) {
    return <p className="text-sm text-muted-foreground italic">Report submitted but no content recorded.</p>;
  }

  return (
    <div className="space-y-6">
      {dayActivity && (
        <Section label="How the day went">
          <p className="text-sm leading-relaxed text-foreground">{dayActivity}</p>
        </Section>
      )}

      {dailyGoals.length > 0 && (
        <Section label="Goals for the day">
          <ul className="space-y-1">
            {dailyGoals.map((g, i) => (
              <li key={i} className="text-sm">
                {g}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {emotionalDrain && (
        <Section label="Emotional check-in">
          <p className="text-sm leading-relaxed text-foreground">{emotionalDrain}</p>
        </Section>
      )}

      {peopleMetToday.length > 0 && (
        <Section label="People connected with">
          <div className="space-y-2">
            {peopleMetToday.map((p) => (
              <div key={p.id} className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{p.name}</span>
                  {p.goalRelated === true && (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                      goal-related
                    </span>
                  )}
                </div>
                {p.notes && <p className="text-xs text-muted-foreground leading-snug">{p.notes}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {problemsToSolve.length > 0 && (
        <Section label="Problems & solutions">
          <div className="space-y-3">
            {problemsToSolve.map((p) => (
              <div key={p.id}>
                <p className="text-sm font-medium">{p.title}</p>
                {p.solutions && (
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{p.solutions}</p>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {problemsSolvedToday.length > 0 && (
        <Section label="Problems solved today">
          <ul className="space-y-1">
            {problemsSolvedToday.map((p, i) => (
              <li key={i} className="text-sm">
                {p}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {additionalQuestions.map((q) => (
        <Section key={q.id} label={q.title}>
          <p className="text-sm whitespace-pre-wrap break-words">{q.answer}</p>
        </Section>
      ))}
      {tomorrowPlan && (
        <Section label="Tomorrow's plan">
          <p className="text-sm leading-relaxed text-foreground">{tomorrowPlan}</p>
        </Section>
      )}

      {didAffirmations !== null && (
        <Section label="Affirmations">
          <div className="flex items-center gap-1.5">
            {didAffirmations ? (
              <span className="text-sm text-primary dark:text-primary font-medium">Done</span>
            ) : (
              <span className="text-sm text-muted-foreground">Skipped</span>
            )}
          </div>
        </Section>
      )}
    </div>
  );
}

// ── Weekly report viewer ──────────────────────────────────────────────────

function WeeklyReportView({ userId, weekStartDate }: { userId: Id<"users">; weekStartDate: string }) {
  const report = useQuery(api.reports.getWeeklyReport, { userId, weekStartDate });

  if (report === undefined) {
    return (
      <div className="space-y-4">
        {[80, 60, 100, 60].map((w, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        <p className="text-sm text-muted-foreground">No weekly review for this week.</p>
      </div>
    );
  }

  const r = report.responses as Record<string, unknown>;
  const weekActivity = typeof r.weekActivity === "string" ? r.weekActivity : "";
  const emotionalDrain = typeof r.emotionalDrain === "string" ? r.emotionalDrain : "";
  const nextWeekPlan = typeof r.nextWeekPlan === "string" ? r.nextWeekPlan : "";
  const weeklyGoals = Array.isArray(r.weeklyGoals) ? (r.weeklyGoals as string[]) : [];
  const peopleMetThisWeek = Array.isArray(r.peopleMetThisWeek) ? (r.peopleMetThisWeek as PersonMet[]) : [];
  const problemsToSolve = Array.isArray(r.problemsToSolve) ? (r.problemsToSolve as Problem[]) : [];
  const problemsSolvedThisWeek = Array.isArray(r.problemsSolvedThisWeek)
    ? (r.problemsSolvedThisWeek as string[])
    : [];
  const didAffirmations = typeof r.didAffirmations === "boolean" ? r.didAffirmations : null;

  const hasContent =
    weekActivity ||
    emotionalDrain ||
    nextWeekPlan ||
    weeklyGoals.length ||
    peopleMetThisWeek.length ||
    problemsToSolve.length ||
    problemsSolvedThisWeek.length ||
    didAffirmations !== null;

  if (!hasContent) {
    return <p className="text-sm text-muted-foreground italic">Review submitted but no content recorded.</p>;
  }

  return (
    <div className="space-y-6">
      {weekActivity && (
        <Section label="How the week went">
          <p className="text-sm leading-relaxed text-foreground">{weekActivity}</p>
        </Section>
      )}

      {weeklyGoals.length > 0 && (
        <Section label="Goals for the week">
          <ul className="space-y-1">
            {weeklyGoals.map((g, i) => (
              <li key={i} className="text-sm">
                {g}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {emotionalDrain && (
        <Section label="Emotional check-in">
          <p className="text-sm leading-relaxed text-foreground">{emotionalDrain}</p>
        </Section>
      )}

      {peopleMetThisWeek.length > 0 && (
        <Section label="People connected with">
          <div className="space-y-2">
            {peopleMetThisWeek.map((p) => (
              <div key={p.id} className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{p.name}</span>
                  {p.goalRelated === true && (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                      goal-related
                    </span>
                  )}
                </div>
                {p.notes && <p className="text-xs text-muted-foreground leading-snug">{p.notes}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {problemsToSolve.length > 0 && (
        <Section label="Problems & solutions">
          <div className="space-y-3">
            {problemsToSolve.map((p) => (
              <div key={p.id}>
                <p className="text-sm font-medium">{p.title}</p>
                {p.solutions && (
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{p.solutions}</p>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {problemsSolvedThisWeek.length > 0 && (
        <Section label="Problems solved this week">
          <ul className="space-y-1">
            {problemsSolvedThisWeek.map((p, i) => (
              <li key={i} className="text-sm">
                {p}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {nextWeekPlan && (
        <Section label="Next week's plan">
          <p className="text-sm leading-relaxed text-foreground">{nextWeekPlan}</p>
        </Section>
      )}

      {didAffirmations !== null && (
        <Section label="Affirmations">
          <div className="flex items-center gap-1.5">
            {didAffirmations ? (
              <span className="text-sm text-primary dark:text-primary font-medium">Done</span>
            ) : (
              <span className="text-sm text-muted-foreground">Skipped</span>
            )}
          </div>
        </Section>
      )}
    </div>
  );
}

// ── Ritual log viewer ─────────────────────────────────────────────────────

function RitualLogView({ userId, date }: { userId: Id<"users">; date: string }) {
  const rituals = useQuery(api.rituals.list, { userId });
  const log = useQuery(api.rituals.getLog, { userId, date });
  const session = useQuery(api.affirmations.getTodaySession, { userId, date });
  const visuals = useQuery(api.visualizations.getForDate, { userId, date });
  const rounds = session?.rounds ?? 0;
  const count = (visuals?.rehearsals?.length ?? 0) + (visuals?.completedIndexes.length ?? 0);
  const practice = (
    <>
      {rounds > 0 && (
        <p className="text-sm">{rounds === 1 ? "1 affirmation round" : rounds + " affirmation rounds"}</p>
      )}
      {count > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer py-3">
            {count === 1 ? "1 visualization" : count + " visualizations"}
          </summary>
          <ul className="grid gap-2 pb-3 text-muted-foreground">
            {visuals?.rehearsals?.map((r) => (
              <li key={r.dreamId}>{r.title}</li>
            ))}
            {visuals?.completedIndexes.map((i) => (
              <li key={i}>{visuals.scenarios[i]?.title}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );

  if (rituals === undefined || log === undefined || session === undefined || visuals === undefined) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-8 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  const items = log?.items ?? rituals.map((r) => ({ id: r._id, title: r.title }));
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        {practice}
        {!count && !rounds && (
          <p className="text-sm text-muted-foreground">No practice recorded for this day.</p>
        )}
        <Link className="rq-text-link min-h-11" href="/rituals">
          Add a ritual
          <ArrowUpRight />
        </Link>
      </div>
    );
  }

  const completedIds = new Set<string>(log?.completedIds ?? []);
  const completed = items.filter((r) => completedIds.has(r.id)).length;
  const total = items.length;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {completed} of {total} completed
      </p>
      {practice}
      <div className="space-y-2">
        {items.map((ritual) => {
          const done = completedIds.has(ritual.id);
          return (
            <div key={ritual.id} className="flex items-center gap-3">
              {done ? (
                <Check size={18} aria-label="Complete" />
              ) : (
                <span className="w-4 h-4 rounded-full border border-border" aria-label="Open" />
              )}
              <span className={cn("text-sm", done ? "text-foreground" : "text-muted-foreground")}>
                {ritual.title}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Report panel (tabs + viewer) ──────────────────────────────────────────

function StudyView({ userId, date }: { userId: Id<"users">; date: string }) {
  const sessions = useQuery(api.education.getForDate, { userId, date });
  if (!sessions) return <Skeleton className="w-full h-28" />;
  return (
    <div className="grid gap-4">
      {!sessions.length ? (
        <p className="text-sm text-muted-foreground">No study sessions on this day.</p>
      ) : null}
      {sessions.map((s) => (
        <article key={s._id}>
          <h3 className="text-base font-semibold">{s.skill}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {s.minutes} min{s.mastery != null && " · Self-assessment " + s.mastery + "%"}
          </p>
          {s.whatLearned && (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{s.whatLearned}</p>
          )}
          <div className="flex flex-wrap gap-x-5">
            <Link
              className="rq-text-link min-h-11"
              href={"/reports/education?entry=" + encodeURIComponent(s._id)}
            >
              Open session
              <ArrowUpRight />
            </Link>
            {s.topicId && (
              <Link
                className="rq-text-link min-h-11"
                href={"/learn?topic=" + encodeURIComponent(s.topicId) + "#pages"}
              >
                Learning page
                <ArrowUpRight />
              </Link>
            )}
          </div>
        </article>
      ))}
      {!sessions.length && (
        <Link className="rq-text-link min-h-11" href="/reports/education">
          Study log
          <ArrowUpRight />
        </Link>
      )}
    </div>
  );
}

const tabs = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "study", label: "Study" },
  { value: "rituals", label: "Practice" },
] as const;
type Tab = (typeof tabs)[number]["value"];
function ReportPanel({
  userId,
  date,
  tab,
  setTab,
}: {
  userId: Id<"users">;
  date: string;
  tab: Tab;
  setTab: (tab: Tab) => void;
}) {
  const isEditable = tab === "daily";
  const [editing, setEditing] = useState(false);
  const weekStartDate = getMondayOfWeek(date);
  const weekRange = getWeekRange(date);

  const existingReport = useQuery(api.reports.getDailyReport, isEditable ? { userId, date } : "skip");

  return (
    <motion.div
      key={date}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-border bg-card min-w-0 break-words"
    >
      {/* Date header */}
      <div className="px-5 pt-5 pb-4 border-b border-border/50 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-semibold leading-tight">
            {format(parseISO(date), "EEEE, MMMM d, yyyy")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Week of {weekRange}</p>
        </div>
        {isEditable && tab === "daily" && !editing && existingReport && (
          <Pressable
            onClick={() => setEditing(true)}
            className="rq-text-link min-h-11 min-w-11 justify-center"
          >
            Edit
          </Pressable>
        )}
        {editing && (
          <Pressable
            onClick={() => setEditing(false)}
            className="rq-text-link min-h-11 min-w-11 justify-center"
          >
            Cancel
          </Pressable>
        )}
      </div>

      {!editing && (
        <div className="px-4 mt-4">
          <Segments
            className="rq-history-switch"
            label="View this day"
            value={tab}
            options={tabs}
            onChange={setTab}
          />
        </div>
      )}

      <div className="p-5">
        <AnimatePresence mode="wait">
          {editing ? (
            <motion.div
              key="edit"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <DailyReportForm
                userId={userId}
                date={date}
                submittedAt={existingReport?.submittedAt ?? null}
                initialResponses={existingReport?.responses as Record<string, unknown> | undefined}
                onSuccess={() => setEditing(false)}
              />
            </motion.div>
          ) : (
            <motion.div
              key={tab + date}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {tab === "daily" && <DailyReportView userId={userId} date={date} />}
              {tab === "weekly" && (
                <>
                  <Link className="rq-text-link min-h-11 mb-3" href={"/reports/weekly?date=" + weekStartDate}>
                    Open weekly editor
                  </Link>
                  <WeeklyReportView userId={userId} weekStartDate={weekStartDate} />
                </>
              )}
              {tab === "study" && <StudyView userId={userId} date={date} />}
              {tab === "rituals" && <RitualLogView userId={userId} date={date} />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

function CalendarContent() {
  const { convexUserId, isLoading } = useConvexUser();
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const search = useSearchParams();
  const day = search.get("date") ?? "";
  const [selectedDate, setSelectedDate] = useState(isDay(day) && day <= todayStr ? day : todayStr);
  const [tab, choose] = useState<Tab>(tabs.find((t) => t.value === search.get("view"))?.value ?? "daily");
  function remember(date: string, view: Tab) {
    const path = "/calendar?date=" + date + "&view=" + view;
    window.history.replaceState(null, "", path);
    choose(view);
    setSelectedDate(date);
  }
  const reportPanel = useRef<HTMLDivElement>(null);

  if (isLoading || !convexUserId) {
    return (
      <div className="max-w-5xl space-y-4">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-4 pb-6">
      <PageHeader
        eyebrow="Reflect"
        title="History"
        action={
          <Link className="rq-text-link min-h-11" href="/search">
            Search
            <ArrowUpRight />
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Calendar */}
        <motion.div {...fadeUp(0.08)}>
          <CalendarGrid
            userId={convexUserId}
            selectedDate={selectedDate}
            onDateSelect={(date) => {
              remember(date, tab);
              if (window.matchMedia("(max-width: 1023px)").matches)
                reportPanel.current?.scrollIntoView({ block: "start" });
            }}
          />
          <DayEvents key={selectedDate} userId={convexUserId} date={selectedDate} />
        </motion.div>

        {/* Report viewer */}
        <motion.div ref={reportPanel} {...fadeUp(0.14)} className="min-h-[300px] scroll-mt-28">
          <AnimatePresence mode="wait">
            <ReportPanel
              key={selectedDate}
              userId={convexUserId}
              date={selectedDate}
              tab={tab}
              setTab={(view) => remember(selectedDate, view)}
            />
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <CalendarContent />
    </Suspense>
  );
}
