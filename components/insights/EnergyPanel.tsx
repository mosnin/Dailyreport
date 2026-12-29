"use client";

import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { BentoCard } from "@/components/bento/BentoCard";
import type { Id } from "@/convex/_generated/dataModel";

import { EnergyHeatmap } from "@/components/charts/CalendarTrend";
import { Meter } from "@/components/charts/Meter";

import { useState } from "react";
import { useAction, useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { motion, AnimatePresence } from "motion/react";
import { fadeUp, listVariants, itemVariants } from "@/lib/motion";
import { ArrowUpRight, TrendingDown, TrendingUp } from "@/components/icons";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type Factor = { factor: string; count: number };

function FactorList({
  factors,
  label,
  variant,
}: {
  factors: Factor[];
  label: string;
  variant: "drain" | "recharge";
}) {
  const max = Math.max(1, ...factors.map((f) => f.count));
  const accent =
    variant === "drain"
      ? { icon: "bg-neutral-300/10 text-neutral-300", dot: "bg-neutral-300" }
      : { icon: "bg-primary/10 text-primary", dot: "bg-primary" };

  return (
    <motion.div
      {...fadeUp(variant === "drain" ? 0.2 : 0.25)}
      className="rounded-2xl border border-border bg-card p-5 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", accent.icon)}>
          {variant === "drain" ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-muted-foreground">
            {label}
          </p>
        </div>
      </div>

      {factors.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No patterns detected yet.</p>
      ) : (
        <motion.ul variants={listVariants} initial="hidden" animate="visible" className="space-y-3">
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

export function EnergyPanel({ userId }: { userId: Id<"users"> }) {
  const analyze = useAction(api.ai.analyzeEnergy);
  const analysis = useQuery(api.aiInternal.getEnergyAnalysisPublic, { userId });
  const entries = useQuery(api.reports.energyEntries, { userId });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  async function review() {
    if (loading) return;
    setLoading(true);
    setMessage("");
    try {
      const result = await analyze({ userId });
      setMessage(
        "skipped" in result ? "Add an energy note to your daily report first." : "Energy review updated.",
      );
    } catch {
      setMessage("Couldn’t update your review. You can still read your energy notes below.");
    } finally {
      setLoading(false);
    }
  }
  if (entries === undefined || analysis === undefined) return <Skeleton className="h-48" />;
  return (
    <div className="space-y-5">
      <BentoCard>
        <div className="rq-section-head">
          <h2 className="text-lg font-medium">Energy notes</h2>
          <Link className="rq-text-link min-h-11" href="/reports/daily?prompt=3">
            Add a note
            <ArrowUpRight />
          </Link>
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Use the Energy question in your daily report to note what helped you recharge or left you tired.
          </p>
        ) : (
          <ul className="divide-y divide-border max-h-72 overflow-auto">
            {entries.map(({ date, note }) => (
              <li key={date}>
                <Link
                  href={"/reports/daily?date=" + date + "&prompt=3"}
                  prefetch={false}
                  className="flex gap-3 justify-between py-3 items-baseline hover:text-primary"
                >
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {format(parseISO(date), "MMM d, yyyy")}
                  </span>
                  <span className="flex-1 line-clamp-3 text-sm break-words">{note}</span>
                  <ArrowUpRight size={15} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </BentoCard>
      {entries.length > 0 && (
        <div className="rq-review-choice">
          <p>Share the energy notes from your last 90 reports with OpenAI to look for patterns.</p>
          <Button onClick={review} disabled={loading}>
            {loading ? "Reviewing…" : analysis ? "Update review" : "Review with AI"}
          </Button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      <AnimatePresence>
        {analysis && (
          <motion.div key="data" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <BentoCard className="space-y-4">
              <div className="rq-section-head">
                <h2>Energy over 60 days</h2>
                <span className="text-xs text-muted-foreground">
                  AI review · {format(new Date(analysis.analyzedAt), "MMM d, yyyy")}
                </span>
              </div>
              <EnergyHeatmap dayScores={analysis.dayScores} />
            </BentoCard>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FactorList factors={analysis.drainFactors} label="What drained you" variant="drain" />
              <FactorList
                factors={analysis.rechargeFactors}
                label="What helped you recharge"
                variant="recharge"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
