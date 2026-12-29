"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, subDays } from "date-fns";
import type { Doc } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { formatDateLabel, todayString } from "@/lib/utils";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { AreaTrend } from "@/components/charts/Charts";
import { GoalPicker, GoalLink, useGoalLinks } from "@/components/goals/GoalLinks";
import type { GoalOption } from "@/lib/practice";
import { Input, Textarea, Form, Picker } from "@/components/ui/fields";
import { Button, Pressable } from "@/components/ui/button";
import { Dialog, DialogTitle, DialogContent, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight, BookOpen, Clock, Library, Search, Trash2 } from "@/components/icons";
import { ReadingText } from "@/components/university/app/Notebook";

type Session = Doc<"educationLogs">;

function duration(mins: number) {
  if (mins < 60) return mins + "m";
  const rest = mins % 60;
  return Math.floor(mins / 60) + "h" + (rest ? " " + rest + "m" : "");
}

function EntryForm({
  onSave,
  busy,
  goals,
  growth,
  initial,
}: {
  goals?: GoalOption[];
  growth: Doc<"growthItems">[];
  initial?: Doc<"growthItems">;
  onSave: (data: FormData) => Promise<boolean>;
  busy: boolean;
}) {
  const [rating, setRating] = useState("");
  const [goal, choose] = useState<string>(initial?.linkedGoalId ?? "");
  const [practice, setPractice] = useState<string>(initial?._id ?? "");
  const [skill, subject] = useState(initial?.title ?? "");
  const selected = growth.find((p) => p._id === practice);
  function link(id: string) {
    const next = growth.find((g) => g._id === id);
    setPractice(id);
    if (!skill || skill === selected?.title) subject(next?.title ?? "");
    if (!goal || goal === selected?.linkedGoalId) choose(next?.linkedGoalId ?? "");
  }
  return (
    <Form
      className="rq-entry grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (await onSave(new FormData(form))) {
          form.reset();
          subject(initial?.title ?? "");
          choose(initial?.linkedGoalId ?? "");
          setPractice(initial?._id ?? "");
          setRating("");
        }
      }}
    >
      <h2 className="rq-h2">Log a study session</h2>
      {!!growth.length && (
        <label>
          Practice
          <Picker value={practice} onChange={(e) => link(e.target.value)}>
            <option value="">No link</option>
            {growth.map((g) => (
              <option key={g._id} value={g._id}>
                {g.title}
              </option>
            ))}
          </Picker>
        </label>
      )}
      <Input type="hidden" name="practice" value={practice} />
      <Input type="hidden" name="goal" value={goal} />
      <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
        <label>
          Subject or skill
          <Input
            name="skill"
            value={skill}
            onChange={(e) => subject(e.target.value)}
            required
            maxLength={160}
            placeholder="e.g. Spanish"
          />
        </label>
        <label>
          Minutes
          <Input
            name="minutes"
            type="number"
            inputMode="numeric"
            step={1}
            min={1}
            max={1440}
            required
            placeholder="30"
          />
        </label>
      </div>
      <label>
        What did you learn?
        <Textarea
          name="what"
          maxLength={6000}
          rows={3}
          placeholder="Write a short explanation or a question to revisit."
        />
      </label>
      <GoalPicker selected={goal} options={goals} change={choose} />
      <details>
        <DisclosureTitle className="cursor-pointer text-sm min-h-11 py-3">Source and self-assessment</DisclosureTitle>
        <label className="mt-3">
          Notes or source
          <Textarea name="notes" rows={2} maxLength={2000} />
        </label>
        <div className="mt-3 flex items-center justify-between gap-2">
          <label htmlFor="self-rating">How well do you know this?</label>
          {rating !== "" && (
            <Pressable onClick={() => setRating("")} type="button" className="text-xs">
              Clear {rating}%
            </Pressable>
          )}
        </div>
        <Input
          id="self-rating"
          type="range"
          min={0}
          max={100}
          step={5}
          value={rating || "0"}
          onChange={(e) => setRating(e.target.value)}
          className="w-full"
        />
        <Input type="hidden" name="mastery" value={rating} />
      </details>
      <Button disabled={busy} type="submit" className="justify-self-end">
        {busy ? "Saving…" : "Save session"}
      </Button>
    </Form>
  );
}

function SelectedSession() {
  const entry = useSearchParams().get("entry");
  const { convexUserId } = useConvexUser();
  const goals = useGoalLinks(convexUserId);
  const session = useQuery(
    api.education.session,
    entry && convexUserId ? { entry, userId: convexUserId } : "skip",
  );
  if (!entry) return null;
  if (session === undefined) return <Skeleton className="h-40" />;
  return (
    <BentoCard>
      <div className="rq-section-head">
        <h2 className="rq-h2 break-words min-w-0">{session?.skill || "Study session"}</h2>
        <Link className="rq-text-link min-h-10" href="/reports/education" replace>
          View study log
        </Link>
      </div>
      {session ? (
        <article className="rq-study-entry">
          <p className="text-sm text-muted-foreground">
            {formatDateLabel(session.date)} · {duration(session.minutes)}
            {session.mastery != null && " · Self-assessment " + session.mastery + "%"}
          </p>
          <GoalLink options={goals} id={session.linkedGoalId} />
          {session.linkedGrowthId && (
            <Link href="/growth" className="rq-text-link min-h-11 ml-2">
              Practice
              <ArrowUpRight />
            </Link>
          )}
          {session.whatLearned && <ReadingText text={session.whatLearned} />}
          {session.notes && (
            <div className="mt-3 text-sm text-muted-foreground">
              <ReadingText text={session.notes} />
            </div>
          )}
          {session.topicId && (
            <Link
              href={"/learn?topic=" + encodeURIComponent(session.topicId) + "#pages"}
              className="rq-text-link mt-3 min-h-10"
            >
              Open learning page
              <ArrowUpRight />
            </Link>
          )}
        </article>
      ) : (
        <p role="status">This session isn’t available in your study log.</p>
      )}
    </BentoCard>
  );
}

function StudyLog() {
  const practice = useSearchParams().get("practice");
  const { convexUserId } = useConvexUser();
  const args = convexUserId ? { userId: convexUserId } : null;
  const sessions = useQuery(api.education.getRecent, args ? { ...args, days: 365 } : "skip");
  const growth = useQuery(api.growth.list, args || "skip");
  const goals = useGoalLinks(convexUserId);
  const chosen = growth?.find((g) => g._id === practice);
  const summary = useQuery(api.education.getSkillSummary, args || "skip");
  const log = useMutation(api.education.log);
  const remove = useMutation(api.education.remove);
  const [busy, setBusy] = useState(false);
  const [deleting, confirm] = useState<Session | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const [expanded, showAll] = useState(false);
  const today = todayString();
  const { trend, filtered, minutes, days } = useMemo(() => {
    const first = format(subDays(new Date(today + "T12:00:00"), 29), "yyyy-MM-dd");
    const totals = new Map<string, number>();
    const term = query.toLocaleLowerCase().trim();
    const filtered: Session[] = [];
    for (const item of sessions || []) {
      if (item.date >= first && item.date <= today)
        totals.set(item.date, (totals.get(item.date) ?? 0) + item.minutes);
      if ([item.skill, item.notes, item.whatLearned].join(" ").toLocaleLowerCase().includes(term))
        filtered.push(item);
    }
    filtered.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    const trend = Array.from({ length: 30 }, (_, i) => {
      const date = format(subDays(new Date(today + "T12:00:00"), 29 - i), "yyyy-MM-dd");
      return { date, minutes: totals.get(date) || 0 };
    });
    return { trend, filtered, days: totals.size, minutes: trend.reduce((sum, day) => sum + day.minutes, 0) };
  }, [sessions, query, today]);

  async function save(form: FormData) {
    if (!convexUserId || busy) return false;
    const field = (key: string) => String(form.get(key) || "").trim();
    if (!field("skill")) {
      toast.error("Add a subject or skill to save your session.");
      return false;
    }
    setBusy(true);
    try {
      await log({
        userId: convexUserId,
        date: today,
        skill: field("skill"),
        minutes: Number(field("minutes")),
        linkedGrowthId: growth?.find((g) => g._id === field("practice"))?._id,
        linkedGoalId: goals?.find((g) => g._id === field("goal"))?._id,
        whatLearned: field("what") || undefined,
        mastery: field("mastery") ? Number(field("mastery")) : undefined,
        notes: field("notes") || undefined,
      });
      setQuery("");
      setLimit(8);
      toast.success("Session saved.");
      return true;
    } catch {
      toast.error("Couldn’t save the session. Your text is still here.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function removeEntry() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await remove({ id: deleting._id });
      confirm(null);
      toast.success("Session removed.");
    } catch {
      toast.error("Couldn’t remove the session. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rq-study flex flex-col gap-5">
      <PageHeader
        title="Study log"
        action={
          <Link className="rq-text-link min-h-11" href="/learn">
            <Library />
            Curricula
            <ArrowUpRight />
          </Link>
        }
      />
      <Suspense>
        <SelectedSession />
      </Suspense>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <BentoCard>
          {practice && !growth ? (
            <Skeleton className="w-full h-44" />
          ) : (
            <EntryForm
              key={practice ?? "new"}
              initial={chosen}
              goals={goals}
              growth={growth ?? []}
              onSave={save}
              busy={busy || !convexUserId}
            />
          )}
        </BentoCard>
        <BentoCard>
          <div className="flex flex-col h-full">
            <h2 className="rq-h2 mb-4">Last 30 days</h2>
            {!sessions ? (
              <Skeleton className="h-40" />
            ) : (
              <>
                <div className="flex gap-6 items-end mb-4">
                  <div>
                    <strong className="rq-figure">{duration(minutes)}</strong>
                    <p>Study time</p>
                  </div>
                  <div>
                    <strong className="rq-figure">{days}</strong>
                    <p>{days === 1 ? "Day" : "Days"} studied</p>
                  </div>
                  <div>
                    <strong className="rq-figure">{duration(trend[29].minutes)}</strong>
                    <p>Today</p>
                  </div>
                </div>
                {minutes > 0 ? (
                  <AreaTrend
                    data={trend}
                    dataKey="minutes"
                    name="Study time"
                    suffix="m"
                    title="Study minutes per day"
                    height={192}
                    domain={[0, Math.max(10, ...trend.map((t) => t.minutes))]}
                  />
                ) : (
                  <div className="rq-quiet-pane">
                    <BookOpen size={26} />
                    <p>Notes you add in Applied IQ count toward your study time here.</p>
                    <Link className="rq-text-link min-h-11" href="/learn">
                      Open Applied IQ
                      <ArrowUpRight />
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </BentoCard>
      </div>
      {!!sessions?.length && (
        <BentoCard>
          <div className="rq-section-head">
            <h2 className="rq-h2">Sessions and notes</h2>
            <label className="rq-find">
              <Search />
              <Input
                type="search"
                aria-label="Search sessions from the last year"
                placeholder="Search the past year"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(8);
                }}
              />
            </label>
          </div>
          {filtered.slice(0, limit).map((item) => (
            <article className="rq-study-entry" key={item._id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {item.topicId ? (
                    <Link
                      href={"/learn?topic=" + encodeURIComponent(item.topicId) + "#pages"}
                      className="rq-text-link min-h-11"
                    >
                      {item.skill}
                      <ArrowUpRight />
                    </Link>
                  ) : (
                    <strong>{item.skill}</strong>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                    {item.date === today ? "Today" : formatDateLabel(item.date)}
                    <Clock size={14} />
                    {duration(item.minutes)}
                    {item.mastery != null && <span>· Self-assessment {item.mastery}%</span>}
                    {item.linkedGrowthId && growth?.some((g) => g._id === item.linkedGrowthId) && (
                      <Link className="rq-text-link min-h-11" href="/growth">
                        Practice
                        <ArrowUpRight />
                      </Link>
                    )}
                    <GoalLink options={goals} id={item.linkedGoalId} />
                  </div>
                </div>
                <Pressable
                  className="rq-icon"
                  title="Remove session"
                  aria-label={"Remove session for " + item.skill}
                  onClick={() => confirm(item)}
                >
                  <Trash2 />
                </Pressable>
              </div>
              {item.whatLearned && <ReadingText text={item.whatLearned} />}
              {item.notes && (
                <div className="mt-2 text-xs text-muted-foreground">
                  <ReadingText text={item.notes} />
                </div>
              )}
            </article>
          ))}
          {!filtered.length && <p className="mt-5 text-muted-foreground">No sessions match your search.</p>}
          {filtered.length > limit && (
            <Button variant="secondary" onClick={() => setLimit(limit + 12)}>
              Show older sessions
            </Button>
          )}
        </BentoCard>
      )}
      {!!summary?.length && (
        <BentoCard>
          <div className="rq-section-head">
            <h2 className="rq-h2">Time by subject</h2>
            {summary.length > 6 && (
              <Pressable className="rq-text-link min-h-11" onClick={() => showAll(!expanded)}>
                {expanded ? "Show less" : "All subjects"}
              </Pressable>
            )}
          </div>
          {summary.slice(0, expanded ? summary.length : 6).map((row) => (
            <div className="rq-subject" key={row.skill}>
              <span className="min-w-0 flex-1">{row.skill}</span>
              <small>
                {row.sessions} {row.sessions === 1 ? "session" : "sessions"}
              </small>
              <strong>{duration(row.totalMinutes)}</strong>
              {row.rated && (
                <ScoreRing value={row.mastery} size={42} stroke={3} label="Best self-assessment">
                  <span className="text-xs">{row.mastery}</span>
                </ScoreRing>
              )}
            </div>
          ))}
        </BentoCard>
      )}
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) confirm(null);
        }}
      >
        <DialogContent>
          <DialogTitle className="rq-h2">Remove this study session?</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            This deletes {duration(deleting?.minutes || 0)} of study time and any notes for {deleting?.skill}
            {deleting?.topicId ? " from the study log and Applied IQ" : ""}. This can’t be undone.
          </DialogDescription>
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" disabled={busy} onClick={() => confirm(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={removeEntry}>
              {busy ? "Removing…" : "Remove session"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function StudyLogPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <StudyLog />
    </Suspense>
  );
}
