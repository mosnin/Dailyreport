"use client";

import { Pressable } from "@/components/ui/button";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { LineTrend } from "@/components/charts/Charts";
import { TrendingUp, Star, CheckCircle2, Eye } from "@/components/icons";
import { cn } from "@/lib/utils";

const RANGE_OPTIONS = [
  { label: "30d", days: 30 },
  { label: "60d", days: 60 },
  { label: "90d", days: 90 },
];

// ── Custom tooltip ─────────────────────────────────────────────────────────

function ScoreTooltip({ point }: { point: Record<string, unknown> }) {
  const d = point;
  const label = String(point.label);
  const value = Number(point.cumulative);
  return (
    <div className="rounded-xl bg-card ring-1 ring-foreground/10 px-3 py-2.5 text-xs space-y-1.5 min-w-[140px]">
      <p className="font-semibold text-foreground">{label}</p>
      <p className="text-muted-foreground">
        Score: <span className="font-semibold text-foreground">{value}</span>
      </p>
      {Number(d.earned) === 1 && (
        <p className="text-primary dark:text-primary font-medium">+1 perfect day</p>
      )}
      <div className="pt-1 border-t border-border space-y-0.5">
        <div className={cn("flex items-center gap-1.5", d.report ? "text-foreground" : "text-muted-foreground/50")}>
          <div className={cn("w-1.5 h-1.5 rounded-full", d.report ? "bg-primary" : "bg-muted")} />
          Daily report
        </div>
        <div className={cn("flex items-center gap-1.5", d.affirmations ? "text-foreground" : "text-muted-foreground/50")}>
          <div className={cn("w-1.5 h-1.5 rounded-full", d.affirmations ? "bg-neutral-200" : "bg-muted")} />
          Affirmations ×5
        </div>
        <div className={cn("flex items-center gap-1.5", d.visualizations ? "text-foreground" : "text-muted-foreground/50")}>
          <div className={cn("w-1.5 h-1.5 rounded-full", d.visualizations ? "bg-primary" : "bg-muted")} />
          Visualizations
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function ScoreChart({ userId }: { userId: Id<"users"> }) {
  const [days, setDays] = useState(30);
  const result = useQuery(api.scores.getDailyScores, { userId, days });

  if (!result) return null;

  const { data, totalScore, perfectDays } = result;

  // Determine max Y for padding
  const maxScore = Math.max(totalScore, 1);
  const yMax = maxScore + Math.ceil(maxScore * 0.15);

  // Today earned?
  const todayEarned = data[data.length - 1]?.earned === 1;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Consistency Score</h2>
            {todayEarned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-neutral-900 dark:bg-neutral-950/50 text-primary dark:text-primary">
                +1 today
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold tabular-nums">{totalScore}</span>
            <span className="text-sm text-muted-foreground">
              {perfectDays} perfect {perfectDays === 1 ? "day" : "days"}
            </span>
          </div>
        </div>

        {/* Range selector */}
        <div className="flex items-center gap-0.5 rounded-lg border border-border p-0.5">
          {RANGE_OPTIONS.map((opt) => (
            <Pressable
              key={opt.days}
              onClick={() => setDays(opt.days)}
              className={cn(
                "px-2.5 py-1 text-xs font-medium rounded-md transition-colors",
                days === opt.days
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </Pressable>
          ))}
        </div>
      </div>

      {/* What earns a point */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <span className="text-xs text-muted-foreground">Earn 1 pt/day by completing:</span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CheckCircle2 className="w-3 h-3 text-primary" />
            Daily report
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="w-3 h-3 text-neutral-200" />
            5 rounds
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Eye className="w-3 h-3 text-primary" />
            All visualizations
          </span>
        </div>
      </div>

      {/* Chart */}
      <LineTrend
        data={data}
        series={[{ name: "Consistency", key: "cumulative" }]}
        height={200}
        domain={[0, yMax]}
        detail={point => <ScoreTooltip point={point} />}
      />

      {totalScore === 0 && (
        <p className="text-center text-xs text-muted-foreground mt-3">
          Complete all three practices in a day to earn your first point.
        </p>
      )}
    </div>
  );
}
