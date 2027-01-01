"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useProgress } from "@/hooks/useProgress";
import { period, rewards, shiftDay, levelSize, type Day, type Progress } from "@/lib/progress";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { LineTrend } from "@/components/charts/Charts";
import { CalendarTrend } from "@/components/charts/CalendarTrend";
import { Meter } from "@/components/charts/Meter";
import { Button, Pressable } from "@/components/ui/button";
import { Segments } from "@/components/ui/segments";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  Check,
  CheckBook,
  Clock,
  Compare,
  Flag,
  Graduation,
  InfoIcon,
  Journey,
  Medal,
  MountainPeak,
  NotebookPen,
  Ribbon,
  Target,
  Timeline,
  type AppIcon,
} from "@/components/icons";
import "./progress.css";

const formatDate = (day: string) => format(parseISO(day), "MMM d");
const count = (n: number) => n.toLocaleString("en-US");
const quantity = (n: number, unit: string) => count(n) + " " + unit + (n === 1 ? "" : "s");
const lengthOptions = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
] as const;
const icons: Record<string, AppIcon> = {
  journal: NotebookPen,
  routine: CalendarCheck,
  pair: Compare,
  log: Timeline,
  hour: Clock,
  independent: Graduation,
  transfer: Target,
  month: Journey,
  century: MountainPeak,
};

const activities = [
  ["Save a daily report", rewards.report],
  ["Log a tracker", rewards.trackers],
  ["Complete a ritual, affirmation round or visualization", rewards.practice],
  ["Record study time", rewards.minutes],
  ["Submit an assessment in Applied IQ", rewards.attempts],
] as const;

function PointsGuide() {
  const [open, set] = useState(false);
  return (
    <>
      <Pressable className="rq-text-link min-h-11" onClick={() => set(true)}>
        <InfoIcon />
        How points work
      </Pressable>
      <Dialog open={open} onOpenChange={set}>
        <DialogContent className="quest-guide">
          <DialogTitle>How points work</DialogTitle>
          <DialogDescription>
            Earn experience points (XP) once a day for each activity below. Every {levelSize} XP adds a level.
          </DialogDescription>
          <dl>
            {activities.map(([name, points]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>+{points} XP</dd>
              </div>
            ))}
          </dl>
          <p>
            Any one of these activities keeps your streak going. Points count toward the date of the activity, even if you log it later.
          </p>
          <p>
            Editing an entry can change your totals. Applied IQ uses assessment evidence to measure mastery separately.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Standing({ stats: p }: { stats: Progress }) {
  return (
    <BentoCard className="quest-standing">
      <div className="quest-level">
        <ScoreRing
          size={80}
          stroke={5}
          value={(100 * p.within) / levelSize}
          label={"Progress to level " + (p.level + 1)}
        >
          <span>
            <small>Level</small>
            <b>{p.level}</b>
          </span>
        </ScoreRing>
        <div>
          <strong>{count(p.points)} XP</strong>
          <span>
            {p.remaining} XP to level {p.level + 1}
          </span>
        </div>
      </div>
      <div>
        <small>
          <Journey />
          Current streak
        </small>
        <strong>{quantity(p.active.current, "day")}</strong>
        <span>{p.active.active ? "Active today" : p.active.current ? "Active yesterday" : "Start today"}</span>
      </div>
      <div>
        <small>
          <Flag />
          Best streak
        </small>
        <strong>{quantity(p.active.best, "day")}</strong>
        <span>{quantity(p.days.length, "active day")} in total</span>
      </div>
      <a href="#badges">
        <small>
          <Medal />
          Badges
          <ArrowUpRight />
        </small>
        <strong>
          {p.unlocked} <i>/ {p.badges.length}</i>
        </strong>
        <span>{p.unlocked === p.badges.length ? "All earned" : "View milestones"}</span>
      </a>
    </BentoCard>
  );
}

const dayLabel = (d: Day) =>
  [
    d.report && "Report",
    d.trackers && quantity(d.trackers, "tracker"),
    d.practice && "Practice",
    d.minutes && d.minutes + " min of study",
    d.attempts && quantity(d.attempts, "assessment"),
  ]
    .filter(Boolean)
    .join(" · ");

function Pattern({ stats }: { stats: Progress }) {
  const [length, set] = useState<"7" | "30" | "90">("7");
  const n = Number(length);
  const periodData = useMemo(() => period(stats.days, stats.today, n), [stats, n]);
  const { rows, change, current, previous, active, attempts, reports, trackers, minutes } = periodData;
  const points = useMemo(() => rows.map(d => ({
    ...d, label: formatDate(d.date), priorLabel: formatDate(shiftDay(d.date, -n)),
  })), [rows, n]);
  const span = (offset: number) =>
    formatDate(shiftDay(stats.today, 1 - n + offset)) + " – " + formatDate(shiftDay(stats.today, offset));
  const readings = useMemo(
    () =>
      stats.days.map((d) => ({
        date: d.date,
        value: d.points,
        detail: d.points + " XP · " + dayLabel(d),
      })),
    [stats.days],
  );
  return (
    <div className="quest-pattern">
      <BentoCard className="quest-chart">
        <div className="rq-section-head">
          <h2>Daily activity</h2>
          <Segments label="Comparison period" value={length} onChange={set} options={lengthOptions} />
        </div>
        <div className="quest-compare" aria-live="polite">
          <strong>{count(current)} XP</strong>
          <span>
            {change === 0 ? "Unchanged" : (change > 0 ? "+" : "−") + count(Math.abs(change)) + " XP"} from the
            previous {n} days
          </span>
        </div>
        {current || previous ? (
          <LineTrend
            key={length}
            data={points}
            title="Experience points earned each day"
            tableDate={(row, key) => String(key === "previous" ? row.priorLabel : row.label)}
            domain={[0, Object.values(rewards).reduce((sum, xp) => sum + xp, 0)]}
            suffix=" XP"
            height={218}
            series={[
              { key: "points", name: span(0) },
              { key: "previous", name: span(-n) },
            ]}
            detail={(row) => (
              <span className="quest-detail">Compared with {String(row.priorLabel)}</span>
            )}
          />
        ) : (
          <div className="quest-empty">
            <p>No activity in these two periods.</p>
            <Link className="rq-text-link min-h-11" href="/reports/daily">
              Write a report
              <ArrowUpRight />
            </Link>
          </div>
        )}
        <dl className="quest-counts">
          <div>
            <dt>Active days</dt>
            <dd>
              {active} / {n}
            </dd>
          </div>
          <div>
            <dt>Reports</dt>
            <dd>{reports}</dd>
          </div>
          <div>
            <dt>Tracker logs</dt>
            <dd>{trackers}</dd>
          </div>
          <div>
            <dt>Study time</dt>
            <dd>{count(minutes)} min</dd>
          </div>
          {stats.learning && (
            <div>
              <dt>Assessments</dt>
              <dd>{attempts}</dd>
            </div>
          )}
        </dl>
      </BentoCard>
      <BentoCard className="quest-days">
        <div className="rq-section-head">
          <h2>Past 12 weeks</h2>
          <Link className="rq-text-link min-h-11" href="/calendar">
            Calendar
            <ArrowUpRight />
          </Link>
        </div>
        <CalendarTrend
          days={84}
          end={stats.today}
          readings={readings}
          title="Activity"
          labels={["0 XP", "5–10", "15–20", "25+"]}
          level={(n) => (n >= 25 ? 3 : n >= 15 ? 2 : n > 0 ? 1 : 0)}
        />
      </BentoCard>
    </div>
  );
}

function Badges({ stats: p }: { stats: Progress }) {
  const nearest = p.badges.filter((b) => !b.unlocked).sort((a, b) => b.earned / b.goal - a.earned / a.goal)[0];
  return (
    <section id="badges" aria-labelledby="quest-badges">
      <div className="rq-section-head">
        <h2 id="quest-badges">Badges</h2>
        <span>
          {p.unlocked} of {p.badges.length} earned
        </span>
      </div>
      <ul className="quest-badges">
        {p.badges.map((b) => {
          const Icon = icons[b.id] ?? Ribbon;
          return (
            <li key={b.id} data-earned={b.unlocked}>
              <Link href={b.href} prefetch={false}>
                <div className="quest-mark">
                  <Icon size={23} />
                </div>
                <div>
                  <h3>{b.title}</h3>
                  <p>{b.description}</p>
                </div>
                <div className="quest-requirement">
                  {b.unlocked ? (
                    <span>
                      <Check size={14} />
                      Earned
                    </span>
                  ) : (
                    <>
                      {b === nearest && b.earned > 0 && <em>Up next</em>}
                      <Meter value={b.earned} max={b.goal} label={b.title} height={4} />
                      <span>
                        {count(b.earned)} / {b.goal}
                        {b.unit === "min" && " min"}
                      </span>
                    </>
                  )}
                  <ArrowUpRight size={16} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function FirstSteps() {
  return (
    <BentoCard className="quest-first">
      <div>
        <h2>Start a streak</h2>
        <p>Save a report or log study time to earn your first points.</p>
      </div>
      <div>
        <Link className="rq-primary-link" href="/reports/daily">
          <NotebookPen size={16} />
          Write a report
        </Link>
        <Link className="rq-text-link min-h-11" href="/reports/education">
          <BookOpen />
          Log study time
        </Link>
      </div>
    </BentoCard>
  );
}

function Practice({ stats: p }: { stats: Progress }) {
  const items = [
    {
      href: "/calendar",
      title: "Daily reports",
      Icon: CheckBook,
      run: p.reports,
      total: quantity(p.reportCount, "report"),
    },
    {
      href: "/trackers",
      title: "Trackers",
      Icon: Timeline,
      run: p.tracking,
      total: quantity(p.entries, "log"),
    },
    {
      href: "/reports/education",
      title: "Study",
      Icon: BookOpen,
      run: p.studying,
      total: count(p.studyMinutes) + " min logged",
    },
  ];
  return (
    <section aria-labelledby="quest-streaks">
      <div className="rq-section-head">
        <h2 id="quest-streaks">Streaks by activity</h2>
        <Link href="/learn#analytics" className="rq-text-link min-h-11">
          View mastery <ArrowUpRight />
        </Link>
      </div>
      <ul className="quest-streaks">
        {items.map(({ href, title, Icon, run, total }) => (
          <li key={href}>
            <Link href={href}>
              <h3>
                <Icon size={18} />
                {title}
                <ArrowUpRight size={16} />
              </h3>
              <strong>{quantity(run.current, "day")}</strong>
              <span>
                Best {run.best} · {total}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ProgressPage() {
  const { account } = useConvexUser();
  const { progress: p, pending, retry } = useProgress(account?.id);
  return (
    <article className="quest">
      <header className="rq-section-head">
        <h1>Progress</h1>
        <PointsGuide />
      </header>
      {p === undefined ? (
        <div className="space-y-4" role="status">
          <span className="sr-only">Loading progress…</span>
          <Skeleton className="h-32" />
          <Skeleton className="h-72" />
        </div>
      ) : p === null ? (
        <BentoCard className="quest-note">
          <p role="alert">We couldn’t load your progress. Check your connection and try again.</p>
          <Button onClick={retry} disabled={pending}>
            {pending ? "Retrying…" : "Try again"}
          </Button>
        </BentoCard>
      ) : (
        <>
          {p.learning?.historyPending ? (
            <BentoCard className="quest-note">
              <p role="status">
                Earlier lessons are temporarily unavailable. Your streak, level and badges will return when your full history loads.
              </p>
              <Button onClick={retry} disabled={pending}>{pending ? "Checking…" : "Check again"}</Button>
            </BentoCard>
          ) : p.learning ? (
            <Standing stats={p} />
          ) : (
            <BentoCard className="quest-note">
              <p role="status">
                Showing Reports only. We couldn’t load your assessments. Try again to see your full streak, level and badges.
              </p>
              <Button onClick={retry} disabled={pending}>
                {pending ? "Retrying…" : "Try again"}
              </Button>
            </BentoCard>
          )}
          {p.days.length ? <Pattern stats={p} /> : <FirstSteps />}
          {p.learning && !p.learning.historyPending && <Badges stats={p} />}
          {p.learning && p.days.length > 0 && <Practice stats={p} />}
        </>
      )}
    </article>
  );
}
