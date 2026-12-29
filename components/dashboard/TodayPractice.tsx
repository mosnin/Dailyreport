"use client";

import { Meter } from "@/components/charts/Meter";

import type { Id } from "@/convex/_generated/dataModel";
import Link from "next/link";
import { NotepadText, Flame, Telescope, CheckCircle2, ChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useTodayStatus } from "@/hooks/useTodayStatus";
import { motion } from "motion/react";
import { fadeUp, listVariants, itemVariants } from "@/lib/motion";

const AFFIRMATION_GOAL = 5;

function PracticeCard({
  href,
  icon: Icon,
  iconColor,
  label,
  value,
  subtext,
  progress,
  done,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  label: string;
  value: string;
  subtext: string;
  progress: number;
  done: boolean;
}) {
  return (
    <motion.div variants={itemVariants} whileTap={{ scale: 0.98 }}>
      <Link
        href={href}
        className={cn(
          "group rounded-2xl border p-4 flex flex-col gap-3 transition-colors hover:bg-accent/40",
          done
            ? "border-primary dark:border-neutral-500/40 bg-neutral-900/30 dark:bg-neutral-950/10"
            : "border-border bg-card"
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className={cn("w-5 h-5", iconColor)} />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {label}
            </span>
          </div>
          {done ? (
            <CheckCircle2 className="w-4 h-4 text-primary" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
          )}
        </div>

        <div>
          <div className="text-2xl font-bold tabular-nums leading-none mb-0.5">
            {value}
          </div>
          <div className="text-xs text-muted-foreground">{subtext}</div>
        </div>

        <Meter value={progress * 100} label={label} />
      </Link>
    </motion.div>
  );
}

export function TodayPractice({ userId }: { userId: Id<"users"> }) {
  const { reportDone, affirmDone, vizDone, rounds, vizCompleted, vizTotal, totalDone } =
    useTodayStatus(userId);

  return (
    <div className="space-y-3">
      <motion.div {...fadeUp(0)} className="flex items-end justify-between px-0.5">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Today&apos;s Practice
        </h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {totalDone}/3 complete
        </span>
      </motion.div>
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        initial="hidden"
        animate="visible"
        variants={listVariants}
      >
        <PracticeCard
          href="/reports/daily"
          icon={NotepadText}
          iconColor="text-primary"
          label="Daily Report"
          value={reportDone ? "Done" : "Today"}
          subtext={reportDone ? "Submitted" : "Not submitted yet"}
          progress={reportDone ? 1 : 0}
          done={reportDone}
        />
        <PracticeCard
          href="/affirmations"
          icon={Flame}
          iconColor="text-neutral-200"
          label="Affirmations"
          value={`${rounds}/${AFFIRMATION_GOAL}`}
          subtext={affirmDone ? "Goal met" : "rounds today"}
          progress={rounds / AFFIRMATION_GOAL}
          done={affirmDone}
        />
        <PracticeCard
          href="/dreams"
          icon={Telescope}
          iconColor="text-primary"
          label="Visualizations"
          value={`${vizCompleted}/${vizTotal}`}
          subtext={vizDone ? "All complete" : "done today"}
          progress={vizTotal > 0 ? vizCompleted / vizTotal : 0}
          done={vizDone}
        />
      </motion.div>
    </div>
  );
}
