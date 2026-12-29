"use client";

import { changedAnswers, changeAnswer, type CheckInDraft } from "@/lib/checkIn";
import { WaitingForSave } from "@/components/ui/save-feedback";
import { TrackerHistory } from "@/components/trackers/TrackerHistory";
import { CheckInReview } from "@/components/trackers/CheckInReview";
import { Meter } from "@/components/charts/Meter";

import { Confirm } from "@/components/ui/confirm";
import { Pressable, Button } from "@/components/ui/button";
import { CircleCheck } from "@/components/icons";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { PageHeader } from "@/components/bento/PageHeader";
import { AreaTrend } from "@/components/charts/Charts";
import { TrackerLogForm } from "@/components/trackers/TrackerLogForm";
import { TrackerCreator } from "@/components/trackers/TrackerCreator";
import {
  trackerColor,
  scoreWindow,
  contributions,
  scoreEntry,
  hasTrackerData,
  trackerIssue,
  type TrackerDraft,
} from "@/lib/trackers";
import { useToday } from "@/hooks/useReportCalendar";
import { toast } from "@/components/ui/notifications";
import { Flame } from "@/components/icons";
import Link from "next/link";

export default function TrackerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const trackerId = params.id as Id<"trackers">;
  const { convexUserId } = useConvexUser();

  // Only use an ID from the signed-in account in record queries. A stale
  // bookmark should resolve to the same state as any other unavailable ID.
  const trackers = useQuery(
    api.trackers.list,
    convexUserId ? { userId: convexUserId, includeArchived: true } : "skip",
  );
  const tracker = trackers?.find((t) => t._id === trackerId);
  const today = useToday();
  const [started, pin] = useState(today);
  const [editingEntry, setEntry] = useState<CheckInDraft>();
  const date = editingEntry ? started : today;
  const todayEntry = useQuery(
    api.trackers.getEntry,
    tracker ? { trackerId, date, period: true } : "skip",
  );
  const entries = useQuery(api.trackers.getEntries, tracker ? { trackerId, days: 90 } : "skip");
  const logEntry = useMutation(api.trackers.logEntry);
  const removeTracker = useMutation(api.trackers.remove);
  const updateTracker = useMutation(api.trackers.update);

  const overview = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  const edits = editingEntry?.edits;
  const values = useMemo(() => ({ ...todayEntry?.values, ...edits }), [todayEntry, edits]);
  const [outcome, setOutcome] = useState<"saved" | "unconfirmed">();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const breakdown = useMemo(() => (tracker ? contributions(tracker.fields, values) : []), [tracker, values]);

  if (trackers && !tracker) {
    return (
      <section className="rq-quiet-pane" role="status">
        <h1 className="rq-h2">Tracker unavailable</h1>
        <Link className="rq-text-link" href="/trackers">
          Back to trackers
        </Link>
      </section>
    );
  }
  if (!tracker || todayEntry === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  const color = trackerColor(tracker.color);
  const rows = entries ?? [];
  const measured = rows.filter((row) => row.scored !== false);
  const summary = overview?.trackers.find((t) => t._id === trackerId);
  const score = !summary || summary.needsData ? null : summary.score;
  const streak = summary?.streak ?? 0;
  const liveScore = scoreEntry(tracker.fields, values);
  const issue = trackerIssue(tracker.fields, values);
  const live = {
    date: todayEntry?.date ?? date,
    trackerUpdatedAt: tracker.updatedAt,
    values: todayEntry?.values ?? {},
  };
  const changed = editingEntry ? changedAnswers(editingEntry.base, live, editingEntry.edits) : [];
  const canSave = hasTrackerData(values) && !issue && !!edits && !changed.length && !tracker.archived;
  const chartData = measured.map((e) => ({
    date: e.date,
    label: new Date(e.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    score: e.score,
  }));

  const nowMs = Date.parse((overview?.asOf ?? today) + "T12:00:00Z");
  const since = (days: number) => new Date(nowMs - (days - 1) * 86400000).toISOString().slice(0, 10);
  const average = (entries: typeof rows) =>
    entries.length ? entries.reduce((sum, row) => sum + row.score, 0) / entries.length : null;
  const month = measured.filter((e) => e.date >= since(30));
  const mean = average(month);
  const avg30 = mean === null ? null : Math.round(mean);
  const logged30 = rows.filter((e) => e.date >= since(30)).length;
  const consistency = tracker.cadence === "weekly" ? null : Math.min(100, Math.round((logged30 / 30) * 100));
  const best = measured.reduce<(typeof rows)[number] | null>(
    (m, e) => (!m || e.score > m.score ? e : m),
    null,
  );
  const avg7 = average(measured.filter((e) => e.date >= since(7)));
  const avgPrev7 = average(measured.filter((e) => e.date >= since(14) && e.date < since(7)));
  const momentum = avg7 != null && avgPrev7 != null ? Math.round(avg7 - avgPrev7) : null;
  const scored = breakdown.length > 0;
  const periodLabel = scoreWindow(tracker.cadence);
  const samples = summary?.samples;
  const history = (
    <TrackerHistory
      key={trackerId}
      trackerId={trackerId}
      fields={tracker.fields}
      today={overview?.asOf ?? today}
    />
  );
  const draft: TrackerDraft = {
    name: tracker.name,
    color: tracker.color,
    description: tracker.description,
    cadence: tracker.cadence,
    fields: tracker.fields,
  };

  async function archive(archived: boolean, updatedAt: number) {
    await updateTracker({ trackerId, archived, expectedUpdatedAt: updatedAt });
    setEditing(false);
    toast.success(archived ? "Tracker archived." : "Tracker restored.");
  }
  async function save() {
    if (!convexUserId || !canSave || saving || !editingEntry) return;
    setSaving(true);
    setOutcome(undefined);
    try {
      await logEntry({
        userId: convexUserId,
        trackerId,
        date,
        values: editingEntry.edits,
        expected: editingEntry.base,
        merge: true,
        period: true,
      });
      setEntry((current) => (current === editingEntry ? undefined : current));
      setOutcome("saved");
    } catch {
      setOutcome("unconfirmed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rq-tracker-view space-y-4 pb-6">
      <PageHeader
        eyebrow={tracker.cadence === "weekly" ? "Weekly tracker" : "Daily tracker"}
        title={tracker.name}
        subtitle={tracker.description}
        action={
          <div className="flex items-center gap-3">
            {!tracker.archived && (
              <Pressable
                onClick={() => setEditing((v) => !v)}
                className="rq-text-link min-h-11 min-w-11 justify-center"
              >
                {editing ? "Close" : "Edit"}
              </Pressable>
            )}
            <Link prefetch={false} href="/trackers" className="rq-text-link min-h-11">
              Trackers
            </Link>
          </div>
        }
      />

      {tracker.archived && (
        <BentoCard>
          <h2 className="font-semibold">Archived</h2>
          <p className="text-sm mt-2 text-muted-foreground">
            Entries are still here. Restore this tracker to resume check-ins.
          </p>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <Button
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await archive(false, tracker.updatedAt);
                } catch {
                  toast.error("Couldn’t restore this tracker. Refresh and try again.");
                } finally {
                  setSaving(false);
                }
              }}
            >
              Restore tracker
            </Button>
            <Confirm
              title={"Delete " + tracker.name + "?"}
              detail="This permanently deletes the tracker and every entry. Keep it archived to preserve its history."
              action="Delete permanently"
              disabled={saving}
              className="rq-text-link min-h-11"
              onConfirm={async () => {
                await removeTracker({ trackerId, expectedUpdatedAt: tracker.updatedAt });
                router.replace("/trackers");
              }}
            >
              Delete tracker
            </Confirm>
          </div>
        </BentoCard>
      )}
      {editing && !tracker.archived && convexUserId && (
        <BentoCard delay={0.02}>
          <h2 className="font-semibold mb-1">Edit tracker</h2>
          <p className="text-sm text-muted-foreground mb-3">
            Edit the fields, weights and targets, or ask AI to suggest changes.
          </p>
          <TrackerCreator
            userId={convexUserId}
            mode="edit"
            trackerId={trackerId}
            initial={draft}
            updatedAt={tracker.updatedAt}
            showTemplates={false}
            onSaved={() => setEditing(false)}
          />
          <Confirm
            title={"Archive " + tracker.name + "?"}
            detail="This removes the tracker from check-ins and current scores. You can still view its history or restore it in Trackers."
            action="Archive"
            className="rq-text-link min-h-11 mt-4"
            disabled={saving}
            onConfirm={() => archive(true, tracker.updatedAt)}
          >
            Archive tracker
          </Confirm>
        </BentoCard>
      )}

      {tracker.archived ? (
        history
      ) : (
        <div className="rq-tracker-focus">
          <BentoCard className="rq-tracker-mean">
            {scored && score !== null ? (
              <ScoreRing value={score} size={80} stroke={6} label={periodLabel}>
                <span className="text-xl font-semibold numeral">{score}</span>
              </ScoreRing>
            ) : (
              <TrackerMark name={tracker.name} color={tracker.color} size={48} />
            )}
            <div>
              <h2 className="font-semibold">{scored ? periodLabel : "Last 30 days"}</h2>
              <p className="text-sm text-muted-foreground">
                {!scored
                  ? logged30 + (logged30 === 1 ? " check-in" : " check-ins")
                  : !samples
                    ? "No scores yet"
                    : samples + (samples === 1 ? " scored entry" : " scored entries")}
              </p>
              {streak > 1 && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <Flame className="h-3.5 w-3.5" style={{ color }} />
                  {streak}-{tracker.cadence === "weekly" ? "week" : "day"} streak
                </p>
              )}
            </div>
          </BentoCard>

          {/* Log form */}
          <BentoCard className="rq-log-box" delay={0.05}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Log {date !== today ? date : tracker.cadence === "weekly" ? "this week" : "today"}</h2>
              {liveScore != null && (
                <span className="text-sm numeral text-muted-foreground">
                  {edits ? "Estimate" : "Score"}{" "}
                  <span className="font-semibold text-foreground">{liveScore}</span>
                </span>
              )}
            </div>
            {tracker.cadence === "weekly" && todayEntry && todayEntry.date !== date && (
              <p className="text-sm text-muted-foreground mb-4">You’re editing the entry from {todayEntry.date}.</p>
            )}
            <fieldset className="min-w-0" disabled={saving || tracker.archived}>
              <TrackerLogForm
                fields={tracker.fields}
                values={values}
                onChange={(k, v) => {
                  setOutcome(undefined);
                  pin(date);
                  setEntry((p) => changeAnswer(p, live, k, v));
                }}
                accent={color}
              />
            </fieldset>
            {editingEntry && !saving && changed.length > 0 && (
              <CheckInReview
                draft={editingEntry}
                changed={changed}
                fields={tracker.fields}
                live={live}
                onResolve={(draft) => {
                  setOutcome(undefined);
                  setEntry(draft);
                }}
              />
            )}
            {issue && (
              <p className="text-sm mt-3" role="alert">
                {issue}
              </p>
            )}
            {saving && <WaitingForSave />}
            {outcome === "unconfirmed" && !changed.length && (
              <p role="alert" className="mt-3 text-sm">
                We couldn’t confirm the save. Check the latest entry before trying again. Your edits are still
                here.
              </p>
            )}
            <Pressable
              onClick={save}
              aria-busy={saving}
              disabled={saving || !canSave}
              className="mt-5 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving ? "Saving…" : todayEntry ? "Update entry" : "Save entry"}
            </Pressable>
            <div role="status" className="rq-receipt">
              {outcome === "saved" && !edits && (
                <>
                  <CircleCheck size={16} />
                  Entry saved
                </>
              )}
            </div>
          </BentoCard>

          {/* Score breakdown - legible scoring */}
          <BentoCard className="flex flex-col gap-3" delay={0.08}>
            <h2 className="font-semibold">{scored ? "Score breakdown" : "Notes"}</h2>
            {breakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Each check-in goes into your history without a score.
              </p>
            ) : (
              <div className="space-y-4">
                {breakdown.map((b) => (
                  <div key={b.key}>
                    <div className="flex items-center gap-2 justify-between text-xs mb-1">
                      <span className="text-muted-foreground">{b.label}</span>
                      <span className="numeral shrink-0">
                        {b.score === null ? "—" : Math.round(b.score)}{" "}
                        <span className="text-muted-foreground">· {b.weightPct}% weight</span>
                      </span>
                    </div>
                    <Meter value={b.score} label={b.label} />
                  </div>
                ))}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Weights show each field’s share of a full entry. Blank fields don’t count.
                </p>
              </div>
            )}
          </BentoCard>
        </div>
      )}
      {scored && (!tracker.archived || chartData.length >= 2) && (
        <>
          {/* Trend */}
          <BentoCard delay={0.1}>
            <h2 className="font-semibold mb-3">Score over 90 days</h2>
            {chartData.length >= 2 ? (
              <AreaTrend
                data={chartData}
                dataKey="score"
                name="Score"
                color={color}
                height={220}
                domain={[0, 100]}
              />
            ) : (
              <div className="grid min-h-20 place-items-center text-sm text-muted-foreground">
                {chartData.length === 1
                  ? "Log another scored entry on a different date to see a trend."
                  : "Save two scored entries to see the trend."}
              </div>
            )}
          </BentoCard>

          {/* Analytics */}
          <div>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Analytics
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <BentoCard delay={0.02}>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">30-day average</p>
                <p className="mt-1 text-2xl font-bold numeral">{avg30 ?? "-"}</p>
                <p className="text-xs text-muted-foreground">
                  {month.length ? month.length + (month.length === 1 ? " scored entry" : " scored entries") : "No recent scores"}
                </p>
              </BentoCard>
              <BentoCard delay={0.04}>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">7-day change</p>
                <p
                  className="mt-1 text-2xl font-bold numeral"
                  style={{
                    color:
                      momentum != null && momentum !== 0
                        ? momentum > 0
                          ? "var(--primary)"
                          : "var(--muted-foreground)"
                        : undefined,
                  }}
                >
                  {momentum == null ? "-" : `${momentum > 0 ? "+" : ""}${momentum}`}
                </p>
                <p className="text-xs text-muted-foreground">{momentum === null ? "Needs scores in both weeks" : "Points vs. the previous 7 days"}</p>
              </BentoCard>
              <BentoCard delay={0.06}>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {tracker.cadence === "weekly" ? "Last 30 days" : "Consistency"}
                </p>
                <p className="mt-1 text-2xl font-bold numeral">
                  {consistency != null ? `${consistency}%` : logged30}
                </p>
                <p className="text-xs text-muted-foreground">
                  {logged30} {logged30 === 1 ? "entry" : "entries"} in 30 days
                </p>
              </BentoCard>
              <BentoCard delay={0.08}>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Best in 90 days</p>
                <p className="mt-1 text-2xl font-bold numeral">{best ? best.score : "-"}</p>
                <p className="text-xs text-muted-foreground">
                  {best
                    ? new Date(best.date + "T12:00:00").toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    : "No data yet"}
                </p>
              </BentoCard>
            </div>
          </div>
        </>
      )}
      {!tracker.archived && history}
    </div>
  );
}
