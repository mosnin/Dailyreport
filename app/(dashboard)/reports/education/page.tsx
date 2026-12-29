"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, subDays } from "date-fns";
import { Confirm } from "@/components/ui/confirm";
import { WaitingForSave, StudyReceipt } from "@/components/ui/save-feedback";
import {
  type StudyDraft,
  studyKey,
  saveStudy,
  readStudy,
  reserveStudy,
  forgetStudy,
  finishStudy,
} from "@/lib/study-draft";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { formatDateLabel } from "@/lib/utils";
import { useToday } from "@/hooks/useReportCalendar";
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
import { ArrowUpRight, BookOpen, Clock, Library, Search, Trash2, X } from "@/components/icons";
import { ReadingText } from "@/components/university/app/Notebook";

type Session = Doc<"educationLogs">;

function duration(mins: number) {
  if (mins < 60) return mins + "m";
  const rest = mins % 60;
  return Math.floor(mins / 60) + "h" + (rest ? " " + rest + "m" : "");
}

function EntryForm({
  owner,
  busy,
  goals,
  growth,
  initial,
  onSaved,
}: {
  owner: Id<"users">;
  goals?: GoalOption[];
  growth: Doc<"growthItems">[];
  initial?: Doc<"growthItems">;
  busy: boolean;
  onSaved: () => void;
}) {
  const today = useToday();
  const log = useMutation(api.education.log);
  const key = studyKey(owner, initial?._id || "", "study-log");
  const empty = {
    skill: initial?.title ?? "",
    practice: initial?._id ?? "",
    goal: initial?.linkedGoalId ?? "",
  };
  const [restored] = useState(() => readStudy(key));
  const [draft, setDraft] = useState<StudyDraft>(restored ?? empty);
  const [feedback, report] = useState(restored ? "Draft restored in this tab." : "");
  const [error, warn] = useState("");
  const [receipt, confirm] = useState("");
  const [pending, wait] = useState(false);
  const writing = useRef(false);
  const { skill = "", goal = "", practice = "", mastery = "" } = draft;
  const selected = growth.find((p) => p._id === practice);

  function update(patch: StudyDraft) {
    const next = { ...draft, ...patch };
    confirm("");
    warn("");
    setDraft(next);
    report(saveStudy(key, next) ? "Draft in this tab." : "This browser couldn’t keep a draft. Save before closing this tab.");
  }
  function clear(submitted?: StudyDraft) {
    if (submitted) finishStudy(key, submitted);
    else forgetStudy(key);
    setDraft(empty);
    report("");
    warn("");
  }
  function link(id: string) {
    const next = growth.find((g) => g._id === id);
    update({
      practice: id,
      skill: !skill || skill === selected?.title ? (next?.title ?? "") : skill,
      goal: !goal || goal === selected?.linkedGoalId ? (next?.linkedGoalId ?? "") : goal,
    });
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writing.current || busy) return;
    if (!skill.trim()) return warn("Enter a subject or skill.");
    const linkedGoalId = goals?.find((g) => g._id === goal)?._id;
    if ((practice && !selected) || (goal && !linkedGoalId))
      return warn("A linked practice or goal is unavailable. Choose another or remove the link.");
    const intent = reserveStudy(draft, today);
    writing.current = true;
    wait(true);
    warn("");
    setDraft(intent);
    if (!saveStudy(key, intent)) report("This browser couldn’t keep a draft. Save before closing this tab.");
    try {
      const id = await log({
        userId: owner,
        saveId: intent.saveId,
        date: intent.saveDate,
        skill: skill.trim(),
        minutes: Number(draft.minutes),
        linkedGrowthId: selected?._id,
        linkedGoalId,
        whatLearned: draft.what?.trim() || undefined,
        mastery: mastery ? Number(mastery) : undefined,
        notes: draft.notes?.trim() || undefined,
      });
      clear(intent);
      confirm(id);
      onSaved();
    } catch {
      warn("We couldn’t confirm the save. Check your study log or retry with the same details.");
    } finally {
      writing.current = false;
      wait(false);
    }
  }
  return (
    <Form className="rq-entry" onSubmit={submit}>
      <fieldset className="grid gap-4 min-w-0" disabled={busy || pending}>
        <h2 className="rq-h2">Log a study session</h2>
        {(growth.length > 0 || practice) && (
          <label>
            Practice
            <Picker value={practice} onChange={(e) => link(e.target.value)}>
              <option value="">No link</option>
              {practice && !selected && <option value={practice}>Previous practice</option>}
              {growth.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.title}
                </option>
              ))}
            </Picker>
          </label>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
          <label>
            Subject or skill
            <Input
              name="skill"
              value={skill}
              onChange={(e) => update({ skill: e.target.value })}
              required
              maxLength={160}
              placeholder="Spanish"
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
              value={draft.minutes ?? ""}
              onChange={(e) => update({ minutes: e.target.value })}
            />
          </label>
        </div>
        <label>
          What did you learn?
          <Textarea
            name="what"
            maxLength={6000}
            rows={3}
            placeholder="Explain one idea in your own words, or note a question to revisit."
            value={draft.what ?? ""}
            onChange={(e) => update({ what: e.target.value })}
          />
        </label>
        <GoalPicker selected={goal} options={goals} change={(goal) => update({ goal })} />
        <details>
          <DisclosureTitle className="cursor-pointer text-sm min-h-11 py-3">
            Source and self-assessment
          </DisclosureTitle>
          <label className="mt-3">
            Notes or source
            <Textarea
              name="notes"
              rows={2}
              maxLength={2000}
              value={draft.notes ?? ""}
              onChange={(e) => update({ notes: e.target.value })}
            />
          </label>
          <div className="mt-3 flex items-center justify-between gap-2">
            <label htmlFor="self-rating">How well could you explain it?</label>
            {mastery !== "" && (
              <Pressable type="button" onClick={() => update({ mastery: "" })} className="text-xs min-h-11">
                Clear {mastery}%
              </Pressable>
            )}
          </div>
          <Input
            id="self-rating"
            type="range"
            min={0}
            max={100}
            step={5}
            aria-valuetext={mastery ? mastery + "%" : "Not rated"}
            value={mastery || "0"}
            onChange={(e) => update({ mastery: e.target.value })}
            className="w-full min-h-11 cursor-pointer"
          />
        </details>
        {error && (
          <p role="alert" className="text-sm">
            {error}
          </p>
        )}
        {receipt && <StudyReceipt id={receipt} label="Session saved" />}
        {pending ? (
          <WaitingForSave />
        ) : (
          feedback && (
            <small role="status" className="text-muted-foreground">
              {feedback}
            </small>
          )
        )}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {feedback && (
            <Confirm
              title="Discard this draft?"
              detail="This clears the form in this tab. Saved sessions stay in your log."
              action="Discard draft"
              onConfirm={() => clear()}
              className="rq-text-link min-h-11"
            >
              Discard draft
            </Confirm>
          )}
          <Button aria-busy={pending} disabled={pending || busy || (!!goal && !goals)} type="submit">
            {pending ? "Saving…" : "Save session"}
          </Button>
        </div>
      </fieldset>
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
        <Link className="rq-text-link min-h-11" href="/reports/education" replace scroll={false}>
          Close details <X />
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
  const remove = useMutation(api.education.remove);
  const [busy, setBusy] = useState(false);
  const [deleting, confirm] = useState<Session | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const [expanded, showAll] = useState(false);
  const today = useToday();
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
          {!convexUserId || (practice && !growth) ? (
            <Skeleton className="w-full h-44" />
          ) : (
            <EntryForm
              key={JSON.stringify([convexUserId, practice])}
              owner={convexUserId}
              initial={chosen}
              goals={goals}
              growth={growth ?? []}
              onSaved={() => {
                setLimit(8);
                setQuery("");
              }}
              busy={busy}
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
                    <p>Log a session here or save a timed note in Applied IQ.</p>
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
            <h2 className="rq-h2">Time by subject · All time</h2>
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
            This removes {duration(deleting?.minutes || 0)} and the notes from your {deleting?.skill} session
            {deleting && " on " + formatDateLabel(deleting.date)} from the study log.
            {deleting?.topicId && " The note also disappears from Applied IQ. Assessments stay in your history."} This can’t be undone.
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
