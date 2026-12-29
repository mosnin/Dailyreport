"use client";

import { changedAnswers, changeAnswer, type CheckInDraft } from "@/lib/checkIn";
import { CheckInReview } from "@/components/trackers/CheckInReview";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { formatDateLabel } from "@/lib/utils";
import { useToday } from "@/hooks/useReportCalendar";
import { scoreEntry, trackerColor, hasTrackerData, trackerIssue } from "@/lib/trackers";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Picker } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { TrackerLogForm } from "@/components/trackers/TrackerLogForm";
import { Meter } from "@/components/charts/Meter";
import { ArrowUpRight, Check, ChevronRight, LayoutGrid } from "@/components/icons";

export default function LogTodayPage() {
  const { convexUserId: userId } = useConvexUser();
  const log = useMutation(api.trackers.logEntry);
  const [chosen, pick] = useState("");
  const [drafts, keep] = useState<Record<string, CheckInDraft | undefined>>({});
  const today = useToday();
  const [started, pin] = useState(today);
  const date = Object.values(drafts).some(Boolean) ? started : today;
  const due = useQuery(api.trackers.getDueToday, userId ? { userId, date } : "skip");
  const [saving, wait] = useState(false);
  const [failure, report] = useState("");
  if (!userId || !due) return <Skeleton className="w-full h-80" />;
  if (!due.length)
    return (
      <div className="rq-reflect max-w-2xl mx-auto">
        <PageHeader title="Log trackers" />
        <section className="rq-first-entry">
          <LayoutGrid size={24} />
          <h2>Choose something to track</h2>
          <p>Create a daily or weekly tracker to record your first entry.</p>
          <Link className="rq-text-link mt-3" href="/trackers">
            Create a tracker
            <ArrowUpRight />
          </Link>
        </section>
      </div>
    );
  const current = due.find((t) => t._id === chosen) ?? due.find((t) => !t.done) ?? due[0];
  const draft = drafts[current._id];
  const edits = draft?.edits;
  const changed = draft ? changedAnswers(draft.base, current, draft.edits) : [];
  const values = { ...current.values, ...edits };
  const issue = trackerIssue(current.fields, values);
  const live = scoreEntry(current.fields, values);
  const position = due.indexOf(current);
  const outstanding = due.filter((t) => !t.done || drafts[t._id]);
  const others = outstanding.filter((t) => t !== current);
  const next = others.find((t) => due.indexOf(t) > position) ?? others[0];
  const saved = current.done && !edits;
  const finished = outstanding.length === 0;
  function move(id: string) {
    pick(id);
    report("");
  }
  return (
    <div className="rq-reflect max-w-2xl mx-auto">
      <PageHeader
        title="Log trackers"
        action={
          <Link href="/trackers" className="rq-text-link min-h-11">
            Manage
            <ArrowUpRight />
          </Link>
        }
      />
      <div className="rq-log-summary">
        <span role="status">
          {due.length - outstanding.length} of {due.length} saved
        </span>
        <Meter label="Trackers saved" value={due.length - outstanding.length} max={due.length} height={5} />
      </div>
      {due.length > 1 && (
        <label className="rq-tracker-menu">
          Tracker
          <Picker value={current._id} disabled={saving} onChange={(e) => move(e.target.value)}>
            {due.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
                {drafts[t._id] ? " · Draft" : t.done ? " · Saved" : ""}
              </option>
            ))}
          </Picker>
        </label>
      )}
      <BentoCard>
        <Form
          key={current._id}
          onSubmit={async (e) => {
            e.preventDefault();
            if (saving || issue || saved || !draft || !edits || changed.length || !hasTrackerData(values))
              return;
            wait(true);
            report("");
            try {
              await log({
                userId,
                trackerId: current._id,
                date,
                values: edits,
                expected: draft.base,
                merge: true,
                period: true,
              });
              keep((map) => {
                const result = { ...map };
                delete result[current._id];
                return result;
              });
              toast.success(current.name + " saved.");
              move(next?._id ?? current._id);
            } catch {
              report("We couldn’t confirm the save. Your entries are still here. Check the tracker history or try again.");
            } finally {
              wait(false);
            }
          }}
        >
          <header className="flex items-center justify-between gap-3 mb-6">
            <TrackerMark name={current.name} color={current.color} size={40} />
            <div className="flex-1">
              <h2 aria-live="polite">{current.name}</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {date !== today ? formatDateLabel(date) : current.cadence === "weekly" ? "This week" : "Today"}
                {saved ? " · Saved" : edits ? " · Unsaved changes" : ""}
              </p>
            </div>
            {live !== null && !issue && (
              <div className="text-right">
                <strong className="rq-figure">{live}</strong>
                <p>{saved ? "Score" : "Estimate"}</p>
              </div>
            )}
          </header>
          {current.cadence === "weekly" && current.done && current.date !== date && (
            <p className="mb-4 text-sm text-muted-foreground">
              You’re editing the entry from {formatDateLabel(current.date)}.
            </p>
          )}
          <fieldset disabled={saving} className="min-w-0">
            <TrackerLogForm
              fields={current.fields}
              values={values}
              accent={trackerColor(current.color)}
              onChange={(k, v) => {
                report("");
                pin(date);
                pick(current._id);
                keep((map) => ({ ...map, [current._id]: changeAnswer(map[current._id], current, k, v) }));
              }}
            />
          </fieldset>
          {draft && changed.length > 0 && !saving && (
            <CheckInReview
              draft={draft}
              changed={changed}
              fields={current.fields}
              live={current}
              onResolve={(result) => {
                report("");
                keep((map) => ({ ...map, [current._id]: result }));
              }}
            />
          )}
          {!changed.length && (issue || failure) && (
            <p className="my-4 text-sm" role="alert">
              {issue || failure}
            </p>
          )}
          <div className="flex gap-3 items-center mt-7 flex-wrap">
            {position > 0 && (
              <Pressable
                className="rq-text-link min-h-11"
                disabled={saving}
                onClick={() => move(due[position - 1]._id)}
                type="button"
              >
                Back
              </Pressable>
            )}
            {next && !saved && (
              <Pressable
                className="rq-text-link min-h-11"
                disabled={saving}
                onClick={() => move(next._id)}
                type="button"
              >
                Skip
              </Pressable>
            )}
            {saved ? (
              next ? (
                <Button type="button" className="ml-auto" onClick={() => move(next._id)}>
                  Next tracker
                  <ChevronRight size={16} />
                </Button>
              ) : (
                <Link prefetch={false} href="/today" className="rq-primary-link ml-auto">
                  Back to Today
                </Link>
              )
            ) : (
              <Button
                className="ml-auto"
                type="submit"
                disabled={saving || changed.length > 0 || !edits || !!issue || !hasTrackerData(values)}
              >
                {saving ? "Saving…" : next ? "Save and next" : current.done ? "Update entry" : "Save entry"}
              </Button>
            )}
          </div>
        </Form>
      </BentoCard>
      {finished && (
        <div className="mt-6">
          <p className="flex items-center gap-2 text-sm" role="status">
            <Check size={17} />
            All trackers saved.
          </p>
        </div>
      )}
      <Link href={"/trackers/" + current._id} prefetch={false} className="rq-text-link mt-5 min-h-11">
        View tracker history
        <ArrowUpRight />
      </Link>
    </div>
  );
}
