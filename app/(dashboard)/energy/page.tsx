"use client";

import { MotionButton } from "@/components/ui/motion";

import { EnergyHeatmap } from "@/components/charts/CalendarTrend";
import { Meter } from "@/components/charts/Meter";

import { useEffect, useState } from "react";
import { useAction, useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { motion, AnimatePresence } from "motion/react";
import { fadeUp, listVariants, itemVariants } from "@/lib/motion";
import { Sunrise, RefreshCw, TrendingDown, TrendingUp } from "@/components/icons";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type Factor = { factor: string; count: number };

function FactorList({ factors, label, variant }: {
  factors: Factor[];
  label: string;
  variant: "drain" | "recharge";
}) {
  const max = factors[0]?.count ?? 1;
  const accent = variant === "drain"
    ? { icon: "bg-neutral-300/10 text-neutral-300", dot: "bg-neutral-300" }
    : { icon: "bg-primary/10 text-primary", dot: "bg-primary" };

  return (
    <motion.div {...fadeUp(variant === "drain" ? 0.2 : 0.25)} className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center gap-2.5">
        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", accent.icon)}>
          {variant === "drain"
            ? <TrendingDown className="w-4 h-4" />
            : <TrendingUp className="w-4 h-4" />}
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-muted-foreground/40">{label}</p>
        </div>
      </div>

      {factors.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No patterns detected yet.</p>
      ) : (
        <motion.ul
          variants={listVariants}
          initial="hidden"
          animate="visible"
          className="space-y-3"
        >
          {factors.map(({ factor, count }) => (
            <motion.li key={factor} variants={itemVariants} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground/90">{factor}</span>
                <span className="text-xs text-muted-foreground tabular-nums font-medium">{count}×</span>
              </div>
              <Meter value={count} max={max} label={factor} height={4} />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </motion.div>
  );
}

export default function EnergyPage() {
  const { convexUserId } = useConvexUser();
  const analyzeEnergy = useAction(api.ai.analyzeEnergy);
  const analysis = useQuery(
    api.aiInternal.getEnergyAnalysisPublic,
    convexUserId ? { userId: convexUserId } : "skip"
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (convexUserId && analysis === null) {
      setLoading(true);
      analyzeEnergy({ userId: convexUserId })
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [convexUserId, analysis, analyzeEnergy]);

  const handleReanalyze = async () => {
    if (!convexUserId) return;
    setLoading(true);
    try {
      await analyzeEnergy({ userId: convexUserId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">

      <motion.div {...fadeUp(0)} className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[1.9rem] font-semibold tracking-tight leading-tight">Energy</h1>
          <p className="text-sm text-muted-foreground mt-0.5">How your emotional energy flows over time.</p>
        </div>
        <MotionButton
          whileTap={{ scale: 0.95 }}
          onClick={handleReanalyze}
          disabled={loading}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 shrink-0 mt-1"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          {loading ? "Analyzing…" : "Re-analyze"}
        </MotionButton>
      </motion.div>

      <AnimatePresence mode="wait">
        {(loading && !analysis) || analysis === undefined ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-border bg-card p-5 space-y-4"
          >
            <Skeleton className="h-4 w-40" />
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 63 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
          </motion.div>
        ) : analysis ? (
          <motion.div key="data" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <motion.div {...fadeUp(0.08)} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-muted-foreground/40">
                60-Day Energy Heatmap
              </p>
              <EnergyHeatmap dayScores={analysis.dayScores} />
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FactorList factors={analysis.drainFactors}    label="Drain Triggers"    variant="drain"    />
              <FactorList factors={analysis.rechargeFactors} label="Recharge Patterns" variant="recharge" />
            </div>

            <motion.p {...fadeUp(0.3)} className="text-xs text-muted-foreground/50 text-center">
              Last analyzed {new Date(analysis.analyzedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            {...fadeUp(0.1)}
            className="rounded-2xl border border-dashed border-border/60 bg-muted/10 p-10 text-center space-y-3"
          >
            <div className="w-12 h-12 rounded-2xl bg-neutral-200/10 flex items-center justify-center mx-auto">
              <Sunrise className="w-5 h-5 text-neutral-200" />
            </div>
            <p className="text-sm font-medium">No energy data yet</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
