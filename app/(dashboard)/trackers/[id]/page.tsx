"use client";

import { Meter } from "@/components/charts/Meter";

import { Pressable } from "@/components/ui/button";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { PageHeader } from "@/components/bento/PageHeader";
import { AreaTrend } from "@/components/charts/Charts";
import { TrackerLogForm } from "@/components/trackers/TrackerLogForm";
import { TrackerCreator } from "@/components/trackers/TrackerCreator";
import { trackerColor, scoreLabel, contributions, scoreEntry,hasTrackerData,trackerIssue, type TrackerDraft, type TrackerField } from "@/lib/trackers";
import { todayString } from "@/lib/utils";
import { toast } from "@/components/ui/notifications";
import { Flame } from "@/components/icons";
import Link from "next/link";

function formatValue(field: TrackerField, v: unknown): string {
  if (v === undefined || v === null || v === "") return "-";
  if (field.type === "boolean") return v === true || v === "true" ? "Yes" : "No";
  return `${v}${field.unit ? " " + field.unit : ""}`;
}

export default function TrackerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const trackerId = params.id as Id<"trackers">;
  const { convexUserId } = useConvexUser();

  // Only use an ID from the signed-in account in record queries. A stale
  // bookmark should resolve to the same state as any other unavailable ID.
  const trackers = useQuery(api.trackers.list, convexUserId ? { userId: convexUserId, includeArchived: true } : "skip");
  const tracker = trackers?.find(t => t._id === trackerId);
  const todayEntry = useQuery(api.trackers.getEntry, tracker ? { trackerId, date: todayString(), period:true } : "skip");
  const entries = useQuery(api.trackers.getEntries, tracker ? { trackerId, days: 90 } : "skip");
  const logEntry = useMutation(api.trackers.logEntry);
  const removeTracker = useMutation(api.trackers.remove);

  const overview = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const values = useMemo(() => ({ ...todayEntry?.values, ...edits }), [todayEntry, edits]);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const breakdown = useMemo(
    () => (tracker ? contributions(tracker.fields, values) : []),
    [tracker, values]
  );

  if (trackers && !tracker) {
    return <section className="rq-quiet-pane" role="status">
      <h1 className="rq-h2">Tracker unavailable</h1>
      <Link className="rq-text-link" href="/trackers">Back to trackers</Link>
    </section>;
  }
  if (!tracker || todayEntry === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-3xl" />)}
        </div>
      </div>
    );
  }

  const color = trackerColor(tracker.color);
  const rows = entries ?? [];
  const measured = rows.filter(row => row.scored !== false);
  const summary = overview?.trackers.find(t => t._id === trackerId);
  const score = !summary || summary.needsData ? null : summary.score;
  const streak = summary?.streak ?? 0;
  const liveScore = scoreEntry(tracker.fields, values);
  const issue=trackerIssue(tracker.fields,values);
  const canSave=hasTrackerData(values)&&!issue&&Object.keys(edits).length>0&&!tracker.archived;
  const chartData = measured.map(e => ({
    date: e.date,
    label: new Date(e.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    score: e.score,
  }));

  const nowMs = Date.parse((overview?.asOf ?? todayString()) + "T12:00:00Z");
  const since = (days: number) => new Date(nowMs - (days - 1) * 86400000).toISOString().slice(0, 10);
  const average = (entries: typeof rows) => entries.length
    ? entries.reduce((sum, row) => sum + row.score, 0) / entries.length : null;
  const mean = average(measured.filter(e => e.date >= since(30)));
  const avg30 = mean === null ? null : Math.round(mean);
  const logged30 = rows.filter(e => e.date >= since(30)).length;
  const consistency = tracker.cadence === "weekly" ? null : Math.min(100, Math.round((logged30 / 30) * 100));
  const best = measured.reduce<(typeof rows)[number] | null>((m, e) => !m || e.score > m.score ? e : m, null);
  const avg7 = average(measured.filter(e => e.date >= since(7)));
  const avgPrev7 = average(measured.filter(e => e.date >= since(14) && e.date < since(7)));
  const momentum = avg7 != null && avgPrev7 != null ? Math.round(avg7 - avgPrev7) : null;
  const history = [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 21);
  const scoredFields = tracker.fields.filter(f => f.type !== "text");

  const draft: TrackerDraft = {
    name: tracker.name,
    color: tracker.color,
    description: tracker.description,
    cadence: tracker.cadence,
    fields: tracker.fields,
  };

  async function save() {
    if (!convexUserId||!canSave||saving) return;
    setSaving(true);
    try {
      await logEntry({ userId: convexUserId, trackerId, date: todayString(), values: edits, merge: true,period:true });
      setEdits(current => current === edits ? {} : current);
      toast.success("Logged");
    } catch {
      toast.error("Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        eyebrow={tracker.cadence === "weekly" ? "Weekly tracker" : "Daily tracker"}
        title={tracker.name}
        subtitle={tracker.description}
        action={
          <div className="flex items-center gap-3">
            <Pressable onClick={() => setEditing((v) => !v)} className="text-sm text-muted-foreground hover:text-foreground">{editing ? "Close" : "Edit"}</Pressable>
            <Link prefetch={false} href="/trackers" className="text-sm text-muted-foreground hover:text-foreground">All</Link>
          </div>
        }
      />

      {editing && convexUserId && (
        <BentoCard delay={0.02}>
          <h2 className="font-semibold mb-1">Edit tracker</h2>
          <p className="text-sm text-muted-foreground mb-3">Adjust the fields, weights and targets yourself or ask AI for a revision.</p>
          <TrackerCreator userId={convexUserId} mode="edit" trackerId={trackerId} initial={draft} showTemplates={false} onSaved={() => setEditing(false)} />
          <Pressable
            onClick={async () => {
              if (!confirm(`Delete ${tracker?.name}? This removes all its data.`)) return;
              await removeTracker({ trackerId });
              router.push("/trackers");
            }}
            className="mt-4 text-xs text-muted-foreground/60 hover:text-neutral-300"
          >
            Delete tracker
          </Pressable>
        </BentoCard>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Score */}
        <BentoCard className="flex flex-col items-center justify-center text-center" delay={0.02}>
          <ScoreRing value={score ?? 0} color={color} size={104}>
            <div>
              <div className="text-2xl font-bold numeral leading-none">{score ?? "-"}</div>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground mt-1">Score</div>
            </div>
          </ScoreRing>
          <p className="text-xs text-muted-foreground mt-3">{score === null ? "Log to start scoring" : scoreLabel(score)}</p>
          {streak > 1 && (
            <p className="mt-2 flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Flame className="h-3.5 w-3.5" style={{ color }} />
              {streak}-{tracker.cadence === "weekly" ? "week" : "day"} streak
            </p>
          )}
        </BentoCard>

        {/* Log form */}
        <BentoCard className="col-span-2 lg:col-span-2" delay={0.05}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Log {tracker.cadence === "weekly" ? "this week" : "today"}</h2>
            {liveScore != null && <span className="text-sm numeral text-muted-foreground">Score <span className="font-semibold text-foreground">{liveScore}</span></span>}
          </div>
          {tracker.cadence==="weekly" && todayEntry && todayEntry.date!==todayString() &&
            <p className="text-sm text-muted-foreground mb-4">Updating the entry from {todayEntry.date}.</p>}
          <fieldset className="min-w-0" disabled={saving||tracker.archived}>
          <TrackerLogForm fields={tracker.fields} values={values} onChange={(k, v) => setEdits((p) => ({ ...p, [k]: v }))} accent={color} />
          </fieldset>
          {issue&&<p className="text-sm mt-3" role="alert">{issue}</p>}
          <Pressable onClick={save} disabled={saving||!canSave} className="mt-5 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {saving ? "Saving..." : todayEntry ? "Update entry" : "Save entry"}
          </Pressable>
        </BentoCard>

        {/* Score breakdown - legible scoring */}
        <BentoCard className="flex flex-col gap-3" delay={0.08}>
          <h2 className="font-semibold">Score breakdown</h2>
          {breakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground">This tracker has no scored fields.</p>
          ) : (
            <div className="space-y-2.5">
              {breakdown.map((b) => (
                <div key={b.key}>
                  <div className="flex items-center gap-2 justify-between text-xs mb-1">
                    <span className="text-muted-foreground">{b.label}</span>
                    <span className="numeral shrink-0">{b.score === null ? "—" : Math.round(b.score)} <span className="text-muted-foreground/60">· {b.weightPct}%</span></span>
                  </div>
                  <Meter value={b.score} label={b.label} />
                </div>
              ))}
            </div>
          )}
        </BentoCard>
      </div>

      {/* Trend */}
      <BentoCard delay={0.1}>
        <h2 className="font-semibold mb-3">Score over time</h2>
        {chartData.length >= 2 ? (
          <AreaTrend data={chartData} dataKey="score" name="Score" color={color} height={220} domain={[0, 100]} />
        ) : (
          <div className="grid h-[180px] place-items-center text-sm text-muted-foreground">Log a few entries to see your trend.</div>
        )}
      </BentoCard>

      {/* Analytics */}
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/60">Analytics</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <BentoCard delay={0.02}>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">30-day average</p>
            <p className="mt-1 text-2xl font-bold numeral">{avg30 ?? "-"}</p>
            <p className="text-xs text-muted-foreground">{avg30 != null ? scoreLabel(avg30) : "No data yet"}</p>
          </BentoCard>
          <BentoCard delay={0.04}>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Momentum</p>
            <p className="mt-1 text-2xl font-bold numeral" style={{ color: momentum != null && momentum !== 0 ? (momentum > 0 ? "var(--primary)" : "oklch(0.7 0.18 16)") : undefined }}>
              {momentum == null ? "-" : `${momentum > 0 ? "+" : ""}${momentum}`}
            </p>
            <p className="text-xs text-muted-foreground">vs the prior week</p>
          </BentoCard>
          <BentoCard delay={0.06}>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{tracker.cadence === "weekly" ? "Logged (30d)" : "Consistency"}</p>
            <p className="mt-1 text-2xl font-bold numeral">{consistency != null ? `${consistency}%` : logged30}</p>
            <p className="text-xs text-muted-foreground">{logged30} {logged30 === 1 ? "entry" : "entries"} in 30 days</p>
          </BentoCard>
          <BentoCard delay={0.08}>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Best day</p>
            <p className="mt-1 text-2xl font-bold numeral">{best ? best.score : "-"}</p>
            <p className="text-xs text-muted-foreground">{best ? new Date(best.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No data yet"}</p>
          </BentoCard>
        </div>
      </div>

      {/* History */}
      <BentoCard delay={0.12}>
        <h2 className="font-semibold mb-3">History</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No entries yet.</p>
        ) : (
          <div className="divide-y divide-border/40">
            {history.map((e) => {
              const preview = scoredFields
                .filter((f) => e.values?.[f.key] !== undefined && e.values?.[f.key] !== "")
                .slice(0, 4)
                .map((f) => `${f.label} ${formatValue(f, e.values[f.key])}`)
                .join("  ·  ");
              return (
                <div key={e._id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="w-16 shrink-0 text-xs font-medium text-muted-foreground">
                    {new Date(e.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </div>
                  <p className="flex-1 min-w-0 truncate text-xs text-muted-foreground">{preview || "Logged"}</p>
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold numeral" style={{ color, background: `color-mix(in oklch, ${color} 14%, transparent)` }}>
                    {e.scored === false ? "Unscored" : e.score}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </BentoCard>
    </div>
  );
}
