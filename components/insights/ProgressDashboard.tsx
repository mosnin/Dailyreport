"use client";

import { Meter } from "@/components/charts/Meter";

import { useQuery, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LineTrend } from "@/components/charts/Charts";
import { TrendingUp, TrendingDown, Minus } from "@/components/icons";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type Scores = { momentum: number; execution: number; wellbeing: number; growth: number };
type Insight = { weekStartDate: string; scores?: Scores; content?: string };

function momentumLabel(v: number) {
  if (v >= 30) return "Up";
  if (v >= 10) return "Up slightly";
  if (v > -10) return "Steady";
  if (v > -30) return "Down slightly";
  return "Down";
}

function MomentumDisplay({ value }: { value: number }) {
  const isUp = value >= 10;
  const isDown = value <= -10;
  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;
  const color = isUp
    ? "text-primary"
    : isDown
    ? "text-neutral-300"
    : "text-muted-foreground";

  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10px] font-semibold tracking-[0.15em] uppercase text-muted-foreground/50">
        Momentum
      </p>
      <div className="flex items-end gap-3">
        <p className={cn("text-[52px] font-bold tabular-nums leading-none tracking-tight", color)}>
          {value > 0 ? "+" : ""}{value}
        </p>
        <div className={cn("flex items-center gap-1 pb-1.5", color)}>
          <Icon className="w-4 h-4" />
          <span className="text-sm font-medium">{momentumLabel(value)}</span>
        </div>
      </div>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(0, Math.min(100, value));

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">{pct}</span>
      </div>
      <Meter value={pct} label={label} />
    </div>
  );
}

export function ProgressDashboard({ userId }: { userId: Id<"users"> }) {
  const history = useQuery(api.aiInternal.getProgressHistory, { userId });
  const analyzeProgress = useAction(api.ai.analyzeProgress);
  const [busy,setBusy] = useState(false);
  const [message,notify] = useState("");
  async function review() {
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      const result = await analyzeProgress({userId});
      notify(result === "empty" ? "Save a daily report or weekly review to get your first scores." :
        result === "current" ? "Your weekly scores are up to date." :
        result === "updated" ? "Weekly scores updated." : "We couldn’t update your scores. Try again later.");
    } catch { notify("We couldn’t update your scores. Try again later."); }
    finally { setBusy(false); }
  }

  if (history === undefined) {
    return (
      <div className="rounded-2xl border border-border/50 bg-muted/20 p-5 space-y-4">
        <Skeleton className="h-14 w-32" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const scored = (history as Insight[]).filter((i) => i.scores);
  const controls = <div className="space-y-3">
    <div className="rq-review-choice">
      <p>OpenAI uses up to 30 daily reports, 12 weekly reviews and previous scores to estimate your progress each week.</p>
      <Button disabled={busy} onClick={review}>{busy ? "Reviewing…" : "Review with AI"}</Button>
    </div>
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </div>;
  if (scored.length === 0) return <div className="space-y-4">
    <Link href="/progress" className="rq-text-link min-h-11">View your activity and streaks</Link>
    {controls}
  </div>;

  const latest = scored[scored.length - 1].scores!;
  const chartData = scored.map((i) => ({
    date: i.weekStartDate,
    week: i.weekStartDate.slice(5),
    momentum: i.scores!.momentum,
    execution: i.scores!.execution,
    wellbeing: i.scores!.wellbeing,
    growth: i.scores!.growth,
  }));

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-5 space-y-5">
      {controls}
      {/* Headline metric */}
      <MomentumDisplay value={latest.momentum} />

      {/* Three component scores */}
      <div className="space-y-2.5">
        <ScoreBar label="Execution" value={latest.execution} />
        <ScoreBar label="Wellbeing" value={latest.wellbeing} />
        <ScoreBar label="Growth" value={latest.growth} />
      </div>

      {/* 12-week momentum sparkline */}
      {chartData.length >= 2 && (
        <div>
          <p className="text-[10px] font-semibold tracking-[0.15em] uppercase text-muted-foreground/50 mb-2">
            Momentum across {chartData.length} weeks
          </p>
          <LineTrend
            data={chartData}
            series={[{ name: "Momentum", key: "momentum" }]}
            height={128}
            xKey="week"
            domain={[-100, 100]}
          />
        </div>
      )}
    </div>
  );
}
